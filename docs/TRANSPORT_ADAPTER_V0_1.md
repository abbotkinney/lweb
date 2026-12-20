# Transport Adapter Contract v0.1

**Status:** Experimental reference API; not a stable ABI or wire protocol.

## 1. Responsibility boundary

A transport adapter moves one opaque byte message between local endpoints. It MUST NOT parse, rewrite, compress, authenticate, reorder fields in, or assign application meaning to RP-13 or RP-13E bytes. The caller supplies the complete protocol payload. LWeb owns resource identity, discovery policy, route selection, cache policy, and resource verification.

The initial Python contract is in `lweb.transport`:

- `Transport`: `max_payload`, `send(data, peer)`, `receive(timeout)`, and `close()`.
- `ReceivedMessage`: immutable payload bytes and an adapter-specific source locator.
- `TransportError`, `TransportClosed`, `MessageTooLarge`: typed delivery failures.
- `SimulatedTransport`: deterministic in-memory point-to-point endpoint.
- `UDPTransport`: IPv4 UDP datagram endpoint.

This API is a reference implementation for software integration. It is not yet a cross-language ABI or a finalized network protocol.

## 2. Message and lifecycle semantics

1. One call to `send` represents one message. Adapters MUST preserve its exact byte sequence.
2. Payloads are immutable `bytes`; non-byte payloads are rejected.
3. A successful send means accepted by the local adapter/OS, not delivered, acknowledged, or processed by the peer.
4. `receive(timeout)` returns one message, or `None` when its timeout elapses. A timeout of `None` waits indefinitely.
5. `close()` releases local resources. Operations after close raise `TransportClosed`.
6. A received peer locator is transport-specific and MUST NOT be treated as identity, authorization, or publisher proof.
7. Errors are surfaced; adapters MUST NOT silently truncate or reinterpret payloads.

## 3. Bounds and fragmentation

Every adapter exposes a configured `max_payload`. Oversized outbound messages raise `MessageTooLarge`; a datagram larger than the configured receive bound is rejected. The adapter does not fragment or reassemble messages in v0.1.

The default is 1200 bytes as a conservative software profile, not a claim about any radio, LoRaWAN region, MTU, or RP-13/RP-13E payload budget. Deployments MUST select a bound appropriate to the actual path and all framing overhead. A future fragmentation layer requires its own explicit message IDs, ordering, reassembly limits, timeout, duplicate handling, and integrity rules.

## 4. Adapter-specific behavior

### Simulated link

`simulated_pair()` creates two in-memory endpoints. It is intended for deterministic unit tests and protocol integration without attached hardware. It does not model RF loss, airtime, congestion, or radio scheduling.

### UDP

`UDPTransport` sends one IPv4 UDP datagram per message. UDP is best-effort: packets may be lost, duplicated, or reordered. This adapter adds no retry, acknowledgement, encryption, authentication, or replay protection. Applications requiring those properties must obtain them from their separately specified protocol/security layer.

The current receive implementation serializes socket receive and close operations. A later asynchronous adapter contract may define cancellation and concurrent receive behavior explicitly.

## 5. Security and protocol boundaries

- RP-13 and RP-13E remain authoritative for their own defined semantics.
- This adapter does not implement or emulate RP-13E authentication, replay protection, authority, or FSM rules.
- A successful UDP send is not a security or delivery guarantee.
- Peer addresses are routing hints only.
- Resource bytes and manifests still require LWeb's CID, schema, freshness, publisher, and authorization checks.
- Discovery messages are application-level LWeb operations; this API creates no RP-13 opcode.

## 6. Known gaps before a stable contract

The following require explicit design and conformance tests before declaring ABI stability:

- asynchronous receive and cancellation semantics;
- concurrent send/receive guarantees per implementation;
- buffer ownership/lifetime for zero-copy adapters;
- capability negotiation and path MTU reporting;
- retry, duplicate, ordering, and backpressure policies;
- address mapping across USB, LoRa, LoRaWAN, and IP;
- adapter authentication boundary and error taxonomy;
- rate limits and resource accounting;
- radio-specific fragmentation, airtime, duty-cycle, and regional constraints.

## 7. Verification

The reference tests cover byte preservation, source locator reporting, timeout behavior, close behavior, payload bounds, and UDP loopback. They do not prove Internet interoperability, RF performance, secure transport, or LoRa/LoRaWAN support.
