## Summary
<!-- What is changing and why? -->

## Change classification
- [ ] Documentation only; no behavior or compatibility impact
- [ ] Governance / process / agent-policy change
- [ ] LWeb-only implementation; no RP-13/RP-13E behavior change
- [ ] Compatibility-affecting change (complete below)
- [ ] Vendored reference snapshot / dependency update (identify upstream source commit)

## Implementation ownership
- Task ID:
- Implementer:
- Implementer provider/tool:
- Base branch and exact base commit:
- Head commit:
- Allowed files / scope:
- Prohibited changes:

## Independent review (required for EVERY PR, including governance-only PRs)
- Independent reviewer (must differ from implementer):
- Reviewer provider/tool (self-reported):
- Exact reviewed head SHA:
- Review date:
- Review prompt or prompt-file path / digest:
- Review artifact URL or repository path:
- Reviewer confirms they did not implement this change: YES / NO
- Reviewer tests run and results:
- Tests not run:
- Findings and disposition:
- Review status: PROPOSED / IMPLEMENTED / REVIEW PENDING / CHANGES REQUESTED / VERIFIED / OWNER ACCEPTED
- Provider/session identity limitation disclosed: YES / NO

A review report is evidence, not proof of model identity. A review of an earlier SHA does not cover later commits. If the head changes, review the new head.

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
- [ ] Independent reviewer is not the implementer
- [ ] Exact reviewed SHA matches the PR head being considered
- [ ] No unresolved BLOCKER remains
- [ ] Required compatibility review obtained when applicable
- [ ] Owner approval obtained where required

## Risks / follow-up
- Enforcement gaps / settings not yet configured:
