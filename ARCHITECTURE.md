# LWeb architecture and protocol boundaries

## Purpose

LWeb is a transport-independent, local-first resource interface. It should make resources discoverable and usable through one application-facing model even when the underlying route is local memory, USB, Wi-Fi, Ethernet, LoRa, LoRaWAN gateway, or Internet/IP.

LWeb is not a new radio mesh, a smaller Internet, a replacement for IP, or a replacement for CoAP, MQTT, DNS-SD, RDF, CID/IPNS, Meshtastic or MeshCore.

## Responsibilities

### LWeb owns
- canonical logical resource names and namespace rules;
- stable resource identity (RID) and immutable content identity (CID);
- discovery, resolution and typed outcomes;
- manifests, schema references and relationships;
- local resource tables, indexes, cache/freshness and provenance;
- transport-independent operations and adapter contracts;
- bounded synchronization and table-generation compatibility.

Proposed application-level operations include IDENTIFY, DISCOVER, RESOLVE, DESCRIBE, READ, UPDATE, OBSERVE, RELATE and VERIFY. These are API concepts, not new RP-13 opcodes.

### RP-13 v1 owns
- fixed 13-octet frames;
- existing opcode meanings and receiver state transitions;
- compact references and state changes within its defined fields;
- simple plaintext transport behavior.

### RP-13E owns
- its separately specified envelope/profile;
- peer admission and capability policy;
- authentication and replay controls as specified;
- anti-downgrade, bounded action profiles and execution gates.

RP-13E is optional at the LWeb deployment/profile level. It must not become an implicit requirement for every read, discovery or ordinary open resource.

### Adapters own
- mapping LWeb operations to CoAP, MQTT, DNS-SD/mDNS, HTTP, USB, LAN, LoRa/LoRaWAN gateway APIs, Meshtastic or MeshCore interfaces;
- transport-specific framing, retry, timeout, rate, payload and reachability constraints;
- provenance about the route actually used.

The resolver must not embed transport-specific address assumptions. A route is not an identity and discovery is not proof of authority.

## Identity vocabulary

- **Canonical name:** stable, human-readable logical name in a namespace.
- **RID:** digest-derived identity of the canonical name under a specified canonicalization and hash profile.
- **CID:** digest-derived identity of exact immutable content bytes.
- **Local handle:** compact local table index scoped by table ID and generation; never a global identity.
- **Locator:** transient hint describing where a resource may be reached.
- **Manifest:** versioned statement of resource metadata, content reference, schema, provenance and freshness.
- **Table generation:** version of a table bundle; a handle is invalid outside its declared table scope/generation.

Do not conflate RID, CID, local handle, node ID, page ID, URI, network address, service ID or cryptographic identity.

## Resolution model

1. Canonicalize the requested name under its namespace rules.
2. Compute or obtain RID.
3. Consult local resource and manifest indexes.
4. Check schema, policy, revision, freshness and expected CID.
5. Return a verified local copy when available.
6. Otherwise consult permitted, unexpired peer/gateway locators.
7. Query adapters within explicit count, time and byte limits.
8. Verify manifest and content identity.
9. Return a typed result: local-current, local-stale, peer-verified, gateway-verified, not-found, offline, expired, unauthorized, hash-mismatch, unsupported-schema or limit-reached.

A locator is only a hint. A CRC detects accidental corruption but does not authenticate a publisher. A digest verifies content against an expected identity but does not establish who supplied it.

## Existing standards to reuse

- URI: naming/identifier syntax, not automatic fetch or global resolution.
- RDF/Linked Data: relationship graph semantics, not a transport.
- CoAP/CoRE: constrained request/response, resource discovery/link format, caching and Observe.
- MQTT: publish/subscribe event transport, not global resource identity.
- DNS-SD/mDNS: local service discovery, not resource authorization.
- CID/IPNS: immutable content identity and mutable naming concepts; any LWeb mapping must define exact interoperable encodings.
- HTTP(S), WebSocket, USB/serial and existing mesh companion APIs: adapters, not LWeb identity.

Do not claim these standards' functions as novel LWeb primitives. Define the smallest LWeb-specific glue that makes their capabilities coherent under a local-first resource model.

## Plaintext and optional protection

LWeb's baseline is inspectable plaintext for ordinary traffic unless a resource/deployment profile explicitly selects protection. RP-13 v1 is plaintext and unauthenticated. Confidentiality, integrity, authentication, authorization and replay protection are distinct. RP-13E features apply only when its profile is selected and correctly implemented.
