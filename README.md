# LWeb

LWeb is a transport-independent, local-first resource interface. It gives applications a consistent way to identify, discover, resolve, describe, read, update, observe, and relate resources across local memory, USB/serial, Wi-Fi/Ethernet, LoRa, LoRaWAN gateways, and Internet-connected adapters.

LWeb is the resource layer. RP-13 and RP-13E are separate protocol layers that LWeb may use through explicitly defined mappings.

## Layer boundaries

- **LWeb:** logical resource identity, canonical names, RID/CID, discovery, resolution, manifests, relationships, cache/freshness, provenance, and adapter contracts.
- **RP-13 v1:** simple, plaintext, fixed 13-byte frame protocol. Existing opcode meanings and receiver behavior are compatibility-protected.
- **RP-13E:** separately specified security/admission profile, including authentication, replay controls, peer capability policy, and bounded execution. Encryption is used where the RP-13E profile specifies it; it is not a requirement for ordinary RP-13/LWeb traffic.
- **Adapters:** translate between LWeb operations and existing transports/standards without making transport addresses into resource identities.

## Behavioral authority

The RP-13 Python reference implementation, its shared vectors, and documented receiver state transitions form the behavioral baseline for RP-13 v1. An AI or contributor proposing a behavior change MUST:
1. identify the exact existing behavior and source location;
2. identify every affected golden vector and test;
3. explain why the current behavior is wrong or insufficient;
4. describe the intended new behavior and compatibility impact;
5. add/update vectors and tests;
6. obtain explicit review before changing the normative contract.

Unusual zero/blank/sentinel values, implicit defaults, dispatch behavior, callbacks, lease effects, and compact expansion mechanisms are not presumed bugs. Understand and document them first.

## Start here

- [AGENTS.md](AGENTS.md) — instructions for all automated agents.
- [GOVERNANCE.md](GOVERNANCE.md) — three-agent roles and approval gates.
- [ARCHITECTURE.md](ARCHITECTURE.md) — LWeb/RP-13/RP-13E boundaries.
- [COMPATIBILITY.md](COMPATIBILITY.md) — behavioral baseline and change control.
- [REGISTRY.md](REGISTRY.md) — project identifiers and registry policy.
- [IANA-CONSIDERATIONS.md](IANA-CONSIDERATIONS.md) — external standards registration plan.
- [CONFORMANCE.md](CONFORMANCE.md) — tests, vectors and evidence requirements.
- [DECISIONS.md](DECISIONS.md) — architectural decision log.
- [references/](references/) — vendored snapshots of relevant RP-13 and RP-13E source specifications, implementation, tests and vectors.

## Status

This branch establishes governance and imports reference material. It does not claim that the LWeb resolver, binary table bundle, or transport adapters are implemented. RP-13 and RP-13E remain independently versioned repositories. Imported reference files are snapshots; their source repository and commit provenance are recorded in `references/README.md`.

## Design principle

Store shared meaning once, reference it compactly, resolve it locally, move only what changed, and make every authority decision inspectable.
