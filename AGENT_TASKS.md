# Initial work orders for the three agents

These work orders are deliberately sequenced. Do not have all agents independently redesign the same protocol at once.

## Agent 1 — Compatibility archaeology

Read `COMPATIBILITY.md` and all `references/rp13/` baseline files. Produce a source-backed audit of every opcode and state transition, including empty/zero/sentinel fields, callback-like behavior, dispatch, lease renewal/expiry, action argument profiles and 64x expansion. Compare Python with JavaScript/C where code is present. Identify mismatches; do not repair them silently. Update `COMPATIBILITY.md` with exact file/function/vector evidence and open issues for unresolved conflicts.

Deliverable: complete compatibility matrix and a list of protected golden vectors.

## Agent 2 — LWeb specification and implementation

Read `ARCHITECTURE.md`, the imported LWeb resource-resolution and table proposals, and all governance docs. Draft LWeb Resource Interface v0.1 and adapter contract without changing RP-13 or RP-13E. Define typed operations, resource identity, manifests, provenance/freshness, resolution outcomes and adapter error semantics. Then propose deterministic schemas and vectors before implementing a resolver.

Deliverable: reviewable specification PR first; implementation PR only after the specification review.

## Agent 3 — Independent adversarial verification

Independently inspect the source snapshots and Agent 1/2 deliverables. Try edge cases around zero/empty fields, unknown opcodes, ambiguous host/page IDs, leases, table hashes, dictionary termination, 64x expansion atomicity, 0x22 opaque versus Anycast profiles, stale generations and cross-runtime parity. Check whether CoAP, MQTT, DNS-SD, RDF, URI, CID/IPNS already cover a proposed feature.

Deliverable: evidence-based findings with severity, reproduction, affected vectors and contract impact. Do not approve work you authored.

## Handoff protocol

- Use GitHub issues for questions and pull requests for changes.
- Agent 1 posts compatibility findings before Agent 2 changes behavior-sensitive code.
- Agent 3 reviews both specification and implementation PRs.
- Owner approval is required for normative changes and merges to protected main.
- If tests cannot run, mark them NOT RUN. Never infer success from compilation or copied fixtures.
