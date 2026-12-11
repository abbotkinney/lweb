# Compatibility contract and behavioral baseline

## Authority order

For RP-13 v1 behavior, use this order:
1. `references/rp13/RFC0001-DRAFT.md` — normative wire and receiver contract (experimental draft status must remain visible).
2. `references/rp13/vectors.json` and test vectors — operational examples of byte-level behavior.
3. `references/rp13/PYTHON_REFERENCE_AUTHORITY.md` — explicit authority statement.
4. `references/rp13/rp13_codec.py` and `references/rp13/rp13_state_engine.py` — executable Python reference behavior.
5. Python tests — executable regression expectations.
6. JavaScript/C/firmware implementations — must conform; they do not redefine the baseline.

If a source, test and RFC disagree, report the disagreement. Do not choose whichever is easiest. The owner must resolve the conflict and record the decision.

For RP-13E, its own RFC/profile documents and vectors are authoritative for the separate v2/security profile. Do not merge RP-13E semantics into RP-13 v1.

## Protected RP-13 behaviors

The following are known behaviors to preserve and further verify against the vendored source and vectors:

- Every RP-13 v1 frame is exactly 13 octets; byte 0 encodes version and opcode; multibyte integers are big-endian.
- `0x01 HELLO_BEACON` establishes/refreshes peer lease and advertises table hash/capabilities.
- `0x10 KEYFRAME_GPS` updates location/state and refreshes peer state; the existing implementation retains previously learned table hash where applicable.
- `0x11 TABLE_PTR` resolves geographic anchor references only with an active peer context and matching anchor-table hash. It is never a generic LWeb resource pointer.
- `0x12 FAX_DELTA` applies XOR deltas to an established framebuffer baseline; it is not independently meaningful without that baseline.
- `0x20 WEB_OPEN` establishes a page only when its local template prerequisite exists.
- `0x21 WEB_PATCH` is a legacy page-slot fragment/value path with host attribution constraints; it does not renew the page lease in the documented Python receiver behavior.
- `0x22 WEB_ACTION` requires a unique active page and locally registered action. The RP-13 base argument is eight opaque bytes; interpretation is selected by local action schema/profile. It does not itself provide a universal request ID.
- `0x23 WEB_PATCH_EX` explicitly targets (node_id, page_id, slot_id), requires an established page/template/slot, and renews the page lease under the documented receiver behavior.
- The 64x atom-bundle path validates dictionary tokens and every expansion target/value before committing the bounded set of writes atomically. It must not partially mutate page slots on failure.
- Zero-atom tuple termination and rejection of nonzero atoms after the terminator are deliberate semantics where specified; do not treat them as generic missing-data errors.
- The opcode dispatch table is bounded. Unassigned opcode behavior is explicit and must be tested; do not replace it with an open-ended dynamic dispatch mechanism without a proposal.

These are an initial preservation inventory, not a substitute for a complete source/vector audit by Agent 1.

## 0x22 argument-field rule

The base RP-13 frame has eight argument bytes (frame bytes 5..12). Their interpretation is locally declared. RP-13E's `anycast-action-v1` profile uses two bytes for a service destination and six bytes for bounded service arguments. The `opaque-arg-v1` profile preserves all eight bytes. Receiver profile selection is based on the local action schema keyed by (template_id, button_id), not payload sniffing.

Do not assume the six-byte subfield is the only valid interpretation, a universal limitation, or a reason to discard the remaining bytes. Do not change the RP-13 base opaque-argument behavior.

## Required change evidence

Before changing a behavior, the proposer must:
1. cite exact source path/function and line range;
2. provide a byte-level triggering frame and receiver context;
3. describe current and resulting state;
4. list all affected vectors and tests by name;
5. explain why the current behavior is incorrect or insufficient;
6. define new behavior and mixed-version behavior;
7. add vectors for accepted and rejected cases;
8. show Python reference tests and cross-runtime parity;
9. document resource costs and rollback.

A test that is merely updated to match a new implementation is not proof. A change must be intentional, independently reviewed and explicitly accepted.

## Status labels

Use only these labels accurately: PROPOSED, SPECIFIED, IMPLEMENTED, TESTED (name exact command and result), HARDWARE-VERIFIED (identify hardware/firmware/config), INTEROPERABILITY-VERIFIED (identify implementations and vectors).
