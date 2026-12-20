# LWeb Capability Acceptance Matrix

**Status:** implementation gates; no capability is promoted to complete by this document.
**Working branch:** `foundation/local-resolver-v0.1`

This matrix defines what must exist before LWeb may advertise the corresponding capability. A demo, mock, interface, or design document is not sufficient evidence.

## 1. RP-13 codec integration

**Authority:** `abbotkinney/RP13` `main`; `rp13_codec.py`, `vectors.json`, and the canonical receiver remain authoritative.

Required:
- Import/use the canonical codec; do not duplicate its parser, builders, opcode registry, or state machine in LWeb.
- Treat the complete 13-byte frame as opaque transport bytes.
- Route version-1/protected-profile traffic to its separately specified RP-13E implementation; never interpret it as plaintext RP-13 v1.
- Run canonical golden vectors against the LWeb adapter in CI, pinned to an explicit RP13 commit.
- Preserve raw bytes exactly across simulated, UDP, TCP, serial, and radio adapters.

Acceptance evidence:
- Every canonical v1 golden vector accepted/rejected as specified.
- Reserved RP-13E version vector rejected by the v1 adapter.
- Byte-for-byte equality before and after transport.
- No changes to RP13 codec/engine or wire contract from LWeb.

Initial adapter: `lweb/rp13.py`. It is a thin wrapper around an injected canonical codec, not a codec implementation.

## 2. Authenticated peer identity

**Authority:** RP-13E must first ratify and implement one normative authenticated profile. RP-13 v1 node IDs, IP addresses, MAC addresses, LoRa addresses, and discovery claims are locators/identifiers, not cryptographic identity.

Required:
- One ratified key/profile choice and normative envelope specification.
- Peer enrollment/provisioning, key epochs, rotation, revocation, and unknown-peer policy.
- Verify the authentication tag/signature before admitting identity, capabilities, or publisher claims.
- Bind the authenticated cryptographic principal to the claimed RP node ID and LWeb publisher/resource namespace.
- Fail closed on malformed envelope, unknown key, revoked peer, identity mismatch, or unsupported profile.
- Keep RP-13E security semantics in the RP-13E receiver/profile adapter; LWeb consumes verified identity evidence.

Acceptance evidence:
- Positive and negative vectors for valid, wrong-key, tampered, unknown, revoked, and identity-mismatch cases.
- Tests prove unauthenticated transport source locators never become trusted identity.
- Tests prove a remote manifest cannot self-assert publisher verification.
- Cross-runtime vectors and a real receive-path integration test.

Current blocker: RP-13E main explicitly documents that production authentication is not integrated into its receiver path.

## 3. Replay defense

Required:
- Authenticated per-peer sequence/counter semantics and key-epoch binding.
- A specified replay window/bitmap or strictly monotonic counter policy.
- Defined persistence across process/device restart, counter exhaustion, wrap, rekey, and clock loss.
- Duplicate and stale messages rejected before any state mutation.
- Replay state scoped to authenticated sender and key epoch; no global counter shared across peers.

Acceptance evidence:
- Duplicate, stale, reordered-within-window, outside-window, wrap, restart, rekey, and concurrent-arrival tests.
- Crash/restart test proving previously accepted authenticated messages cannot be replayed.
- Receiver state digest unchanged after every rejected replay.
- Same vectors pass every supported runtime.

Current blocker: RP-13E main documents replay and anti-downgrade as not integrated into the main receive path.

## 4. Bulk streaming

Required:
- Separate stream-capable adapter (initial target: TCP) rather than increasing UDP/radio datagram limits.
- Bounded chunk size, transfer ID, object length, content hash, chunk index/offset, and explicit end-of-transfer semantics.
- Bounded concurrent transfers, memory/disk quotas, timeouts, cancellation, backpressure, and cleanup.
- Resume semantics bound to the same immutable content ID; verify full object hash before publishing.
- Keep streaming framing outside RP-13 opcodes. A completed object is handed to the LWeb Resource Engine only after verification.

Acceptance evidence:
- Large-object transfer, interrupted/resumed transfer, missing/duplicate/out-of-order chunk, corruption, cancellation, slow-reader/backpressure, quota, and concurrent-transfer tests.
- Peak-memory bound measured under a resource substantially larger than the configured chunk size.
- No partial object becomes resolvable.

## 5. Multipath routing

**Authority:** LWeb topology map is the route graph and route-selection authority.

Required:
- Multiple independently described paths per peer/resource, each with transport, next hop, MTU, cost, latency/loss observations, freshness, and policy eligibility.
- Route computation over the canonical topology graph; transport adapters do not choose global routes.
- Loop prevention, hop/path constraints, expiry, hysteresis, and deterministic tie-breaking.
- Failover and recovery without changing resource identity or RP frame bytes.
- Distinguish route reachability from peer identity and authorization.

Acceptance evidence:
- Competing-path selection, preferred-path degradation, hard path loss, recovery, stale topology, loop, equal-cost tie, MTU mismatch, and duplicate-delivery tests.
- Simulated multi-node topology tests with deterministic expected route traces.
- Metrics show route changes and failure reasons.

## 6. Direct LoRa adapter

Required:
- A real SX1262/board adapter with explicit board pin/serial profile, modem configuration, packet-size ceiling, receive/transmit lifecycle, and one owner for radio/MAC/channel access.
- Respect regional frequency, power, airtime/duty-cycle/dwell constraints and the radio stack's channel-access authority.
- Define mapping of one or more RP frames to radio packets without changing the RP wire format; fragmentation must be separately bounded and specified if needed.
- Keep a simulator and hardware-in-loop tests.

Acceptance evidence:
- Host driver tests and two-node radio exchange with raw-frame byte equality.
- Loss, duplicate, range, queue saturation, radio reset, and MTU tests.
- Captured configuration and test logs; hardware test is not inferred from a compile or mock.

## 7. LoRaWAN adapter

LoRaWAN is not a peer mesh. It is a managed star/network-server path and must be implemented separately from direct LoRa.

Required:
- Explicit LoRaWAN network-server/application integration and device identity/session provisioning.
- Uplink/downlink mapping, payload limits for the actual region/data rate, confirmed/unconfirmed behavior, duty-cycle/fair-use constraints, downlink scheduling, and gateway/network-server errors.
- No assumption that arbitrary node-to-node forwarding or immediate downlink is available.
- Keep LoRaWAN device credentials and network-server trust separate from LWeb publisher identity.

Acceptance evidence:
- Integration tests against a supported network-server sandbox or test environment.
- Device join/session, uplink, scheduled downlink, payload-boundary, duplicate, expiry, and network-server failure tests.
- At least one real device-to-network-server acceptance run.

## Dependency order

1. RP-13 v1 codec boundary and byte-exact CI conformance.
2. RP-13E normative profile decision and production receiver/security implementation in the RP-13E repository.
3. LWeb authenticated identity/replay integration against that receiver.
4. TCP bulk streaming and verified resource publication.
5. Topology-backed multipath selection/failover.
6. Direct SX1262 LoRa adapter.
7. Separate LoRaWAN network-server adapter.

## Claim policy

A capability is labelled **implemented** only when code exists; **tested** only when automated tests run; **verified** only when acceptance evidence is retained for the relevant environment. Mock-only evidence is labelled simulated. Hardware, network-server, and cross-runtime claims require their corresponding integration runs.
