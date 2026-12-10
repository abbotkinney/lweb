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


## Local daemon

The `lwebd` binary exposes a read-only loopback API backed by a verified local cache:

```sh
cargo run --bin lwebd -- --cache-dir ./lweb-cache --keys ./publisher-keys.json --bind 127.0.0.1:8766
```

Cache layout:

- `lweb-cache/manifests/*.json`: serialized `Manifest` entries.
- `lweb-cache/content/<64-lowercase-hex-CID>`: raw content bytes.
- `publisher-keys.json`: JSON map of publisher ID to base64url-encoded raw 32-byte Ed25519 public key.

Endpoints:
- `GET /healthz`
- `GET /v1/resolve?uri=lweb%3A%2F%2Fnamespace%2Ftable%2Fgeneration%2Fhandle&now=<unix-seconds>`

The resolver daemon refuses non-loopback bind addresses. For remote access, place it behind an authenticated TLS reverse proxy. It has no write API, no network content fetch, and no execution facility.
