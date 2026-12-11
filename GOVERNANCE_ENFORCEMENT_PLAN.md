# LWeb governance enforcement plan

Status: IMPLEMENTATION IN PROGRESS. This plan distinguishes controls implemented in repository files from settings that only a repository administrator can enable. It does not authorize merging PR #1.

## Objectives

1. Separate implementation, independent review, compatibility authority, and owner merge authority.
2. Make GitHub record which account submitted a review and which commit that review covered.
3. Require a current-head approval from a non-author human GitHub account for merge readiness.
4. Keep AI-provider identity claims explicitly self-reported unless a provider offers verifiable identity evidence.
5. Preserve RP-13 v1 and RP-13E as separate compatibility contracts.

## Role and identity model

| Role | Responsibility | GitHub identity requirement |
|---|---|---|
| Implementer | Creates changes, commits, tests, and PR | PR author / accountable contributor |
| AI reviewer | Independently inspects the diff, source, vectors, and tests | Provider/tool is recorded as self-reported; must not be the implementer |
| Formal GitHub reviewer | Owns the review submission and disposition | Human GitHub account different from PR author; submits an actual review object |
| Compatibility authority | Confirms RP-13/RP-13E compatibility evidence | Assigned per task; may be the formal reviewer only if genuinely independent |
| Repository owner | Resolves findings and decides whether to merge | Owner retains final merge authority |

Different AI products do not automatically create different GitHub identities. A GitHub review object proves which GitHub account submitted the review and the commit ID attached to it; it does not prove which AI model produced the analysis or that every line was read.

## Immediate operating procedure: human + AI

1. Assign one implementer and a different AI reviewer/provider.
2. Give the AI reviewer the PR URL, exact head SHA, base SHA, baseline hashes, and full diff.
3. The AI reviewer returns findings, test evidence, tests not run, and a recommended disposition.
4. A trusted human collaborator who is not the PR author independently evaluates the report and diff.
5. That collaborator submits a formal GitHub review from their own account. They must not share credentials or use the author's account.
6. The formal review body must state the exact reviewed head SHA, implementer, reviewer non-implementer declaration, provider/tool (self-reported), tests run/not run, findings, and identity limitations.
7. Any new commit invalidates the exact-head approval requirement; repeat review on the new head.
8. The owner evaluates findings and makes the merge decision. A REQUEST_CHANGES review is a valid independent review outcome, but it is not merge approval.

If no eligible human collaborator is available, the PR remains draft / REVIEW PENDING. Do not manufacture a second identity, share credentials, or count an issue comment as a review.

## Repository enforcement implemented in this branch

### Exact-head review workflow

`.github/workflows/independent-review-gate.yml` checks the live GitHub pull-request review API and fails unless it finds the latest APPROVED review from a non-author human GitHub account on the exact current head SHA. It also requires review-body metadata.

The workflow runs on PR open/synchronize/reopen/ready-for-review and review submitted/edited/dismissed events. A new commit therefore causes the exact-head check to fail until a qualifying review is submitted.

**Important:** adding a workflow does not make its status check a merge requirement. A repository administrator must select the emitted check in branch protection or a ruleset. Until then, the workflow is an observable gate, not an enforced merge block.

The workflow deliberately excludes bot accounts from the required human approval. A future GitHub App may collect evidence, run checks, prepare review packets, or submit a clearly labeled advisory review, but it does not replace the required non-author human approval in this policy unless the owner formally revises the rule and verifies GitHub's enforcement semantics.

## Required GitHub administrator configuration

Configure a ruleset or branch protection rule targeting `main`:

- Require a pull request before merging.
- Require at least one approval.
- Dismiss stale approvals when new commits are pushed.
- Require approval of the most recent reviewable push, where available.
- Require the exact status check emitted by the independent-review workflow.
- Require the frozen RP-13 conformance status check.
- Require all review conversations to be resolved.
- Restrict direct pushes and force pushes.
- Restrict bypass actors to the minimum necessary; document every bypass.
- Keep the owner as final authority, but do not allow routine bypass to silently waive the review gate.

The owner must inspect the actual repository settings and record screenshots or API evidence in `ENFORCEMENT_GAPS.md`. No repository settings are changed by this plan.

## Future GitHub App layer

A dedicated GitHub App can be introduced after the human review gate works reliably. Use a least-privilege installation limited to this repository.

Potential duties:
- read PR metadata, diffs, commits, checks, and review submissions;
- assemble a SHA-pinned review packet;
- run policy and baseline validation;
- publish an advisory check with findings and evidence;
- detect stale review records after head changes;
- optionally submit an explicitly labeled bot review if GitHub permissions and policy permit.

The App must not impersonate a human, use the repository owner's identity, self-approve implementation work, or merge PRs. Its identity and permissions must be documented, and its output must remain distinguishable from human approval.

## Required formal review body

Use this structure in a formal GitHub review submitted by the eligible non-author account:

```markdown
## Independent review — APPROVE or REQUEST CHANGES

Task ID: <task-id>
Reviewed head SHA: `<exact-40-character-sha>`
Base SHA: `<base-sha>`
Implementer: <GitHub login>
Implementer provider/tool: <self-reported provider/tool>
Reviewer GitHub account: <non-author login>
Reviewer provider/tool: <self-reported provider/tool>
Reviewer confirms they did not implement: YES
Tests run: <commands and results, or NONE>
Tests not run: <explicit list or NONE>
Findings: <findings or NONE>
Disposition: APPROVE or REQUEST CHANGES
Provider/session identity limitation disclosed: YES

This review applies only to the exact reviewed head SHA above.
```

The GitHub review's own `commit_id`, `user.login`, and `state` are authoritative for the submitted review object's commit/account/disposition. The body supplies process metadata; it is not cryptographic proof of AI-provider identity.

## Compatibility invariants

Governance automation must not alter protocol behavior or weaken baseline tests. Preserve:
- RP-13 v1 and RP-13E as separate contracts.
- RP-13 v1 `0x11 TABLE_PTR` geographic-anchor pointer semantics.
- Base RP-13 `0x22 WEB_ACTION` eight-byte opaque argument field.
- RP-13E Anycast as a separately selected profile, not a rewrite of base `0x22`.
- 64x expansion atomic validation and commit behavior.
- Frozen Python reference implementation, vectors, and receiver state transitions as the RP-13 v1 behavioral baseline.

No governance workflow may update golden vectors, baseline hashes, or reference behavior merely to make CI pass.

## Rollout sequence

1. Land this governance implementation only after an independent review of its exact PR head.
2. Obtain the first formal review from a non-author human collaborator.
3. Confirm the new review-gate workflow passes only for a qualifying exact-head approval and fails for missing, stale, author, or bot approvals.
4. Configure branch protection / ruleset and require the review-gate and RP-13 conformance checks.
5. Verify settings and record evidence in `ENFORCEMENT_GAPS.md`.
6. Add a GitHub App only as a separate, reviewed phase.
7. Revisit PR #1 merge readiness only after all required gates and owner decision are complete.

## Current PR #1 disposition

PR #1 remains draft and unmerged. The existing audit reports are pinned to their respective historical SHAs. This governance implementation creates a new head and therefore requires a fresh independent review of the resulting exact commit. No previous audit is carried forward as approval.
