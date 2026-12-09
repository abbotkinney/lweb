## Summary
<!-- What is changing and why? -->

## Change classification
- [ ] Documentation only; no behavior or compatibility impact
- [ ] LWeb-only implementation; no RP-13/RP-13E behavior change
- [ ] Compatibility-affecting change (complete below)

## Compatibility evidence (required for every compatibility-affecting change)
- Previous frozen baseline hash:
- New frozen baseline hash:
- Exact source path and function:
- Current behavior and triggering frame/context:
- Resulting state transition:
- Why current behavior is wrong or insufficient:
- Proposed behavior:
- Affected vectors/tests by name:
- Positive vector(s):
- Negative vector(s):
- Reference implementation command and result:
- Cross-runtime parity evidence:
- Mixed-version impact:
- Resource costs (RAM/flash/CPU/bandwidth/airtime/storage):
- Migration and rollback:
- Agent 1 compatibility report:
- Agent 3 independent review:
- Explicit owner decision/reference:

CHANGELOG requirement: Every compatibility-affecting change needs a CHANGELOG.md entry recording previous and new frozen-baseline hashes. A PR without it is incomplete.

## Verification
- Commands run:
- Pass/fail/skip counts:
- Runtime/tool versions:
- Tests not run and why:
- Hardware/interoperability verification:

## Review and authority
- [ ] No vendored snapshot silently modified
- [ ] No golden vector weakened/removed to make tests pass
- [ ] Agent 3 did not review its own implementation
- [ ] No unresolved BLOCKER remains
- [ ] Owner approval obtained where required

## Risks / follow-up
