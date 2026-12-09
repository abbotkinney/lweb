# LWeb implementation roadmap

## Foundation branch
- [x] Establish independent repository and project boundaries.
- [x] Import Resource Resolution v0.1 with source provenance.
- [x] Define LWeb/RP-13/RP-13E separation.
- [x] Implement local canonical-name and RID/CID helpers.
- [x] Implement local manifest/object lookup and CID verification.
- [x] Add automated tests.
- [ ] Run CI and verify tests on GitHub Actions.

## Phase A completion
- Add golden vectors for canonical names, RID, and CID.
- Define deterministic manifest serialization and validation before signatures.
- Add publisher trust-store interface and namespace policy.
- Add file-backed content store with atomic writes and quotas.
- Add dependency graph validation and cycle/depth/fan-out limits.

## Phase B — transport contract and simulation
- Define adapter lifecycle, buffer ownership, packet envelope, addressing, capabilities, errors, and delivery semantics.
- Implement deterministic in-memory transport and UDP adapter.
- Prove RP-13 frame bytes pass unchanged through UDP against canonical golden vectors.
- Test multi-node simulation, duplicates, timeouts, and route failover without radio hardware.

## Phase C — discovery and Wi-Fi resource handoff
- Specify bounded NODE_ANNOUNCE, SERVICE_QUERY, RESOURCE_QUERY, and RESOURCE_ADVERTISE application operations; do not allocate RP-13 opcodes.
- Implement peer/service/resource directories with expiry, quotas, and poisoning defenses.
- Implement Wi-Fi resource transfer and CID-verified cache handoff.
- Demonstrate discovery over a constrained path and bulk retrieval over Wi-Fi while preserving the same RID/CID.

## Phase D — RP-13E integration
- Integrate the authoritative RP-13E implementation and documented security profile; do not reimplement cryptography or FSM semantics in LWeb.
- Test authenticated forwarding across different simulated transports and replay rejection.
- Specify per-operation authentication and authorization requirements.

## Phase E — direct LoRa and LoRaWAN
- Specify direct-LoRa link/MAC, addressing, routing, scheduling, airtime, and regulatory constraints before hardware implementation.
- Implement the SX126x adapter and batch hardware validation after software simulation passes.
- Implement LoRaWAN as a separate managed-network adapter with region/data-rate payload limits, device-class/downlink constraints, and interoperability tests.
- Never assume mesh semantics for LoRaWAN or bulk-resource transfer over constrained radio.

## Phase F — gateways and browser
- Add explicit gateway registry and caller policy.
- Enforce destination allowlists and SSRF protections.
- Normalize upstream content into installed LWeb schemas and preserve provenance.
- Implement local-first name resolution and browser integration; keep Internet access optional.

## Phase G — storage and runtimes
- Specify binary indexes only after logical schema stabilizes.
- Add C/embedded and JavaScript implementations against shared conformance vectors.
- Integrate Venice Mesh as the first application.
