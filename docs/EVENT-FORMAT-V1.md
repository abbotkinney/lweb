# L-Web Event Format v1 — implementation profile

Status: first implementation milestone; review before declaring the wire format frozen.

## Design boundary

An event is a transport-independent authenticated statement by one L-Web writer. The format makes no assumptions about whether the writer is a phone, router, GPU worker, server, or application. Identity, key authorization, storage, replication, and application projections remain separate concerns.

JavaScript is the reference implementation. Python is independently implemented and must match the same checked-in byte vectors; it does not call or import the JavaScript encoder.

## Canonical encoding

Body and envelope use deterministic CBOR (RFC 8949), restricted to unsigned integers, byte strings, valid UTF-8 text, arrays, and maps. Negative integers, floats, tags, simple values, indefinite-length items, and duplicate map keys are forbidden. Integers and lengths use shortest encodings. Map keys sort by encoded key length, then bytewise lexical order.

Decoders reject non-canonical encodings, duplicate keys, truncation, unsupported types, excessive nesting or size, and trailing bytes. V1 event maps use integer keys.

## Event body

The body is a deterministic-CBOR map with exactly these keys:

| Key | Field | Type | Rule |
|---:|---|---|---|
| 0 | version | unsigned integer | exactly 1 |
| 1 | event_type | text | 1–96 chars; `[a-z][a-z0-9_.-]*` |
| 2 | writer_id | byte string | exactly 32 bytes; stable opaque L-Web writer ID |
| 3 | sequence | unsigned integer | positive per-writer sequence, starts at 1 |
| 4 | payload_schema | text | e.g. `org.lweb.node-announcement/1` |
| 5 | payload | byte string | exact schema-encoded bytes; maximum 16 MiB |
| 6 | created_at_ms | unsigned integer | author's claimed Unix time in milliseconds |

The payload is opaque to the event verifier. Application/schema decoding happens only after canonical structure and signature verification. `created_at_ms` is not a trusted clock or ordering authority; order within a writer log is determined by sequence. The schema identifier is explicit; application payload schemas are registered separately.

## Authentication and envelope

The authentication map has exactly:

| Key | Field | Type |
|---:|---|---|
| 0 | signing_key_id | 32-byte raw Ed25519 public key |
| 1 | signature | 64-byte Ed25519 signature |

Signature input is ASCII `L-WEB-EVENT-BODY-V1`, one zero byte, then the exact canonical body bytes. Authentication is attached after signing and is not part of its own signature input.

The outer envelope is deterministic CBOR map `{0: body_bytes, 1: authentication_map}`. The body is embedded as a byte string to preserve the exact signed representation.

`writer_id` and `signing_key_id` are deliberately distinct. A verifier MUST resolve and authorize the signing key for the claimed writer using an external identity/key-binding policy. A mathematically valid signature from an unbound key is not an authorized L-Web event. Key rotation, recovery, revocation, and threshold authority are not specified here.

## Event identifier and digest

`event_id` is BLAKE2b-512 (64-byte digest) over:

`ASCII("L-WEB-EVENT-ID-V1") || 0x00 || canonical_body_bytes`

The digest commits to exact payload bytes because the payload is inside the canonical body. There is no separate payload-digest field in v1. Authentication bytes do not change the event ID.

This implementation explicitly selects BLAKE2b-512. Before claiming compatibility with RP13/RP13E/MNP digests, inspect their exact BLAKE2 variant, output length, personalization/key parameters, and domain separation. Similar algorithm names do not establish wire compatibility.

## Sequence and log rules

A writer sequence starts at 1 and increments by exactly one for each accepted event in that writer's single-writer log. For a zero-based storage block index (one event per block), the adapter mapping is `sequence = block_index + 1`; the adapter MUST enforce it atomically. Storage does not redefine event identity.

- Same writer, same sequence, same event ID: duplicate delivery; recognize idempotently.
- Same writer, same sequence, different event ID: equivocation; preserve both signed records as evidence and flag the log. Never silently overwrite or choose a winner.
- Sequence above the next expected value: gap; hold pending or reject from contiguous projection until missing events arrive.
- Lower sequence not already known: stale/out-of-order candidate; retain only under an explicit evidence policy.

The current helper makes a pure sequence decision; it is not a durable store or consensus protocol. It does not guarantee global uniqueness, exactly-once delivery, or Byzantine fault tolerance.

## Unknown versions and limits

The v1 decoder rejects unknown body versions. An ingress/storage layer may preserve original opaque bytes in quarantine, but MUST NOT hydrate them as v1 or execute payloads. Quarantine persistence is not implemented here.

Maximum payload is 16 MiB. Implementations may impose lower limits before allocation. Decoder nesting depth is capped at 32 and collection sizes at 100,000.

## Test vectors and conformance

`tests/vectors/event-v1.json` contains a deterministic test-only Ed25519 seed and expected canonical body, signature, event ID, and envelope bytes. The private seed is public fixture material and MUST NEVER be reused for a real identity.

The JavaScript and Python suites independently encode/sign the same fixture, compare exact bytes, verify the event, and reject altered payloads/signatures, wrong writer-key bindings, wrong signature domains, non-minimal integers, duplicate keys, trailing bytes, and unknown versions. The fixture is not a production key or credential.

## Not implemented by this milestone

No Hypercore adapter, SQLite projection, feed-key binding service, capability authorization, key rotation/recovery policy, replication protocol, application payload registry, or control-panel event history is implemented yet. Those components must consume verified events through explicit interfaces and must not silently expand the event wire format.
