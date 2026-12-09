# LWeb architecture

## Purpose

LWeb is a local-first resource and application environment. It separates resource identity from the bytes implementing it and from the current location of a copy.

Resolution order:
1. Parse and canonicalize the resource name.
2. Derive its stable Resource ID (RID).
3. Check installed namespace metadata and local manifests.
4. Check the local immutable content store by Content ID (CID).
5. Validate integrity, freshness, schema compatibility, publisher policy, and caller policy.
6. If enabled, consult authorized peer adapters with strict bounds.
7. If enabled, consult a configured gateway.
8. Return a typed failure; never silently substitute unrelated content.

## Logical layers

- **Naming and identity:** `lweb://authority/path`, RID = SHA-256(canonical UTF-8 name), CID = SHA-256(exact immutable bytes), locator = temporary source hint.
- **Manifest and schema:** binds name/RID and revision to CID, size, media type, schema identity/version, publisher metadata, freshness, and policy. Deterministic serialization and signature envelope require a separate specification; do not sign arbitrary JSON.
- **Resolver:** transport-neutral API. The first implementation is local-only.
- **Stores/cache:** manifests indexed by logical identity and publisher/revision policy; immutable bytes keyed by CID; freshness and retention are independent; reverse dependency indexes are derived/rebuildable.
- **Transport adapters:** LAN, USB, radio announcements, and gateway access wrap the resolver. They cannot redefine identity or bypass validation.
- **Runtime/apps:** applications consume validated resources. Fetched content is data, not executable code.

## Transport independence

LWeb is transport-independent by design. It owns resource identity, discovery, cache policy, and multi-path route selection; adapters own network-specific delivery. See [Transport Independence and Multi-Path Architecture](TRANSPORT_INDEPENDENCE.md) for the governing ethos, adapter contract, security boundaries, hybrid LoRa/Wi-Fi model, discovery operations, test strategy, and open design questions.

A resource keeps the same identity when its locator or delivery path changes. RP-13 and RP-13E remain separate protocol/security authorities. No new RP-13 opcode or frame change is implied by LWeb transport support.

## Runtime roadmap

| Phase | Deliverable | Gate |
|---|---|---|
| A | Python local resolver, manifest validation, content store | Unit tests and golden identity vectors |
| B | Transport interface + simulated/UDP adapters | Explicit packet lifecycle, limits, errors, and unchanged RP-13 bytes |\n| C | LAN peer discovery and Wi-Fi resource transfer | Bounded discovery, peer trust, CID verification |
| C | Gateway adapter | SSRF controls, allowlists, provenance, quotas |
| D | Constrained transport profile | Separate spec, exact encoding, airtime/size limits, vectors |
| E | Optional binary indexes | Stable schema, migration rules, golden vectors |
| F | Additional runtimes | Cross-runtime conformance vectors |

Venice Mesh is the first candidate application: local node/resource status, cached community information, and offline-first views. It belongs above the resolver core.
