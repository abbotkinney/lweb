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

## Phase B — LAN
- Specify peer-advertisement contract.
- Implement bounded LAN discovery, disabled by default.
- Enforce deadlines, peer fan-out, concurrency, request limits, and rate limits.
- Verify manifest policy and CID before returning peer content.

## Phase C — gateway
- Add explicit gateway registry and caller policy.
- Enforce destination allowlists and SSRF protections.
- Normalize upstream content into installed LWeb schemas.
- Preserve provenance and retrieval timestamps.

## Phase D — constrained transport
- Read current authoritative RP-13/RP-13E specifications before defining an adapter.
- Create a separately versioned compact resource-announcement profile.
- Define exact encoding, size, fragmentation/no-fragmentation behavior, airtime budget, authentication, and golden vectors.
- Do not alter RP-13 v1 or imply bulk object transfer over LoRa.

## Phase E/F — storage and runtimes
- Specify binary indexes only after logical schema stabilizes.
- Add C/embedded and JavaScript implementations against shared conformance vectors.
- Integrate Venice Mesh as the first application.
