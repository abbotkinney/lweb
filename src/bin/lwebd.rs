//! Loopback-only HTTP facade for the local LWeb resolver cache.
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
use ed25519_dalek::VerifyingKey;
use lweb_resolver::{Ed25519PublisherVerifier, Manifest, ResolveError, Resolver};
use serde::Serialize;
use std::collections::BTreeMap;
use std::env;
use std::error::Error;
use std::fs;
use std::net::SocketAddr;
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};
use tiny_http::{Header, Method, Response, Server, StatusCode};

#[derive(Serialize)]
struct Descriptor {
    uri: String,
    content_id: String,
    schema_version: String,
    publisher_id: String,
    generation: u64,
    expires_at: u64,
}

fn now_seconds() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs()
}

fn load_resolver(cache_dir: &Path, key_file: &Path, now: u64)
    -> Result<Resolver<Ed25519PublisherVerifier>, Box<dyn Error>> {
    let key_json: BTreeMap<String, String> = serde_json::from_slice(&fs::read(key_file)?)?;
    let mut keys = BTreeMap::new();
    for (publisher, encoded) in key_json {
        let bytes = URL_SAFE_NO_PAD.decode(encoded)?;
        let raw: [u8; 32] = bytes.try_into().map_err(|_| std::io::Error::new(std::io::ErrorKind::InvalidData, "publisher public key must be 32 bytes"))?;
        keys.insert(publisher, VerifyingKey::from_bytes(&raw)?);
    }
    let verifier = Ed25519PublisherVerifier::new(keys);
    let mut resolver = Resolver::new(verifier, 65_536);
    let manifests = cache_dir.join("manifests");
    let content_dir = cache_dir.join("content");
    if manifests.exists() {
        for item in fs::read_dir(manifests)? {
            let path = item?.path();
            if path.extension().and_then(|v| v.to_str()) != Some("json") { continue; }
            let manifest: Manifest = serde_json::from_slice(&fs::read(&path)?)?;
            let digest = manifest.content_id.strip_prefix("sha256:").ok_or_else(|| std::io::Error::new(std::io::ErrorKind::InvalidData, "manifest CID must use SHA-256"))?;
            let content = fs::read(content_dir.join(digest))?;
            resolver.publish(manifest, content, now)
                .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, format!("manifest {} rejected: {e:?}", path.display())))?;
        }
    }
    Ok(resolver)
}

fn decode_component(value: &str) -> Result<String, &'static str> {
    let bytes=value.as_bytes();let mut out=Vec::with_capacity(bytes.len());let mut i=0;
    while i<bytes.len(){
        match bytes[i]{
            b'%' if i+2<bytes.len()=>{
                let hex=std::str::from_utf8(&bytes[i+1..i+3]).map_err(|_|"invalid percent encoding")?;
                out.push(u8::from_str_radix(hex,16).map_err(|_|"invalid percent encoding")?);i+=3;
            }
            b'%' => return Err("invalid percent encoding"),
            b'+' => {out.push(b' ');i+=1;}
            b => {out.push(b);i+=1;}
        }
    }
    String::from_utf8(out).map_err(|_|"URI must be UTF-8")
}

fn query_value(url: &str, name: &str) -> Option<String> {
    let (_, query)=url.split_once('?')?;
    for pair in query.split('&') {
        let (key,value)=pair.split_once('=')?;
        if key==name { return decode_component(value).ok(); }
    }
    None
}

fn respond(request: tiny_http::Request, status: u16, body: String) {
    let mut response=Response::from_string(body).with_status_code(StatusCode(status));
    if let Ok(header)=Header::from_bytes(b"Content-Type".as_slice(),b"application/json; charset=utf-8".as_slice()) {
        response=response.with_header(header);
    }
    if let Ok(header)=Header::from_bytes(b"Cache-Control".as_slice(),b"no-store".as_slice()) {
        response=response.with_header(header);
    }
    let _=request.respond(response);
}

fn main() -> Result<(), Box<dyn Error>> {
    let args:Vec<String>=env::args().collect();
    let cache_dir=args.iter().position(|v|v=="--cache-dir").and_then(|i|args.get(i+1))
        .map(String::as_str).unwrap_or("./lweb-cache");
    let key_file=args.iter().position(|v|v=="--keys").and_then(|i|args.get(i+1))
        .map(String::as_str).unwrap_or("./publisher-keys.json");
    let bind=args.iter().position(|v|v=="--bind").and_then(|i|args.get(i+1))
        .map(String::as_str).unwrap_or("127.0.0.1:8766");
    let address:SocketAddr=bind.parse()?;
    if !address.ip().is_loopback() {
        return Err("lwebd only binds to loopback; use an authenticated TLS reverse proxy for remote access".into());
    }
    let resolver=load_resolver(Path::new(cache_dir),Path::new(key_file),now_seconds())?;
    let server=Server::http(address).map_err(|e|std::io::Error::new(std::io::ErrorKind::Other,format!("could not bind LWeb daemon: {e}")))?;
    for request in server.incoming_requests() {
        if request.method()!=&Method::Get {
            respond(request,405,r#"{"error":"read-only resolver"}"#.into());continue;
        }
        let url=request.url().to_owned();
        if url.split('?').next()==Some("/healthz") {
            respond(request,200,r#"{"status":"ok","service":"lwebd","mode":"local-cache-only"}"#.into());continue;
        }
        if url.split('?').next()!=Some("/v1/resolve") {
            respond(request,404,r#"{"error":"not found"}"#.into());continue;
        }
        let Some(uri)=query_value(&url,"uri") else {
            respond(request,400,r#"{"error":"uri query parameter required"}"#.into());continue;
        };
        let now=query_value(&url,"now").and_then(|v|v.parse::<u64>().ok()).unwrap_or_else(now_seconds);
        match resolver.resolve(&uri,now) {
            Ok(resource)=>{
                let body=serde_json::to_string(&Descriptor{uri:resource.uri,content_id:resource.content_id,
                    schema_version:resource.schema_version,publisher_id:resource.publisher_id,
                    generation:resource.generation,expires_at:resource.expires_at}).unwrap();
                respond(request,200,body);
            }
            Err(ResolveError::Expired)=>respond(request,410,r#"{"error":"resource expired"}"#.into()),
            Err(ResolveError::NotFound)=>respond(request,404,r#"{"error":"resource not found in local cache"}"#.into()),
            Err(ResolveError::StaleGeneration)=>respond(request,409,r#"{"error":"stale resource generation"}"#.into()),
            Err(_)=>respond(request,400,r#"{"error":"resource reference rejected"}"#.into()),
        }
    }
    Ok(())
}
