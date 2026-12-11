# Instructions for all AI agents and automated contributors

## Mission

Build LWeb as the foundational, transport-independent resource interface while preserving the independent contracts of RP-13 v1 and RP-13E. Favor simple, inspectable, bounded behavior and reuse established standards rather than reinventing them.

## Mandatory reading

Before changing code or specifications, read:
- `GOVERNANCE.md`
- `ARCHITECTURE.md`
- `COMPATIBILITY.md`
- `REGISTRY.md`
- `CONFORMANCE.md`
- relevant files under `references/rp13/` and `references/rp13e/`

## Non-negotiable rules

1. **Do not silently alter an established contract.** No opcode reassignment, field reinterpretation, frame-size change, sentinel normalization, callback removal, or state-transition change without a documented proposal and explicit review.
2. **Python reference baseline.** For RP-13 v1, the Python reference implementation, shared vectors, and documented state transitions are the behavioral baseline. Other runtimes conform to that baseline; they do not redefine it.
3. **Vectors are executable evidence.** Identify affected vectors before proposing a behavior change. Add regression vectors for new behavior. Never delete or weaken a vector merely to make a test pass.
4. **Do not assume unusual means wrong.** Zero/blank/empty fields, sentinel values, omitted values, implicit defaults, dispatch fallthrough, callbacks, and receiver reactions may be intentional protocol mechanisms. Trace them end-to-end first.
5. **Keep layers separate.** LWeb owns resources and resolution. RP-13 owns its compact v1 wire contract. RP-13E owns its separately specified security/admission profile. Adapters own transport translation.
6. **No wire-field overloading.** In particular, `0x11 TABLE_PTR` remains the geographic anchor pointer. `0x22 WEB_ACTION` retains its locally selected argument profile and opaque-argument behavior. Do not treat its argument bytes as a universal LWeb resource request.
7. **RP-13 v1 is plaintext and unauthenticated.** Do not describe it as encrypted, authenticated, integrity-protected, or replay-protected. Do not force RP-13E on every LWeb operation.
8. **RP-13E is not automatically encryption for every resource.** Follow the actual RP-13E profile and distinguish authentication, authorization, replay protection, integrity, and confidentiality.
9. **No arbitrary executable payloads.** Compact dictionaries and expansion tables select bounded, locally provisioned behavior; they are not arbitrary bytecode.
10. **Do not invent registry assignments.** Use project-reserved identifiers only when recorded in `REGISTRY.md`. External IANA assignments require actual registration.
11. **Bound every resource.** Specify maximum lengths, counts, retries, timeouts, memory, cache use, and expansion writes. Reject invalid input; do not silently truncate.
12. **Atomic state changes.** Validate all staged updates before committing. Failure must not leave partial mutation unless the existing contract explicitly specifies otherwise.
13. **Do not claim tests passed unless they were run.** Distinguish specified, implemented, tested, hardware-verified, and interoperable.
14. **Do not deploy or change secrets, repository administration, protected branch rules, or production services without the owner's explicit approval.**

## Required change proposal

Every protocol/behavior change proposal must include:
- current behavior, with exact source path and function/line;
- triggering input and receiver context;
- resulting state transition;
- why current behavior is wrong or insufficient;
- all affected vectors/tests and expected changes;
- proposed new behavior;
- backward-compatibility and mixed-version impact;
- memory, bandwidth, airtime, CPU and storage implications;
- alternatives considered, including existing standards;
- migration and rollback plan.

A proposal is not accepted merely because an implementation compiles or one test passes.

## Work practice

- Work on a dedicated feature branch.
- Make small, reviewable commits.
- Keep source provenance for imported reference snapshots.
- Open pull requests; do not merge to protected main.
- Ask the other agents to review through GitHub issues/PRs and record disagreements.
- If evidence is incomplete, label the question unresolved instead of guessing.
