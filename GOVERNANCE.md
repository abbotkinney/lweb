# Three-agent governance

## Authority
The repository owner is final authority for scope, normative changes, protected-branch merges, releases, security policy, and deployments. Agent roles are review/work assignments, not independent merge authority. AI work is additionally governed by AI_LABOR_POLICY.md and AGENT_REGISTRY.md.

## Agent roles
### Agent 1 — Compatibility Authority
Audits RP-13/RP-13E source, vectors, tests, and state transitions. Maintains the compatibility matrix and identifies affected vectors. Does not redefine protocol behavior.

### Agent 2 — LWeb Architect
Owns LWeb resource identity, resolver, tables, manifests, cache, provenance, and adapters. Builds LWeb without changing RP-13/RP-13E contracts.

### Agent 3 — Independent Adversarial Verifier
Independently challenges specifications and implementations, tests edge cases and cross-runtime parity, and reports severity with reproduction evidence. Must not approve work it authored.

These protocol roles are distinct from provider assignments. ChatGPT, Grok, Gemini, Manus, and future tools may fill roles as recorded in AGENT_REGISTRY.md. A provider's role may change per task, but implementer and reviewer must remain independent.

## Required sequence
1. Agent 1 establishes current behavior and compatibility evidence.
2. Agent 2 proposes/builds the LWeb feature on a branch.
3. Agent 3 independently tests and reviews.
4. Agent 1 confirms no unapproved baseline behavior changed.
5. Agent 2 addresses findings and updates evidence.
6. Owner decides merge/release.

## Mandatory independent review
Every implementation change MUST be reviewed by an agent other than the implementer. The reviewer inspects the exact PR diff and head commit, plus relevant baseline source and vectors. Self-review is prohibited. If no independent reviewer is available, mark REVIEW PENDING and do not claim verification. Prefer a different provider. High-risk compatibility/security changes should receive two independent reviews where practical. See AI_LABOR_POLICY.md for the full workflow and fallback chain.

## Compatibility history is mandatory
Every compatibility-affecting change MUST:
- run the frozen RP-13 Python baseline before modification and record results;
- identify current behavior, source function, triggering frame/context, and state transition;
- list every affected vector/test by name;
- explain why current behavior is wrong or insufficient;
- define intended behavior, mixed-version impact, costs, migration, and rollback;
- add positive and negative vectors verified against the Python reference;
- add a CHANGELOG.md entry containing the previous frozen-baseline hash and the new frozen-baseline hash;
- receive Agent 1 review, independent Agent 3 review, and explicit owner approval.

The previous hash must match the immediately preceding accepted CHANGELOG entry. A PR missing the entry is incomplete. Do not edit historical entries to conceal a transition. If the baseline fails, record BASELINE FAILURE; do not change vectors to manufacture a pass.

## Autonomous permissions
If the platform supports it, agents may read, create branches, edit their own branch, run tests, commit, open PRs, and comment. Owner approval is required for merges, normative protocol changes, registry changes, repository settings/branch protection, secrets/permissions, releases/deployments, and hardware transmissions with material battery/airtime/safety/regulatory impact.

## Conflict resolution
Record exact question, competing interpretations, source evidence, distinguishing vectors, costs, and recommended experiment. Do not resolve disagreements by majority vote alone. Python reference/vectors/state transitions govern RP-13 v1; owner decides unresolved architecture questions.

## Enforcement boundary
AGENTS.md, this file, AI_LABOR_POLICY.md, and .agent.md files are instructions. They are not GitHub security controls. Configure branch protection, required status checks, and human approval separately. Agent labels or role names do not create independent GitHub identities.
