# Architecture decision log

This file records accepted decisions. Proposals remain proposals until explicitly marked ACCEPTED by the project owner.

## D-0001 — LWeb is the foundational resource layer
**Status:** ACCEPTED as project direction  
**Decision:** LWeb owns resource identity, discovery, resolution, manifests, relationships, caching/freshness and adapter contracts. RP-13 and RP-13E remain distinct protocol layers.

## D-0002 — RP-13 v1 wire contract is compatibility-protected
**Status:** ACCEPTED as project direction  
**Decision:** Preserve the fixed 13-byte frame and existing opcode semantics. Do not repurpose `0x11 TABLE_PTR` or silently reinterpret existing fields.

## D-0003 — Python reference and vectors are the RP-13 v1 behavioral baseline
**Status:** ACCEPTED as project direction  
**Decision:** The Python reference implementation, vectors and documented receiver state transitions govern behavior. Any change requires a reasoned proposal, affected-vector analysis, intentional new behavior, regression evidence and explicit review.

## D-0004 — RP-13E remains separate and profile-selected
**Status:** ACCEPTED as project direction  
**Decision:** RP-13E is not a universal LWeb requirement. Apply its admission/security semantics only where the selected profile and deployment require them.

## D-0005 — Ordinary LWeb/RP-13 traffic remains inspectable plaintext by default
**Status:** ACCEPTED as project direction  
**Decision:** Do not add mandatory encryption to ordinary traffic. Clearly distinguish confidentiality, integrity, authentication, authorization and replay protection. A deployment may explicitly select a protected RP-13E profile.

## Pending questions
- Final RID canonicalization and hash profile.
- Final CID algorithm/codec representation and interoperability mapping.
- Normative LWeb table bundle binary format.
- Mandatory versus optional minimal-node tables.
- Namespace/table authority and conflict resolution.
- First adapter and first conformance target.
