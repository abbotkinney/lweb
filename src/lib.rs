//! Local-first LWeb reference resolution.
//!
//! Resolution is exact and local. This crate does not fetch content, grant
//! authority, or treat a resolved resource as an executable capability.
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use ed25519_dalek::{Signature, Verifier, VerifyingKey};
use std::collections::BTreeMap;

const MAX_URI: usize = 512;
const MAX_CONTENT: usize = 4 * 1024 * 1024;
const MAX_ENTRIES: usize = 65_536;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Manifest {
    pub uri: String,
    pub namespace_id: String,
    pub table_id: String,
    pub generation: u64,
    pub handle: u32,
    pub content_id: String,
    pub schema_version: String,
    pub publisher_id: String,
    pub issued_at: u64,
    pub expires_at: u64,
    pub signature: Vec<u8>,
}

impl Manifest {
    /// Stable signed bytes. Field order and length-prefix encoding are versioned.
    pub fn signing_bytes(&self) -> Vec<u8> {
        let generation = self.generation.to_string();
        let handle = self.handle.to_string();
        let issued_at = self.issued_at.to_string();
        let expires_at = self.expires_at.to_string();
        let fields: [&[u8]; 10] = [
            self.uri.as_bytes(), self.namespace_id.as_bytes(), self.table_id.as_bytes(),
            generation.as_bytes(), handle.as_bytes(), self.content_id.as_bytes(),
            self.schema_version.as_bytes(), self.publisher_id.as_bytes(),
            issued_at.as_bytes(), expires_at.as_bytes(),
        ];
        let mut out = b"LWEB-MANIFEST-V1\0".to_vec();
        for field in fields {
            out.extend_from_slice(&(field.len() as u32).to_be_bytes());
            out.extend_from_slice(field);
        }
        out
    }
}

pub trait PublisherVerifier {
    fn verify(&self, publisher_id: &str, message: &[u8], signature: &[u8]) -> bool;
}

/// Explicit publisher-ID → Ed25519 public-key verifier.
pub struct Ed25519PublisherVerifier {
    keys: BTreeMap<String, VerifyingKey>,
}
impl Ed25519PublisherVerifier {
    pub fn new(keys: BTreeMap<String, VerifyingKey>) -> Self { Self { keys } }
    pub fn insert(&mut self, publisher_id: impl Into<String>, key: VerifyingKey) {
        self.keys.insert(publisher_id.into(), key);
    }
}
impl PublisherVerifier for Ed25519PublisherVerifier {
    fn verify(&self, publisher_id: &str, message: &[u8], signature: &[u8]) -> bool {
        let Some(key) = self.keys.get(publisher_id) else { return false; };
        let Ok(bytes): Result<[u8; 64], _> = signature.try_into() else { return false; };
        key.verify(message, &Signature::from_bytes(&bytes)).is_ok()
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum ResolveError {
    InvalidManifest,
    InvalidUri,
    UntrustedPublisher,
    ContentDigestMismatch,
    ContentTooLarge,
    CapacityFull,
    DuplicateReference,
    NotFound,
    Expired,
    StaleGeneration,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ResolvedResource {
    pub uri: String,
    pub content_id: String,
    pub schema_version: String,
    pub publisher_id: String,
    pub generation: u64,
    pub expires_at: u64,
    pub content: Vec<u8>,
}

#[derive(Clone)]
struct Entry {
    manifest: Manifest,
    content: Vec<u8>,
}

/// Bounded resolver. It only resolves content already placed in its local cache.
pub struct Resolver<V: PublisherVerifier> {
    verifier: V,
    entries: BTreeMap<String, Entry>,
    latest_generation: BTreeMap<(String, String, u32), u64>,
    max_entries: usize,
}

impl<V: PublisherVerifier> Resolver<V> {
    pub fn new(verifier: V, max_entries: usize) -> Self {
        Self {
            verifier,
            entries: BTreeMap::new(),
            latest_generation: BTreeMap::new(),
            max_entries: max_entries.min(MAX_ENTRIES),
        }
    }

    pub fn publish(&mut self, manifest: Manifest, content: Vec<u8>, now: u64) -> Result<(), ResolveError> {
        validate_manifest(&manifest, now)?;
        if content.len() > MAX_CONTENT { return Err(ResolveError::ContentTooLarge); }
        if !self.verifier.verify(&manifest.publisher_id, &manifest.signing_bytes(), &manifest.signature) {
            return Err(ResolveError::UntrustedPublisher);
        }
        if content_id(&content) != manifest.content_id { return Err(ResolveError::ContentDigestMismatch); }
        if self.entries.contains_key(&manifest.uri) { return Err(ResolveError::DuplicateReference); }
        if self.entries.len() >= self.max_entries { return Err(ResolveError::CapacityFull); }

        let key = (manifest.namespace_id.clone(), manifest.table_id.clone(), manifest.handle);
        if self.latest_generation.get(&key).is_some_and(|g| manifest.generation <= *g) {
            return Err(ResolveError::StaleGeneration);
        }
        self.latest_generation.insert(key, manifest.generation);
        self.entries.insert(manifest.uri.clone(), Entry { manifest, content });
        Ok(())
    }

    pub fn resolve(&self, uri: &str, now: u64) -> Result<ResolvedResource, ResolveError> {
        if uri.len() > MAX_URI || parse_uri(uri).is_none() { return Err(ResolveError::InvalidUri); }
        let entry = self.entries.get(uri).ok_or(ResolveError::NotFound)?;
        if now >= entry.manifest.expires_at { return Err(ResolveError::Expired); }
        let key = (&entry.manifest.namespace_id, &entry.manifest.table_id, entry.manifest.handle);
        if self.latest_generation.get(&(key.0.clone(), key.1.clone(), key.2))
            .is_some_and(|g| *g != entry.manifest.generation) {
            return Err(ResolveError::StaleGeneration);
        }
        if content_id(&entry.content) != entry.manifest.content_id {
            return Err(ResolveError::ContentDigestMismatch);
        }
        Ok(ResolvedResource {
            uri: entry.manifest.uri.clone(),
            content_id: entry.manifest.content_id.clone(),
            schema_version: entry.manifest.schema_version.clone(),
            publisher_id: entry.manifest.publisher_id.clone(),
            generation: entry.manifest.generation,
            expires_at: entry.manifest.expires_at,
            content: entry.content.clone(),
        })
    }

    pub fn len(&self) -> usize { self.entries.len() }
    pub fn is_empty(&self) -> bool { self.entries.is_empty() }
}

pub fn content_id(content: &[u8]) -> String {
    let digest = Sha256::digest(content);
    let mut out = String::from("sha256:");
    for byte in digest { use std::fmt::Write; let _ = write!(&mut out, "{byte:02x}"); }
    out
}

fn parse_uri(uri: &str) -> Option<(&str, &str)> {
    let rest = uri.strip_prefix("lweb://")?;
    let (authority, path) = rest.split_once('/')?;
    if authority.is_empty() || path.is_empty() || authority.len() > 64 || path.contains("//")
        || authority.bytes().any(|b| !(b.is_ascii_alphanumeric() || b"._-".contains(&b)))
        || path.split('/').any(|part| part.is_empty() || part == "." || part == ".."
            || part.bytes().any(|b| !(b.is_ascii_alphanumeric() || b"._-".contains(&b)))) {
        return None;
    }
    Some((authority, path))
}

fn validate_manifest(m: &Manifest, now: u64) -> Result<(), ResolveError> {
    if m.uri.len() > MAX_URI || m.namespace_id.is_empty() || m.table_id.is_empty()
        || m.schema_version.is_empty() || m.publisher_id.is_empty() || m.signature.is_empty()
        || m.expires_at <= m.issued_at || now < m.issued_at || now >= m.expires_at
        || !m.content_id.starts_with("sha256:") || m.content_id.len() != 71
        || !m.content_id[7..].bytes().all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase()) {
        return Err(ResolveError::InvalidManifest);
    }
    let (authority, path) = parse_uri(&m.uri).ok_or(ResolveError::InvalidUri)?;
    if authority != m.namespace_id || path != format!("{}/{}/{}", m.table_id, m.generation, m.handle) {
        return Err(ResolveError::InvalidManifest);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    struct Accept;
    impl PublisherVerifier for Accept {
        fn verify(&self, _: &str, _: &[u8], sig: &[u8]) -> bool { sig == b"test-signature" }
    }
    fn manifest(content: &[u8], generation: u64) -> Manifest {
        Manifest {
            uri: format!("lweb://community/capabilities/{generation}/7"),
            namespace_id: "community".into(), table_id: "capabilities".into(),
            generation, handle: 7, content_id: content_id(content),
            schema_version: "capability/1".into(), publisher_id: "node-a".into(),
            issued_at: 10, expires_at: 100, signature: b"test-signature".to_vec(),
        }
    }
    #[test] fn exact_local_reference_resolves_and_checks_digest() {
        let mut r = Resolver::new(Accept, 8);
        r.publish(manifest(b"native-interface", 1), b"native-interface".to_vec(), 10).unwrap();
        let got = r.resolve("lweb://community/capabilities/1/7", 11).unwrap();
        assert_eq!(got.content, b"native-interface");
    }
    #[test] fn expired_reference_is_rejected() {
        let mut r = Resolver::new(Accept, 8);
        r.publish(manifest(b"x", 1), b"x".to_vec(), 10).unwrap();
        assert_eq!(r.resolve("lweb://community/capabilities/1/7", 100), Err(ResolveError::Expired));
    }
    #[test] fn publisher_verification_is_fail_closed() {
        struct Reject;
        impl PublisherVerifier for Reject { fn verify(&self, _: &str, _: &[u8], _: &[u8]) -> bool { false } }
        let mut r = Resolver::new(Reject, 8);
        assert_eq!(r.publish(manifest(b"x", 1), b"x".to_vec(), 10), Err(ResolveError::UntrustedPublisher));
    }
    #[test] fn stale_generation_never_aliases_new_resource() {
        let mut r = Resolver::new(Accept, 8);
        r.publish(manifest(b"old", 1), b"old".to_vec(), 10).unwrap();
        r.publish(manifest(b"new", 2), b"new".to_vec(), 10).unwrap();
        assert_eq!(r.resolve("lweb://community/capabilities/1/7", 11), Err(ResolveError::StaleGeneration));
        assert_eq!(r.resolve("lweb://community/capabilities/2/7", 11).unwrap().content, b"new");
    }
    #[test] fn duplicate_and_untrusted_uri_forms_are_rejected() {
        assert!(parse_uri("lweb://community/a/../b").is_none());
        let mut r = Resolver::new(Accept, 8);
        r.publish(manifest(b"x", 1), b"x".to_vec(), 10).unwrap();
        assert_eq!(r.publish(manifest(b"x", 1), b"x".to_vec(), 10), Err(ResolveError::DuplicateReference));
    }
    #[test]
    fn ed25519_publisher_signature_is_verified() {
        use ed25519_dalek::{Signer, SigningKey};
        let key = SigningKey::from_bytes(&[4; 32]);
        let mut m = manifest(b"signed-content", 1);
        m.signature.clear();
        let signature = key.sign(&m.signing_bytes());
        m.signature = signature.to_bytes().to_vec();
        let verifier = Ed25519PublisherVerifier::new(BTreeMap::from([
            ("node-a".to_owned(), key.verifying_key())
        ]));
        let mut resolver = Resolver::new(verifier, 8);
        resolver.publish(m.clone(), b"signed-content".to_vec(), 10).unwrap();
        m.signature[0] ^= 1;
        assert!(!Ed25519PublisherVerifier::new(BTreeMap::from([
            ("node-a".to_owned(), key.verifying_key())
        ])).verify("node-a", &m.signing_bytes(), &m.signature));
    }
    #[test] fn resolver_capacity_is_bounded() {
        let mut r = Resolver::new(Accept, 0);
        assert_eq!(r.publish(manifest(b"x", 1), b"x".to_vec(), 10), Err(ResolveError::CapacityFull));
    }
}
