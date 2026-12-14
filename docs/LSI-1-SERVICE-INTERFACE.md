# LSI-1 — LWeb Service Interface

**Status:** Draft specification, revision 1.0-draft  
**Scope:** Native service discovery, description, invocation semantics, streaming, transport adaptation, and execution receipts for LWeb.  
**Normative language:** MUST, MUST NOT, SHOULD, SHOULD NOT, and MAY are used in their usual standards-track sense.

LSI-1 defines a transport-independent service interface for LWeb. It is the common contract between the LWeb Service Directory, RPC Dispatcher, native and external transport adapters, Canoe's Service Explorer, and audit consumers.

LSI-1 is not a replacement for RP13, RP-13E, VCF, R-LINK, CHIRP, or MCP. It does not allocate or change any RP13/RP-13E opcodes. It defines service semantics above those wire protocols and requires each adapter to map those semantics without changing the underlying protocol's meaning.

## 1. Design goals

1. **Native-first:** LSI-1 is the canonical LWeb service model. External protocols are adapters.
2. **Transport-independent:** A service method has one semantic definition even when reachable over multiple transports.
3. **Local-first:** Discovery, descriptor lookup, and cached service use MUST work without internet or a central registry.
4. **Binary and deterministic:** Canonical descriptors and native records use fixed-width binary fields, big-endian integer cursors, explicit lengths, and deterministic ordering.
5. **Table-driven:** Names, descriptions, and optional human-readable metadata live in local descriptor/string tables, not repeated in compact requests.
6. **Trust separation:** Discovery is not authorization. CHIRP and the applicable policy authority decide whether a caller may execute a method.
7. **Auditable:** Each accepted execution can produce a receipt that binds the caller, provider, method, request correlation, outcome, and relevant object digests.
8. **Graceful degradation:** A transport failure does not invalidate the service definition or prevent use through another permitted transport.
9. **Small-device aware:** Implementations MAY omit external adapters, reflection detail, streaming, or large schemas while preserving the core descriptor and invocation semantics.

## 2. Non-goals

LSI-1 does not define:
- a new radio modulation, packet framing, RP13 opcode, or RP-13E envelope;
- cryptographic identity, key exchange, signatures, or revocation (owned by the relevant identity/security layer);
- a central mandatory registry;
- a general-purpose workflow engine or AI agent protocol;
- GPU authorization or trust decisions;
- an obligation to use Protocol Buffers, JSON, HTTP/2, or any particular programming language.

## 3. Architectural model

```text
Canoe / LWeb Service Explorer / Sigma / local applications
                         |
                  LSI client API
                         |
                 LWeb RPC Dispatcher
                  /       |       \
        Directory     Policy gate   Audit
             |             |          |
       Descriptors      CHIRP /       Receipts
       + local cache    authority
                         |
                 Adapter interface
          /       /       |       \
       RP13(E)  Connect  gRPC      MCP / CoAP
          |       |       |          |
       transports and provider runtimes
```

The directory describes *what exists*. The dispatcher routes *how to ask for it*. The policy gate decides *whether this caller may do it*. The provider performs the operation. The audit subsystem records *what happened*.

The GPU resource manager remains a presentation/compute backend. It MUST NOT parse untrusted wire frames as trusted LSI records or make authorization decisions.

## 4. Terminology

- **Provider:** A node or process that offers one or more services.
- **Service:** A named, versioned collection of methods offered by a provider.
- **Method:** A stable operation identifier scoped to a service.
- **Descriptor:** A deterministic binary description of services, methods, schemas, and display strings.
- **Instance:** A currently discoverable provider/service pair, including endpoint and transport hints.
- **Schema:** A versioned description of method input or output fields.
- **Adapter:** A translator between LSI semantics and a concrete transport/protocol.
- **Invocation:** One logical request to execute a method.
- **Receipt:** A durable record of the final outcome of an invocation.
- **Observation:** A subscription to changes/events associated with a resource or method stream.

## 5. Identifier and version rules

- `provider_id` is the provider's existing stable identity from its identity layer. LSI does not invent a competing node identity.
- `service_id` is a 16-bit unsigned integer scoped to a provider.
- `method_id` is a 16-bit unsigned integer scoped to a service.
- `schema_id` is a 16-bit unsigned integer scoped to a provider descriptor.
- `permission_id` is a 16-bit policy reference interpreted by the provider's configured policy authority. It is not a bearer credential.
- Service and method identifiers MUST NOT be silently reassigned to different meanings. Retired identifiers remain reserved in that provider's namespace.
- A service version is a pair of unsigned 8-bit values: major and minor. A major change may break compatibility; a minor change MUST preserve the declared compatibility contract.
- Descriptor format version is independent of service version, RP13/RP-13E version, and GPU Scene ABI version.
- Unknown mandatory flags, record kinds, or schema field types MUST cause rejection. Unknown optional metadata MAY be ignored.

## 6. Canonical descriptor container: LSI-TAB-1

LSI-TAB-1 is the canonical binary container for a provider's service descriptors. It is intended for local files, cache entries, verified table uploads, and descriptor exchange. It is not required to be embedded in every invocation.

### 6.1 Container header

All multibyte integers are unsigned big-endian. Offsets are absolute byte offsets from the beginning of the container. The header is exactly 48 bytes.

| Offset | Width | Field | Rule |
|---:|---:|---|---|
| 0 | 4 | magic | ASCII `LSI1` |
| 4 | 1 | format_major | 1 |
| 5 | 1 | format_minor | 0 |
| 6 | 2 | header_bytes | 48 |
| 8 | 2 | flags | Unknown mandatory bits reject |
| 10 | 2 | service_count | Number of service records |
| 12 | 2 | method_count | Number of method records |
| 14 | 2 | schema_count | Number of schema records |
| 16 | 2 | field_count | Number of schema-field records |
| 18 | 2 | reserved | MUST be zero |
| 20 | 4 | service_table_offset | Service table start |
| 24 | 4 | method_table_offset | Method table start |
| 28 | 4 | schema_table_offset | Schema table start |
| 32 | 4 | field_table_offset | Field table start |
| 36 | 4 | string_table_offset | UTF-8 string pool start |
| 40 | 4 | total_bytes | Exact container length |
| 44 | 4 | reserved | MUST be zero |

Tables MUST appear in the order service, method, schema, field, string pool. Tables MUST NOT overlap. Every offset and computed end MUST be bounds-checked before reading. Padding, if introduced by a future format revision, MUST be zero.

### 6.2 Fixed record sizes

LSI-TAB-1 records are fixed-size. This makes cursor arithmetic and bounds validation deterministic.

**Service record — 28 bytes**

| Offset | Width | Field |
|---:|---:|---|
| 0 | 2 | service_id |
| 2 | 1 | service_major |
| 3 | 1 | service_minor |
| 4 | 2 | flags |
| 6 | 2 | first_method_index |
| 8 | 2 | method_count |
| 10 | 2 | default_permission_id |
| 12 | 4 | name_offset (absolute) |
| 16 | 2 | name_bytes |
| 18 | 4 | description_offset (absolute; zero means absent) |
| 22 | 2 | description_bytes |
| 24 | 4 | reserved; MUST be zero |

**Method record — 36 bytes**

| Offset | Width | Field |
|---:|---:|---|
| 0 | 2 | service_index |
| 2 | 2 | method_id |
| 4 | 2 | input_schema_id (zero means empty input) |
| 6 | 2 | output_schema_id (zero means empty output) |
| 8 | 2 | permission_id (zero inherits service default) |
| 10 | 2 | flags |
| 12 | 4 | transport_mask |
| 16 | 4 | default_deadline_ms |
| 20 | 4 | max_request_bytes |
| 24 | 4 | max_response_bytes |
| 28 | 4 | name_offset (absolute) |
| 32 | 2 | name_bytes |
| 34 | 2 | reserved; MUST be zero |

**Schema record — 24 bytes**

| Offset | Width | Field |
|---:|---:|---|
| 0 | 2 | schema_id |
| 2 | 1 | schema_version |
| 3 | 1 | schema_kind: 1=input/output record, 2=event |
| 4 | 2 | first_field_index |
| 6 | 2 | field_count |
| 8 | 2 | flags |
| 10 | 4 | name_offset (absolute) |
| 14 | 2 | name_bytes |
| 16 | 4 | max_encoded_bytes |
| 20 | 4 | reserved; MUST be zero |

**Schema-field record — 24 bytes**

| Offset | Width | Field |
|---:|---:|---|
| 0 | 2 | schema_id |
| 2 | 2 | field_id |
| 4 | 1 | type_id |
| 5 | 1 | flags |
| 6 | 2 | fixed_width_bytes (zero for variable-width) |
| 8 | 4 | max_length_bytes |
| 12 | 4 | default_value (type-specific compact value; zero if absent) |
| 16 | 4 | name_offset (absolute) |
| 20 | 2 | name_bytes |
| 22 | 2 | reserved; MUST be zero |

Field IDs are stable within a schema. Fields are serialized in ascending field_id order. A decoder MUST skip unknown optional fields using their declared encoded length; unknown required fields cause an unsupported-schema result. Variable-length values MUST have explicit bounded lengths. No unbounded allocation is permitted from a remote descriptor or request.

### 6.3 Type identifiers

The initial type registry is deliberately small:

| type_id | Type | Encoding |
|---:|---|---|
| 0 | reserved | Reject |
| 1 | u8 | 1 byte |
| 2 | u16 | 2-byte big-endian |
| 3 | u32 | 4-byte big-endian |
| 4 | u64 | 8-byte big-endian |
| 5 | i32 | 4-byte two's-complement big-endian |
| 6 | bool | 1 byte, only 0 or 1 |
| 7 | bytes | u32 length followed by bytes, bounded by max_length_bytes |
| 8 | utf8 | u32 byte length followed by valid UTF-8, bounded by max_length_bytes |
| 9 | fixed16 | 16 opaque bytes |
| 10 | fixed32 | 32 opaque bytes |
| 11 | object_ref | Provider-local resource/object reference as defined by the LWeb object table |
| 12 | enum16 | 2-byte big-endian value interpreted by a local enum table |
| 13 | timestamp_ms | u64 milliseconds since Unix epoch |
| 14 | reserved | Reject |
| 15 | reserved | Reject |

The initial schema type set does not define floating point. Coordinates and measurements SHOULD use explicit integer scales where deterministic comparison or compact wire representation matters. Additional types require a format revision or an explicitly negotiated extension.

### 6.4 String pool

Names and descriptions are UTF-8 bytes stored in the string pool. Offsets and lengths MUST be validated against total_bytes. Strings are metadata for inspection and tooling; compact invocation messages reference numeric IDs and MUST NOT require transmitting names.

### 6.5 Deterministic ordering and digest

Canonical table order:
1. Services sorted by service_id.
2. Methods sorted by (service_index, method_id).
3. Schemas sorted by schema_id.
4. Fields sorted by (schema_id, field_id).
5. Strings emitted in deterministic record-reference order.

Reserved bytes MUST be zero. There are no duplicate IDs within a namespace. A descriptor digest is SHA-256 over the complete canonical container bytes. The digest is an integrity identifier, not proof of publisher identity; authenticity must come from the provider identity/attestation and trust policy.

## 7. Service instance records and discovery

Descriptors describe stable interfaces. Instance records describe where a provider can currently be reached. They MUST be stored separately so endpoint changes do not require changing a service schema digest.

An instance record contains:
- provider_id (existing identity reference);
- service_id and service major/minor;
- descriptor digest;
- endpoint/locator reference;
- supported transport identifiers;
- observed state and last-seen time;
- optional lease/expiry;
- provenance (directly observed, peer-advertised, cached, or federated).

Discovery states MUST distinguish:
- **DISCOVERED:** a descriptor or advertisement is known;
- **REACHABLE:** a permitted probe or successful exchange confirms a path;
- **HEALTHY:** provider reports or passes the configured health check;
- **AVAILABLE:** method is currently offered and not locally disabled;
- **AUTHORIZED:** the caller has a current policy decision for this method.

These states are not synonyms. A directory MUST NOT infer AUTHORIZED from any other state.

Discovery SHOULD use local broadcast/multicast, mDNS/DNS-SD, direct peer exchange, cached records, or transport-specific discovery where available. A central/federated directory MAY accelerate discovery but MUST NOT be required for local operation. Cached records MUST carry provenance and freshness information.

## 8. Invocation model

An LSI invocation is a logical operation, independent of its transport encoding. Its canonical fields are:

| Field | Purpose |
|---|---|
| provider_id | Intended provider identity |
| service_id | Service namespace |
| method_id | Operation |
| service_version | Compatible service version |
| request_id | Correlation identifier |
| input_schema_id/version | Expected request schema |
| payload | Bounded typed input |
| deadline_ms | Relative execution deadline |
| flags | Idempotency/streaming semantics |

Adapters MAY map request_id to a transport-native correlation ID. The logical request MUST be preserved across retries. A retry MUST NOT silently create a second side effect for a non-idempotent method.

Method flags:
- READ_ONLY: no externally visible mutation is expected.
- IDEMPOTENT: repeating the same request_id and input has no additional effect.
- STREAM_SERVER: provider may emit multiple response events.
- STREAM_CLIENT: caller may send multiple input events.
- STREAM_BIDI: both directions may stream.
- LOCAL_ONLY: method must not be routed beyond the configured local scope.
- HUMAN_APPROVAL: a separate explicit approval is required before execution.
- SENSITIVE: policy may impose stronger handling and audit requirements.

Unknown mandatory flags reject the method. A method's effective permission is method permission_id if nonzero, otherwise service default_permission_id. Permission IDs are references, not proof of permission.

### 8.1 Request lifecycle

1. Resolve provider, service, method, schema, and descriptor digest.
2. Check version and transport compatibility.
3. Validate payload bounds and schema before dispatch.
4. Resolve caller identity and request admission from CHIRP/policy.
5. Check deadline, rate limits, local-only scope, and human-approval requirements.
6. Dispatch through an adapter.
7. Validate the provider response against the declared output schema.
8. Record outcome and receipt.
9. Return a typed result or typed error.

A provider MUST reject expired requests. A dispatcher MUST NOT report success before receiving a provider result or a defined durable acceptance response.

### 8.2 Result and error classes

The transport adapter maps native failures to these semantic result classes:

| Code | Meaning |
|---:|---|
| 0 | OK |
| 1 | INVALID_ARGUMENT |
| 2 | NOT_FOUND |
| 3 | UNAVAILABLE |
| 4 | DEADLINE_EXCEEDED |
| 5 | PERMISSION_DENIED |
| 6 | UNAUTHENTICATED |
| 7 | UNSUPPORTED_VERSION |
| 8 | UNSUPPORTED_SCHEMA |
| 9 | RESOURCE_EXHAUSTED |
| 10 | CONFLICT |
| 11 | CANCELLED |
| 12 | INTERNAL |
| 13 | INTEGRITY_FAILED |
| 14 | REPLAY_REJECTED |
| 15 | HUMAN_APPROVAL_REQUIRED |

An adapter MUST preserve the semantic class when mapping to a transport-native status. It MAY attach transport-specific diagnostic details, but diagnostics MUST NOT change the semantic result.

## 9. Streaming and observation

Streaming is an optional method capability, not a requirement for every transport.

- Each stream has a request_id and monotonically increasing per-direction sequence number.
- Each event is validated against the declared event schema.
- Receivers MUST enforce bounded queues and explicit backpressure.
- A slow consumer may receive RESOURCE_EXHAUSTED or a documented drop/coalescing policy for replaceable telemetry.
- Control events and state-changing commands MUST NOT be silently dropped.
- Cancellation MUST be propagated where supported.
- Reconnect behavior MUST declare whether the stream resumes, restarts, or requires a fresh subscription.
- Observation of a resource SHOULD deliver an initial snapshot followed by changes, with a version/revision marker to detect missed updates.

For constrained links, adapters SHOULD prefer coalesced state snapshots, bounded batches, and explicit expiry over unlimited retransmission. LoRa is not required to support arbitrary full-duplex streaming.

## 10. Transport adapter contract

Every adapter implements the same conceptual operations:

- register capabilities and transport ID;
- advertise or discover provider/service instances;
- resolve a descriptor by provider_id and digest;
- encode an LSI invocation into its native representation;
- decode native responses/events into LSI results;
- propagate cancellation/deadline where supported;
- report transport health and diagnostic metadata;
- expose adapter conformance capabilities.

Adapters MUST:
- keep protocol parsing and version validation within their own protocol boundary;
- never reinterpret one protocol's bytes as another protocol's frame;
- validate lengths and bounds before allocation;
- preserve request correlation and semantic result classes;
- fail closed when a required security or authorization capability is unavailable;
- avoid adding a new RP13/RP-13E opcode without a separate protocol change proposal.

### 10.1 Initial adapter profiles

| Adapter | Role | Notes |
|---|---|---|
| RP13 v1 | Compact native transport profile | Existing opcode allocation only; fit or map semantics using existing defined operations, otherwise report unsupported |
| RP-13E | Authenticated native transport profile | Existing envelope/admission gates remain authoritative |
| Connect RPC | Browser-friendly HTTP RPC | External compatibility adapter; protobuf schema mapping only at boundary |
| gRPC | Native software RPC and streaming | Reflection may populate an external descriptor view; never overrides LSI identity/policy |
| MCP | AI-facing tools/resources/prompts | Map tools to methods and resources to object references; prompts are optional templates, not executable authority |
| CoAP | Constrained resource discovery/observation | Map resources and Observe semantics; no assumption of reliable continuous streaming |
| WebSocket | Local event/request bridge | Binary messages preferred; origin, endpoint, and policy checks remain required |
| Web Serial / WebUSB | Local hardware bridge | Browser permission and device access are separate from CHIRP service authorization |

An adapter may be absent. Its absence MUST NOT prevent native LWeb operation.

## 11. Security and governance boundaries

- Discovery and reflection are descriptive, not grants of authority.
- The provider authenticates the caller using its configured identity mechanism.
- CHIRP/policy decides whether the caller may invoke the method.
- A descriptor's permission_id is a policy lookup key, not a token.
- Human-approval methods require an explicit approval event bound to the exact request digest and expiry; approval MUST NOT be reused for a changed request.
- Replay protection, identity revocation, cryptographic verification, and secure key storage remain owned by RP-13E/CHIRP or the selected security profile.
- A public or federated directory MUST NOT expose secrets, credentials, private endpoints, or sensitive method inputs.
- GPU results, UI labels, and cached discovery state are never authorization evidence.
- Local unauthenticated transports MUST remain confined to their declared trust boundary and MUST NOT be exposed publicly by default.

## 12. Execution receipts and audit events

A receipt SHOULD contain:
- receipt format version;
- request_id;
- caller provider/identity reference;
- target provider_id;
- service_id, method_id, and service version;
- descriptor digest;
- input digest (or a privacy-safe reference);
- policy decision reference and decision time;
- start/end times or monotonic duration;
- semantic result code;
- output/object digest where applicable;
- adapter/transport identifier;
- verification state;
- previous receipt/event reference where a local chain is maintained.

Receipts are records of what a provider claims occurred; they are not automatically proof that the result is correct. Verification is a separate step. Sensitive payloads SHOULD be represented by digests or protected object references rather than copied into audit logs.

The minimum event sequence is DISCOVER, REQUEST, ADMISSION, EXECUTE, RESULT, VERIFY, RECEIPT. Implementations MAY omit events that do not occur, but MUST NOT fabricate successful events. A rejected request still produces an auditable rejection record when audit policy requires it.

## 13. External protocol mapping

External schemas and descriptors are boundary artifacts. The LSI descriptor remains canonical for LWeb.

- **gRPC Reflection:** import service/method/schema descriptions into a non-authoritative external view. Bind the imported endpoint to an observed provider identity and policy record before invocation.
- **Connect RPC:** map LSI request/response semantics to Connect methods; keep protobuf encoding confined to the adapter.
- **MCP:** map tools to methods, resources to object/resource references, and optional prompts to templates. Tool discovery does not imply permission to call a tool.
- **CoAP:** map resource identifiers and observation to LWeb resource references; preserve CoAP response semantics through the LSI result classes.
- **OpenTelemetry:** export traces/metrics from LSI lifecycle events where useful. Telemetry is not the canonical audit receipt and is not an authority source.
- **Backstage-like catalogs:** import/export entity relationships as optional human-facing catalog views. The LWeb directory remains the local runtime source of truth.

## 14. Compatibility and evolution

- Descriptor format, service version, schema version, transport profile, RP13/RP-13E protocol version, and GPU scene ABI are independently versioned.
- A provider MUST advertise the exact descriptor digest used for an invocation.
- A client MUST reject a descriptor whose major format version it does not support.
- Minor descriptor evolution may add optional fields/metadata only where the format rules allow it.
- Required fields cannot be added to an existing schema version without a version change.
- Field IDs and method IDs are never reused for different meanings.
- Deprecated records remain decodable for the declared support window.
- Adapters MUST NOT silently downgrade authentication, authorization, integrity, or replay guarantees.

## 15. Conformance profiles

**LSI-Core (required):**
- parse and validate LSI-TAB-1;
- deterministic ordering and SHA-256 digest;
- service/method/schema lookup;
- bounded input/output validation;
- local discovery/cache provenance;
- semantic result classes;
- explicit authorization boundary;
- no new RP13/RP-13E opcodes.

**LSI-Invoke (recommended):**
- request correlation;
- deadlines and cancellation;
- idempotency handling;
- execution receipts.

**LSI-Observe (optional):**
- event schemas;
- sequence numbers;
- bounded queues/backpressure;
- snapshot-plus-observe resource updates.

**LSI-Bridge (optional per adapter):**
- one or more external/native adapter profiles;
- round-trip mapping tests;
- explicit statement of unsupported semantics.

## 16. Conformance test vectors

A conforming implementation SHOULD include at least these tests:

1. **Header bounds:** reject truncated 48-byte header, wrong magic, unsupported major, nonzero reserved bytes, and total_bytes mismatch.
2. **Offset bounds:** reject overlapping, out-of-order, overflowed, or out-of-range tables and string references.
3. **Ordering:** reject duplicate or unsorted service, method, schema, or field identifiers in canonical mode.
4. **Unknown flags:** reject unknown mandatory flags; ignore only explicitly optional flags.
5. **Schema bounds:** reject oversized variable fields, invalid UTF-8, invalid bool values, unknown required field types, and excessive aggregate payload.
6. **Descriptor digest:** identical canonical bytes produce identical SHA-256 digest; any changed byte changes the digest.
7. **Discovery state:** DISCOVERED does not imply REACHABLE, HEALTHY, AVAILABLE, or AUTHORIZED.
8. **Permission gate:** a known method with no permission decision is denied.
9. **Deadline:** expired requests do not execute.
10. **Idempotency:** duplicate request_id plus identical payload does not repeat an idempotent side effect.
11. **Replay:** replay rejection remains distinct from ordinary unavailability.
12. **Transport equivalence:** native, gRPC, Connect, and MCP adapters return the same semantic result and object digest for a shared fixture where the adapter supports the method.
13. **Streaming bounds:** slow consumers cannot cause unbounded queue growth; cancellation and sequence gaps are reported.
14. **Receipt binding:** receipt references the exact provider, method, descriptor digest, request_id, outcome, and output digest.
15. **GPU boundary:** malformed or unverified records never reach a shader as trusted scene data; GPU output never changes policy state.

The test suite MUST run without requiring a physical radio or user hardware testing. Hardware-in-the-loop testing is a later integration stage.

## 17. Initial implementation plan

1. Add a pure CPU LSI-TAB-1 parser/validator and deterministic descriptor encoder.
2. Add a local in-memory/file-backed Service Directory with provenance and independent discovery states.
3. Add an LSI method registry and dispatcher interface without assigning new radio opcodes.
4. Add the Service Explorer read-only descriptor/method view.
5. Add a mock provider and deterministic conformance fixtures.
6. Add one external adapter (Connect or gRPC) and prove semantic equivalence.
7. Add MCP and CoAP adapters after the native contract is stable.
8. Add receipt storage and audit export.
9. Integrate Canoe and Sigma as clients, keeping their own product responsibilities separate.

## 18. Open decisions intentionally not frozen by this draft

The following require implementation evidence before a final wire profile is declared:
- exact RP13/RP-13E mapping for each LSI lifecycle operation, using only existing assigned operations unless a separate change is approved;
- descriptor compression policy and maximum descriptor size per transport;
- provider_id byte representation, which must reuse the identity layer's canonical representation;
- receipt signature/chain format, owned by the applicable security/governance profile;
- service discovery lease defaults and conflict resolution for multiple advertisements;
- whether schema type extensions use a registry table or a new descriptor major version.

These are deliberately left open rather than inventing incompatible protocol details.

## 19. Relationship to existing LWeb contracts

- `docs/WEBGPU-ARCHITECTURE.md` remains authoritative for the GPU trust boundary and protocol adapter separation.
- `docs/WEBGPU-OBJECT-MAP.md` remains the integration checklist for the shared rendering/resource runtime.
- `webgpu/SCENE-ABI-V1.md` remains a presentation ABI, not a service wire format.
- RP13, RP-13E, VCF, CHIRP, and R-LINK retain their own protocol, identity, and policy authority.

LSI-1 is the service contract that lets those independent systems participate in one discoverable LWeb environment without collapsing their wire formats or trust boundaries.
