# LWeb

LWeb is a transport-independent, local-first resource interface. It gives applications a consistent way to identify, discover, resolve, describe, read, update, observe, and relate resources across local memory, USB/serial, Wi-Fi/Ethernet, LoRa, LoRaWAN gateways, and Internet-connected adapters.

LWeb is the resource layer. RP-13 and RP-13E are separate protocol layers that LWeb may use through explicitly defined mappings.

## Layer boundaries
- **LWeb:** logical resource identity, canonical names, RID/CID, discovery, resolution, manifests, relationships, cache/freshness, provenance, and adapter contracts.
- **RP-13 v1:** simple, plaintext, fixed 13-byte frame protocol. Existing opcode meanings and receiver behavior are compatibility-protected.
- **RP-13E:** separately specified security/admission profile. Apply its authentication, replay, policy, and encryption behavior only where the selected profile specifies it.
- **Adapters:** translate between LWeb operations and existing transports/standards without making transport addresses into resource identities.

## Behavioral authority
The RP-13 Python reference implementation, its shared vectors, and documented receiver state transitions form the behavioral baseline for RP-13 v1. An AI or contributor proposing a behavior change MUST identify exact current behavior/source, every affected vector/test, why current behavior is wrong or insufficient, intended new behavior, and compatibility impact. Add positive and negative vectors and obtain explicit review.

Every compatibility-affecting change also requires a CHANGELOG.md entry recording the frozen-baseline hash of the previous change and the new baseline hash. See compatibility/BASELINE.json and CHANGELOG.md.

## Start here
- AGENTS.md — instructions for automated agents.
- AGENT_SETUP.md — assigning the three roles across Copilot, ChatGPT, Claude, Gemini, and other AI apps.
- .github/agents/ — reusable Copilot custom-agent profiles.
- GOVERNANCE.md — roles, process, and approval gates.
- ARCHITECTURE.md — LWeb/RP-13/RP-13E boundaries.
- COMPATIBILITY.md — behavioral baseline and change control.
- compatibility/BASELINE.json — frozen baseline identity and provenance.
- CHANGELOG.md — chronological compatibility history.
- CONFORMANCE.md — tests, vectors, and evidence requirements.
- references/ — vendored RP-13/RP-13E source, implementation, tests, and vectors.

## Status
This branch establishes governance and imports reference material. It does not claim that the LWeb resolver, binary table bundle, or transport adapters are implemented. RP-13 and RP-13E remain independently versioned repositories. Imported files are snapshots pinned to source commits recorded in references/README.md.

## Design principle
Store shared meaning once, reference it compactly, resolve it locally, move only what changed, and make every authority decision inspectable.
