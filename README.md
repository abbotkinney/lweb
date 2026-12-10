# LWeb — local-first resource resolution

This repository now contains a small Rust reference resolver. LWeb names and resolves resources; it does **not** authorize their use or execute downloaded code.

## Reference shape

`lweb://<namespace>/<table>/<generation>/<handle>`

The namespace/table/generation/handle tuple is exact. A stale generation never silently resolves to a newer object. Content identity is a full SHA-256 CID. Manifests bind schema version, publisher, issue/expiry times and signature bytes.

## Run

```sh
cargo test
```

## Integration boundary

- `PublisherVerifier` is injected; no unsigned or default-trusted publisher mode exists.
- Content is local-cache only; this crate does not fetch from the network.
- Resolve success means a local object passed manifest, publisher, freshness and content-integrity checks. It does not mean the resource is live, healthy, safe or authorized.
- Kernel should consume a resolved descriptor, then ask Phonecian for a separate exact execution grant.
