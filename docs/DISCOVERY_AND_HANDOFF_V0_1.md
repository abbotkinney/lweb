# LWeb Discovery and Small-Resource Handoff v0.1

**Status:** Experimental application service; not a new RP-13 opcode or a stable wire protocol.

## Scope

This milestone adds a small versioned JSON control envelope over the existing Transport interface. It provides peer capability discovery and bounded resource handoff for simulation and constrained IP tests.

The service does not parse, rewrite, or wrap RP-13/RP-13E frames. Those remain opaque transport payloads when passed through the adapter directly. The JSON records defined by this experiment are separate LWeb application-level control messages, not RP-13 opcodes.

## Operations

- discover: request the remote node's declared node ID, services, and supported profile labels.
- peer_record: return those capability labels.
- resource_get: request one canonical LWeb resource name.
- resource_data: return a manifest summary and base64-encoded bytes.
- resource_error: return a typed reason when the peer cannot provide the resource.

Every record contains service_version 1, a request ID, and a kind. JSON is UTF-8, keys are serialized deterministically, and the complete record must fit one transport message. There is no fragmentation, retry, multiplexing, or request correlation queue in this version; use one outstanding request per endpoint.

## Resource verification and trust

The requester canonicalizes the resource name, validates manifest fields, checks exact byte length and SHA-256 CID, and only then installs the bytes and manifest into its local resolver.

A remote publisher_verified claim is deliberately not transferred. The installed manifest is always marked publisher_verified=False; cryptographic publisher verification and trust-store integration are not implemented by this service. A caller that requires verified publishers must continue to enforce that policy.

## Limits

- The service defaults to a 512-byte maximum resource object, in addition to the transport's message-size limit.
- Base64 and JSON overhead count toward the transport limit.
- Oversized records fail explicitly; this version does not fragment or stream objects.
- UDP remains best-effort. Discovery and transfer requests can time out or be lost.
- The service is point-to-point. It does not implement broadcast, multicast, routing, peer authentication, replay defense, or directory poisoning protection.
- Node IDs and capability claims are untrusted input until authenticated by a separately approved identity/profile layer.

## Tests

Tests exercise discovery, small-object handoff, canonical resource names, CID/length verification, trust downgrading, timeouts, and explicit size-limit behavior over the simulated transport. This is not evidence of RF or LoRaWAN support.

## Next gates

1. Integrate authoritative RP-13 frame codec and RP-13E implementation without reimplementing their semantics.
2. Add authenticated peer identity and request replay protection using the approved profile.
3. Define a streaming/bulk-transfer path for Wi-Fi/TCP rather than increasing radio or UDP datagram limits.
4. Add bounded directory freshness, query fan-out, rate limiting, and multi-peer route selection.
