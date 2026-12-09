# LWeb Transport Independence and Multi-Path Architecture

**Status:** Architectural direction accepted; adapter API and individual transport profiles are proposals until implemented and tested.  
**Scope:** LWeb application/resource architecture and its adapters to RP-13, RP-13E, and underlying networks.  
**Non-goal:** This document does not amend RP-13 or RP-13E wire formats, security rules, or frozen conformance vectors.

## 1. The ethos: ask the right questions

LWeb should be transport-independent.

LWeb should not need to know whether a message arrived over direct LoRa, LoRaWAN, Wi-Fi, USB, Ethernet, cellular, or the Internet. It should reason about:

1. **What resource, peer, or service is being addressed?**
2. **What information or state transition is being requested?**
3. **Is the sender authenticated and authorized for this operation?**
4. **What delivery and freshness guarantees does the operation require?**
5. **Which available path can satisfy those requirements safely and efficiently?**

A resource has one identity regardless of how it travels. A Venice map is the same LWeb resource whether obtained from a local cache, a neighboring Wi-Fi peer, a radio-assisted discovery exchange, or an Internet gateway.

Transport independence does not mean all transports are equivalent. They have different payload limits, latency, reliability, energy cost, addressing, topology, and delivery semantics. LWeb must expose those capabilities to policy without leaking transport-specific details into application resource identity.

## 2. Responsibility boundaries

LWeb is a resource and application environment. It owns names, resource identity, manifests, resolution, discovery policy, cache policy, route selection, and gateway integration.

RP-13 and RP-13E remain separate projects and authorities:

- **RP-13:** compact message/frame and application-profile semantics, according to its canonical specification.
- **RP-13E:** its specified authentication, replay protection, authority, rules, and bounded state/execution mechanisms.
- **RPRL / RPFS / RPEX:** use only their separately documented contracts; LWeb must not invent or redefine their semantics.
- **LWeb:** resource names, resource identity, discovery, cache, multi-path routing, and application behavior.
- **Transport adapters:** network-specific delivery, addressing, framing, fragmentation, and link status.

Underlying network layers retain their own responsibilities:

| Responsibility | Owning layer |
|---|---|
| Radio modulation and PHY | LoRa radio / other physical interface |
| Link access and local radio scheduling | Custom MAC or radio driver |
| LoRaWAN sessions and network routing | LoRaWAN stack and network server |
| IP addressing and routing | IP network |
| Compact protocol frame semantics | RP-13 |
| Extended authentication and replay controls | RP-13E profile, where required |
| Operation permissions and bounded transitions | Authoritative RP-13E rules/FSM contracts |
| Resource naming and identity | LWeb |
| Discovery, cache, route choice, and resource handoff | LWeb |
| HTTP/DNS/MQTT translation | Explicit LWeb gateway adapters |

RP-13E is not a replacement for LoRaWAN, IP, Wi-Fi, or their security mechanisms. It can provide an additional application-level security boundary above them when the selected profile requires it.

## 3. Layered architecture

```text
LWeb applications and browser
        |
Resource names / RIDs / manifests / cache
        |
LWeb resolver + discovery + multi-path route policy
        |
RP-13 / RP-13E adapters
        |
Transport adaptation layer
        |
+---------+----------+----------+----------+-----------+
| Direct  | LoRaWAN  | Wi-Fi    | USB      | Internet  |
| LoRa    |          | UDP/TCP  | Serial   | IP/HTTPS  |
+---------+----------+----------+----------+-----------+
        |
Physical and link networks
```

The diagram is conceptual. It does not prescribe that every message must pass through RP-13E, or that every resource must use RP-13 framing. The selected application profile determines which message/security representation applies. Bulk objects may use a separate transfer protocol while retaining LWeb resource identity and CID verification.

A gateway may receive a logical message on one transport and forward it over another. It must preserve the end-to-end protected application bytes and semantics. It may add or remove transport-specific outer framing, addressing, hop metadata, or delivery metadata. It must not silently rewrite an RP-13 frame, change an opcode, or claim an authorization decision on behalf of an endpoint.

## 4. Four transport families

### 4.1 Direct LoRa / custom radio network

Use for compact messages, presence, small state changes, geographic references, discovery hints, and store-and-forward exchanges where the custom network profile permits them.

The project owns its link addressing, scheduling, routing, retries, relay rules, and congestion behavior. Those are separate from LoRa modulation itself. Mesh behavior is not supplied automatically by the SX126x radio.

Large resources must not be pushed over a low-rate radio simply because the application can name them. A radio announcement can identify a resource and direct the requester to another available path.

### 4.2 LoRaWAN

Treat LoRaWAN as a distinct managed star-network adapter, not as the custom peer mesh.

- LoRaWAN owns device sessions, network-layer security, gateway forwarding, and network-server behavior.
- LWeb application payloads may carry compact RP-13 or other explicitly profiled application messages when they fit.
- RP-13E can add end-to-end application authentication/authorization across network-server and gateway boundaries when the security profile requires it.
- LoRaWAN does not provide general end-device peer-to-peer mesh routing.
- Payload limits depend on region, data rate, and current LoRaWAN version/configuration. Airtime, duty-cycle, dwell-time, downlink scheduling, and device class constraints must be enforced by the adapter and deployment profile.

Do not assume a 13-byte RP-13 frame or a 19-byte RP-13E envelope fits every regional/data-rate configuration. Calculate the complete application payload and overhead for the actual deployment. Class A downlink timing and constrained downlink capacity matter. Do not use LoRaWAN as a bulk LWeb object-transfer path.

### 4.3 Wi-Fi / LAN

Wi-Fi is a high-capacity local path candidate.

- UDP can carry bounded datagrams and compact protocol frames.
- TCP can carry reliable streams and larger resource-transfer sessions.
- HTTP can support explicit resource/gateway APIs.
- WebSocket can synchronize interactive browser interfaces.
- LAN discovery can use a separately selected mechanism and must remain policy-controlled.

The adapter must define packet boundaries, stream framing, MTU behavior, timeouts, backpressure, peer authentication, and duplicate handling. “UDP” and “TCP” are not complete adapter specifications by themselves.

### 4.4 Internet and gateways

Internet gateways may translate explicitly supported LWeb requests to DNS, HTTP(S), WebSocket, MQTT, or other external services.

Gateway access is an explicit policy choice, not an implicit escape hatch. Gateways must enforce destination allowlists, SSRF defenses, redirect policy, quotas, timeouts, provenance tracking, content-type handling, and cache rules. Internet-derived content is not trusted merely because it was fetched over HTTPS.

LWeb should remain useful when no gateway or Internet connection exists.

## 5. A common transport adapter contract

Every transport adapter should implement a common conceptual contract. The following C-like shape is illustrative, not a stable ABI:

```c
typedef struct {
    uint8_t  transport_id;
    uint16_t source;
    uint16_t destination;
    uint16_t payload_length;
    const uint8_t *payload;
    uint32_t flags;
} lweb_transport_packet_t;

typedef struct {
    int (*init)(void *config);
    int (*send)(uint16_t destination,
                const uint8_t *data,
                uint16_t length);
    int (*receive)(lweb_transport_packet_t *packet);
    int (*available)(void);
    void (*shutdown)(void);
} lweb_transport_t;
```

Before this becomes a real header/API, specify:

- ownership and lifetime of transmit and receive buffers;
- whether receive is polling, callback, event, or queue based;
- thread/task safety and reentrancy;
- maximum payload and effective MTU;
- fragmentation and reassembly rules, if any;
- source/destination address namespaces and mapping;
- broadcast/multicast behavior;
- delivery, ordering, duplicate, and retry semantics;
- timeout, cancellation, backpressure, and error taxonomy;
- capability reporting and link-state changes;
- authentication boundary and peer identity source;
- resource limits, rate limits, and denial-of-service controls.

An adapter transports bytes and reports delivery facts. It does not decide whether an application operation is authorized.

Candidate layout:

```text
transport/
  interface/
    lweb_transport.h
    packet_envelope.md
  direct_lora/
  lorawan/
  wifi_udp/
  wifi_tcp/
  usb_serial/
  websocket/
  gateway/
```

Do not create empty placeholder implementations merely to imply support. Add an adapter when its contract, implementation, and tests exist.

## 6. Separate message security from transport security

These protections cover different boundaries:

- **Link/network security** protects a particular network hop or session (for example, LoRaWAN session security or Wi-Fi link security).
- **RP-13E application protection**, when required by the selected profile, protects the application message across intermediary transports.
- **Publisher authorization** establishes who is allowed to publish a resource/manifest.
- **CID verification** establishes that the received bytes match the named content digest.
- **Operation authorization** determines whether a peer may request a particular action.

A gateway that can forward a packet must not thereby gain permission to modify or originate the protected instruction. Conversely, do not require redundant cryptography without a threat-model reason. Each application profile must state when RP-13E authentication is mandatory, optional, or inappropriate, and which identities/keys are trusted.

Authentication is not authorization. A validly authenticated peer may still lack permission to perform an operation.

## 7. Hybrid LoRa + Wi-Fi and transport migration

The primary hybrid target is a dual-network bridge: compact radio links handle discovery and small events; Wi-Fi/Ethernet handles larger resource transfer.

Example logical flow:

1. A requester discovers a resource through a compact radio announcement.
2. The announcement identifies the stable LWeb resource/RID and advertised revision/size, not an unverified claim that bytes are trustworthy.
3. LWeb discovers an authorized nearby Wi-Fi peer that advertises the same resource/CID.
4. LWeb requests the object over the higher-capacity path.
5. The receiver verifies exact length and CID, then applies manifest, publisher, freshness, and caller policy.
6. The application receives one logical resource result, independent of the path used.

A resource locator or route may change; the resource identity and CID do not. A resource transfer may use a separate bulk-transfer protocol. Do not fragment large objects into radio frames by default.

Suggested path policy inputs:

- resource size and required integrity;
- transport payload capacity and estimated throughput;
- latency and reliability;
- energy cost and device availability;
- airtime/duty-cycle/downlink constraints;
- peer and publisher authorization;
- route freshness and trust;
- whether the content is already cached;
- operation urgency and delivery requirements.

Route selection belongs to LWeb routing policy, not the RP-13E FSM. RP-13E's authoritative rules decide whether an operation is allowed; LWeb chooses a path for an allowed operation.

Multipath may later support parallel retrieval, failover, or redundant delivery. These require explicit duplicate suppression, replay semantics, congestion controls, and resource limits. Do not assume sending duplicates is always safer.

## 8. Discovery service

Discovery should be an LWeb application-level service, not a mandatory new RP-13 opcode.

A compact node capability record may include:

- stable node identity/reference;
- supported protocol/profile versions;
- available transport types;
- offered services;
- resource-table or manifest index version;
- cache capabilities and approximate capacity;
- authentication profile identifiers;
- record sequence and freshness/expiry information.

Do not broadcast a full resource inventory in every beacon. Advertise a bounded summary and answer detailed queries on demand.

Initial conceptual operations:

| Operation | Purpose |
|---|---|
| NODE_ANNOUNCE | Announce node presence and capability summary |
| SERVICE_QUERY | Find nodes offering a named service |
| RESOURCE_QUERY | Ask where a resource/revision may be available |
| RESOURCE_ADVERTISE | Announce availability of a resource/CID |

These names are application-level operation labels only. They are not allocated RP-13 opcodes and must not be encoded as such without a separate approved profile.

Discovery needs bounded fan-out, message size, response count, rate, lifetime, and query deadlines. Unauthenticated discovery hints are untrusted hints, not authority.

## 9. LWeb browser resolution flow

A browser request such as `venice.surf` should resolve through a local-first pipeline:

```text
LWeb browser
    |
LNR/name resolver
    |
Local manifest + object cache
    | cache miss
LWeb discovery and route policy
    |                 |
radio-capable peer   Wi-Fi/LAN peer
    |                 |
compact hint/query   resource transfer
    +--------+--------+
             |
      configured gateway
       (only if policy permits)
             |
      verify manifest and CID
             |
       store in local cache
             |
       render supported content
```

The actual implementation must define LNR name-to-resource binding and gateway policy separately. Do not assume every arbitrary website can be rendered offline or that fetched HTML/JavaScript is safe to execute. Resource verification and application sandboxing remain separate concerns.

## 10. Resource classes and preferred paths

These are routing preferences, not hard requirements:

| Activity/resource | Likely preferred path |
|---|---|
| Node presence and small discovery hints | Direct LoRa or LoRaWAN, subject to profile limits |
| Small state update / geocache event | Compact radio path when authorized and within limits |
| Resource availability summary | Radio summary; detailed query over a capable path |
| Cache inventory | Summarized radio exchange or LAN |
| Map bundle / template bundle | Wi-Fi, Ethernet, USB, or Internet gateway |
| Music metadata | Wi-Fi/LAN or cached local resource |
| Audio/media | High-capacity local or Internet path |
| Firmware/software/table bundle | Explicit high-capacity, authenticated update path |

A routing preference must never override security policy, radio regulations, or transport capacity.

## 11. Implementation sequence

1. **Transport contract:** define packet envelope, lifecycle, capabilities, error model, and ownership semantics.
2. **Simulation:** implement deterministic in-memory and UDP transports; test two or more nodes without hardware.
3. **Shared RP-13 codec boundary:** carry existing canonical frames unchanged over UDP; compare bytes against existing golden vectors.
4. **RP-13E integration:** consume the authoritative RP-13E implementation/profile and test authenticated-message forwarding and replay rejection. Do not reimplement its security logic in LWeb.
5. **Discovery:** implement bounded node/service/resource directory operations.
6. **Cache and handoff:** discover a resource over a constrained path and fetch/verify it over Wi-Fi.
7. **Direct LoRa adapter:** implement only after radio framing, MAC, addressing, scheduling, and regulatory constraints are specified.
8. **ESP32-S3/SX1262 bridge:** integrate the existing hardware without changing its firmware until a build is ready for a deliberate field test.
9. **LoRaWAN adapter:** separate implementation and interoperability tests against a real LoRaWAN stack/network server.
10. **Browser/gateway:** add local name resolution and explicit Internet translation after local resolution and cache behavior are stable.

## 12. Test strategy without repeated hardware sessions

Most architectural and protocol work should be simulated first.

| Test | Hardware required |
|---|---|
| RP-13 frame carried unchanged over UDP | No |
| RP-13E authentication/replay integration using authoritative test vectors | No |
| Two-node discovery simulation | No |
| Cache synchronization and CID verification | No |
| Multi-path selection and failover simulation | No |
| Radio adapter framing/unit tests | No |
| ESP32-S3/SX1262 integration | Yes |
| Android USB bridge integration | Phone + radio |
| LoRaWAN interoperability | LoRaWAN stack and gateway/network server |

Hardware tests should be batched. Do not ask the user to reconnect the phone/radio for software-only tests. Warn before a field test that uses the phone's USB-C port.

## 13. Open questions that must be answered before freezing interfaces

1. What is the canonical LWeb logical message envelope, and which fields belong to LWeb versus RP-13/RP-13E versus the transport?
2. Which message classes require RP-13E authentication, and what is the exact endpoint identity/trust model?
3. Does each transport carry a complete RP-13 frame, an RP-13E protected envelope, or a separately defined LWeb object-transfer record?
4. What are the exact maximum payloads and fragmentation rules for each selected deployment?
5. How are node IDs mapped to direct-LoRa addresses, LoRaWAN DevEUI/application identities, IP endpoints, and USB peers?
6. What delivery semantics does each operation require: best effort, acknowledged, ordered, durable, or idempotent?
7. How are duplicates, retries, replay, message expiry, and store-and-forward handled consistently?
8. How does discovery authenticate capability claims and prevent directory poisoning?
9. How are resource publisher trust, manifest freshness, revocation, and offline trust updates handled?
10. What is the routing policy when multiple paths disagree about availability, revision, or publisher?
11. Which resource classes may be fetched from an Internet gateway, and what are the safe rendering/execution rules?
12. What are the memory, flash, airtime, battery, and CPU budgets on the ESP32-S3/SX1262 target?
13. What must remain interoperable with existing RP-13 and RP-13E implementations, and what requires a separately versioned profile?

These questions are design gates, not blockers to simulation. Keep uncertain choices explicit and reversible until evidence supports a decision.

## 14. Non-negotiable invariants

- One logical resource identity across every transport.
- Transport adapters do not rewrite RP-13 frame semantics or RP-13E protected application content.
- A gateway is a forwarder/translator only within an explicit policy and cannot grant itself endpoint authority.
- Authentication, authorization, integrity, freshness, and delivery are distinct checks.
- RP-13, RP-13E, LoRa, LoRaWAN, Wi-Fi, IP, and USB retain separate responsibilities.
- Resource identity is not a locator; a route change does not create a new resource.
- Small radio messages advertise, discover, and coordinate; high-capacity paths transfer large objects.
- LWeb works locally without Internet or cloud availability.
- No new mandatory RP-13 opcode is introduced by this architecture.
- No transport is marked supported until its adapter contract, implementation, and tests exist.
