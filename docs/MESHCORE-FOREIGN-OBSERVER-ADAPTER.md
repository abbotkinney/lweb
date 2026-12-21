# MeshCore Foreign-Observer Adapter — Design Specification

**Status:** Proposed adapter profile; implementation not yet present.  
**Target:** L-Web transport / observation layer, mapped through LSI-1.  
**Reference implementation studied:** Yeraze/MeshMonitor, with source and documentation inspected on 2026-12-21.  
**Scope:** Read-only collection of MeshCore regional observations for independent network intelligence. This document does not modify MeshCore, MeshMonitor, RP13, or RP-13E.

## 1. Decision

Implement the first MeshCore integration as a **foreign observer**, not as a radio node, repeater, or gateway.

The primary input is a MeshCore Analyzer-compatible MQTT region feed. This lets L-Web consume observations published by multiple independent observers without owning a radio or transmitting onto the mesh. A direct Companion/Repeater connection can be a later, separate source profile.

This is an external observation adapter. It is not a MeshCore implementation and must not claim access to private operator logs or unobserved relay behavior.

## 2. Verified reference behavior

The MeshMonitor documentation and source establish the following:

- A MeshCore MQTT ingest source subscribes to `meshcore/{REGION}/+/packets` and `meshcore/{REGION}/+/status`.
- The region segment is an observer-location code (documented as IATA-style, e.g. `MCO`), not the MeshCore RF region or repeater forwarding scope.
- The MQTT ingest source is structurally receive-only: it has no radio and does not publish or transmit onto the mesh.
- A region feed contains copies of frames heard by different observers. Each reception is useful evidence because SNR/RSSI differs by observer. Preserve these reception records; group them for display/analysis rather than deleting the per-observer measurements.
- Packet observations can include receipt time, route type, payload type, relay-hash chain, hop count, SNR, RSSI, and raw frame bytes/hex.
- A Companion can supply OTA observations through its `LogRxData` (0x88) push. A Repeater's serial packet log requires a firmware build with `MESH_PACKET_LOGGING=1`; stock repeater firmware does not emit that packet log over serial.
- Observer status is about the publishing observer (for example battery, uptime and noise floor), not proof that every node it heard is currently reachable.
- MeshMonitor explicitly warns that MQTT-ingested adverts are not signature-verified by default. L-Web must not treat an advert's decoded identity, name, or position as trusted until its own verifier validates the signature and freshness.
- Channel content is only readable when the observer has the relevant channel key. Direct messages encrypted to another recipient are not exposed by the region feed.
- A channel message heard by multiple observers is one logical message with multiple reception observations. Keep both concepts distinct.

Primary references:
- https://meshmonitor.org/features/meshcore-mqtt-ingest
- https://meshmonitor.org/features/meshcore-using
- https://meshmonitor.org/features/meshcore-analyzer-observer
- https://meshmonitor.org/features/meshcore-configuration
- https://github.com/Yeraze/meshmonitor/blob/main/docs/features/meshcore-mqtt-ingest.md
- https://github.com/Yeraze/meshmonitor/blob/main/src/server/migrations/075_meshcore_packet_log.ts
- https://github.com/Yeraze/meshmonitor/blob/main/src/server/migrations/158_meshcore_packet_log_observer.ts

## 3. L-Web placement

Keep this adapter outside the RP13 and RP-13E frame parsers. It is an external transport/source adapter feeding validated observation records into LSI-1's observation and audit consumers.

```text
MeshCore Analyzer MQTT broker(s)
          |
          | subscribe only: packets + status
          v
MeshCore MQTT Foreign-Observer Adapter
          |
          +--> topic / payload parser (versioned, bounded)
          +--> raw-frame preservation + digest
          +--> advert signature / freshness verifier
          +--> observer attribution + reception correlation
          |
          v
L-Web Observation Ingest API
          |
          +--> packet_receptions
          +--> logical_frames (derived grouping)
          +--> node_observations
          +--> observer_telemetry
          +--> route_observations
          |
          v
LSI-1 Service Directory / Observation streams / Audit consumers
```

The adapter MUST NOT:
- publish to the broker;
- send packets, adverts, messages, traces, or commands to MeshCore;
- inject observed frames into RP13/RP-13E as if they were native frames;
- mark an advertised node as authenticated merely because it was discovered;
- infer a complete route, delivery, or execution result from one observer's packet capture;
- create a new RP13 or RP-13E opcode.

## 4. Source profiles

### Profile A — Regional MQTT feed (first implementation)

- Transport: MQTT over TLS or secure WebSocket MQTT where supported by the selected broker.
- Topics: `meshcore/{REGION}/+/packets` and `meshcore/{REGION}/+/status`.
- Access: operator-approved broker URL, region, and credentials; credentials stored in L-Web's secret store, never in source descriptors or logs.
- Behavior: subscribe-only client; unique client ID; bounded reconnect/backoff; explicit broker identity and region provenance.
- Coverage: observations contributed by the observers publishing to that broker, not the entire radio network by definition.

Do not hard-code one public broker or region. Broker presets, if later added, must be verified against the operator's current published connection instructions.

### Profile B — Local MeshCore Companion (later)

- Attach through a supported Companion serial/TCP API only with the operator's explicit device authorization.
- Capture Companion `LogRxData` OTA observations where supported.
- Do not take over a serial port already owned by another application.
- Keep the Companion's radio control plane separate from the observer adapter; the first version should expose receive events only.

### Profile C — Repeater serial log (later / optional)

- Only supported when the connected firmware explicitly enables packet logging (documented MeshMonitor build flag: `MESH_PACKET_LOGGING=1`).
- Detect unavailable logging and report it as unsupported rather than presenting an empty capture as zero traffic.

## 5. Normalized event model

Store **one row per reception**, not one row per deduplicated frame. Multiple observers hearing the same raw frame are independent measurements.

Minimum reception record:

| Field | Type / meaning |
|---|---|
| `event_id` | L-Web-generated immutable observation ID |
| `protocol` | Constant `meshcore` |
| `source_id` | Configured broker/source identity |
| `region_code` | MQTT observer-location region |
| `observer_public_key` | Observer identity from authenticated/validated feed data when available |
| `observed_at` | Observer/feed receipt timestamp, preserving original value |
| `ingested_at` | L-Web UTC ingestion timestamp |
| `raw_frame_digest` | SHA-256 of exact raw frame bytes, when present |
| `raw_frame` | Original bytes/hex, subject to retention and access policy |
| `route_type` | Decoded route type, nullable until parser supports it |
| `payload_type` | Decoded payload type, nullable until parser supports it |
| `relay_hashes` | Ordered relay-hash sequence as observed |
| `hop_count` | Explicit decoded count, not guessed |
| `snr_db` / `rssi_dbm` | This observer's reception measurements |
| `payload_size_bytes` | Raw frame/payload size where known |
| `signature_state` | `unverified`, `valid`, `invalid`, or `unsupported` |
| `freshness_state` | `current`, `stale`, `replayed`, or `unknown` |
| `parser_version` | Exact adapter/parser version |
| `provenance` | Broker, topic, and observer attribution evidence |

Keep the raw payload even when decoding is partial, within configured privacy and storage limits. Unknown payload types must be retained as opaque observations, not discarded.

Derived logical-frame grouping may use `raw_frame_digest` plus a bounded time window, but it must not erase reception rows. Identical bytes can represent repeated transmissions in some circumstances; a digest alone is not a globally unique packet ID.

### Separate event classes

1. `packet_reception` — one observer's receipt of one frame.
2. `node_advert_observed` — decoded advert fields, with signature and freshness state.
3. `observer_status` — status of the publishing observer.
4. `route_observation` — decoded route/relay-chain evidence from a frame.
5. `channel_message_observed` — decrypted message only when an authorized channel key is available.
6. `connection_event` — broker connect, disconnect, auth failure, reconnect and subscription status.

Do not conflate these with LSI execution receipts. MeshCore packet observation does not prove that an application request was executed or that a business transaction committed.

## 6. Trust and evidence model

Every fact must carry its evidence class:

- **Directly observed:** raw frame received from a named broker/observer with receipt metadata.
- **Cryptographically verified:** signature verified against the correct protocol identity and validation rules.
- **Decoded:** parser successfully interpreted a field; decoding alone is not authentication.
- **Correlated:** multiple receptions or frames grouped by a documented heuristic.
- **Inferred:** derived conclusion with method and confidence recorded.
- **Unavailable:** the source does not expose the requested fact.

Advert verification is a mandatory gate before using an advert to establish a trusted node identity, authoritative location, or capability. Keep invalid and unverified adverts available as quarantined observations for security analysis, but exclude them from trusted directory state.

A broker's authenticated MQTT connection authenticates access to that broker; it does not independently authenticate every observer or every radio advert. Preserve broker, topic, observer, and signature provenance separately.

## 7. LSI-1 integration

Expose the adapter as an LSI-1 external observation provider. Suggested human-readable service namespace:

- `lweb.observation.meshcore`

Suggested logical methods (names only; **not assigned numeric service/method IDs or RP13 opcodes**):

- `sources.list` — list configured read-only sources and connection state.
- `packets.query` — bounded query by time, region, observer, route type, payload type or digest.
- `nodes.query` — query observed nodes with signature/freshness state.
- `routes.query` — query observed relay chains and hop distributions.
- `telemetry.query` — query observer status and node-reported measurements.
- `events.subscribe` — bounded observation stream with sequence numbers and explicit reconnect semantics.

Every query result must include provenance, time range, parser version, and evidence class. Read-only methods carry the LSI READ_ONLY flag. No send, remote-admin, configuration-write, or radio-control method is exposed by this profile.

The adapter MUST preserve LSI-1's distinctions between DISCOVERED, REACHABLE, HEALTHY, AVAILABLE and AUTHORIZED. A node seen in an advert is DISCOVERED; it is not thereby REACHABLE or AUTHORIZED.

## 8. Storage and retention

Use append-oriented observation tables with indexes on:
- `(source_id, observed_at)`;
- `(observer_public_key, observed_at)`;
- `(raw_frame_digest, observed_at)`;
- `(payload_type, observed_at)`;
- `(route_type, observed_at)`.

Keep raw receptions and derived aggregates separate. Make retention configurable by source and data class. A regional feed can be much higher volume than a single local radio; enforce byte caps, row caps, and age limits. Record every prune/retention action as an operational metric, not as a network event.

Do not adopt MeshMonitor's storage defaults as L-Web defaults without workload tests. MeshMonitor documents a 50,000-packet / 24-hour default for its regional packet monitor; this is a reference configuration, not a universal requirement.

## 9. Metrics and questions this history can answer

- Observer coverage by region and time.
- Number of distinct observers hearing a frame.
- Per-observer RSSI/SNR distributions.
- Advert discovery rate and verified/unverified ratio.
- Observed route-type and hop-count distributions.
- Relay-hash frequency and observed path diversity.
- Packet volume by payload type.
- Broker availability, reconnect time and ingestion lag.
- Changes in node last-heard observations, with stale/replay safeguards.

The dataset cannot, by itself, prove:
- every relay that participated;
- successful delivery to the final recipient;
- that a packet was executed by an application;
- why an unseen node did not relay;
- global network membership or total network size;
- private node state that was never published.

## 10. Security, privacy and operational requirements

- TLS certificate validation on by default.
- Credentials kept in secret storage and redacted from logs.
- Read-only broker ACL where the broker supports it.
- Unique client ID and subscription-only implementation; tests assert no publish calls.
- Per-source rate limits, bounded queues, payload-size limits and backpressure.
- Strict parser bounds and fuzz tests for malformed MQTT payloads and raw frames.
- Signature verification and replay/freshness checks before trusted state updates.
- Data minimization for decrypted channel content; store ciphertext/raw frames by default unless keys and policy authorize decoding.
- Per-source authorization on queries; private positions and sensitive channel data are not globally exposed.
- No automatic peer trust or admission from discovery.

## 11. Conformance and acceptance tests

1. Connect to a test broker using TLS and subscribe only to the two documented topic patterns.
2. Assert the adapter never publishes, even after reconnect or parser failure.
3. Ingest one frame from two observers and preserve two reception rows with their separate signal values.
4. Group those rows into one derived logical-frame view without deleting either reception.
5. Reject malformed JSON/binary envelopes, oversized frames, invalid topic regions and invalid field lengths without crashing or unbounded allocation.
6. Preserve unknown payload types as opaque records.
7. Verify advert signatures using protocol-correct test vectors; invalid and unverified adverts never enter trusted node state.
8. Reject stale/future/replayed advert state updates while retaining the raw observation with a flagged status.
9. Ensure observer status does not refresh a node's RF last-heard time.
10. Simulate broker loss, TLS failure, auth rejection and reconnect; report each as a connection event.
11. Verify query results include source, observer, timestamp, parser version and evidence class.
12. Verify LSI discovery state: DISCOVERED does not imply REACHABLE, HEALTHY, AVAILABLE or AUTHORIZED.
13. Run all parser and storage tests without physical MeshCore hardware.

## 12. Implementation sequence

1. **Protocol evidence:** pin the MeshCore Analyzer MQTT payload format to a versioned source/spec and create fixtures from documented examples or authorized captures. Do not guess payload fields from topic names.
2. **Read-only MQTT client:** implement source config, secret handling, TLS, subscribe-only lifecycle, reconnect/backoff and health metrics.
3. **Raw observation journal:** persist exact payload/frame bytes, source/topic/observer provenance and timestamps before higher-level interpretation.
4. **Decoder and verifier:** versioned payload/frame parser, advert signature verifier, replay/freshness handling and opaque fallback.
5. **Normalized storage:** reception rows plus derived grouping and telemetry series.
6. **LSI-1 read API:** query and subscribe methods, READ_ONLY descriptors, bounded filters and provenance.
7. **Analysis tests:** multi-observer correlation, coverage and route analytics.
8. **Optional direct-radio profiles:** Companion and packet-logging Repeater only after MQTT ingestion is stable.

## 13. Current implementation status

This document is a design/specification change only. It does not claim that an MQTT client, parser, database migration, signature verifier, dashboard, or live broker connection has been implemented or tested. The next code PR must begin with step 1: pin the Analyzer payload contract and add golden fixtures before implementing ingestion.
