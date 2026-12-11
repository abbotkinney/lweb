# GitHub enforcement gaps

Status: OPEN. This file is an operational checklist, not proof that any control is enabled. Update it only after checking the repository's actual settings and recording evidence.

Last reviewed: 2026-12-09
Repository: https://github.com/abbotkinney/lweb
Default branch: main

## Current known gaps

| Control | Status | Evidence / next action |
|---|---|---|
| Exact-head independent review workflow | IMPLEMENTED; INITIAL FAIL-CLOSED CI VALIDATION PASSED | `.github/workflows/independent-review-gate.yml` checks the live review API for a latest APPROVED review from a non-author human account, attached to the exact current head, with required metadata. Initial validation on head `24cb11c0b51eca4dbdcccef11b15d243aa742a1f`: workflow executed and correctly failed because no qualifying approval existed; the RP-13 conformance workflow passed. It is not a merge block until its status check is required in repository settings. Future commits automatically trigger revalidation. |
| Protect `main` with a ruleset or branch protection | NOT CONFIGURED / NOT VERIFIED | Owner must inspect repository Settings → Rules → Rulesets (or Branches). Require pull requests and prevent direct pushes. |
| Require the independent-review status check | NOT CONFIGURED / NOT VERIFIED | Require the exact job check name: `Independent non-author approval (exact head)`. The observed run is `48395254895`; it failed as intended because no qualifying review exists. |
| Require the RP-13 conformance status check | NOT CONFIGURED / NOT VERIFIED | Require the exact job check name: `Frozen RP-13 Python baseline`. The observed run `48395254956` succeeded. |
| Require independent PR review | NOT CONFIGURED / NOT VERIFIED | Require at least one approval from an eligible non-author human. GitHub cannot verify which AI model produced text. |
| Dismiss stale approvals after new commits | NOT CONFIGURED / NOT VERIFIED | Enable stale-review dismissal or require approval of the most recent reviewable push. The workflow also checks exact current head SHA. |
| Require conversation resolution | NOT CONFIGURED / NOT VERIFIED | Enable before merge. |
| CODEOWNERS | NOT ADDED — WAITING FOR REAL COLLABORATOR IDENTITY | Do not invent usernames or assign the PR author as the independent reviewer. Add CODEOWNERS only after actual human/team ownership is confirmed. |
| Restrict branch pushes / bypass actors | NOT CONFIGURED / NOT VERIFIED | Configure a least-privilege ruleset; document any bypass actor explicitly. |
| Signed commits | NOT CONFIGURED / NOT VERIFIED | Optional hardening. Signed commits prove key possession, not independent AI review. |
| GitHub App reviewer | NOT IMPLEMENTED — FUTURE PHASE | A dedicated App may prepare packets and advisory evidence. It must not impersonate a human or replace required non-author human approval under the current policy. |
| Review attestation validation | PARTIAL | Workflow validates GitHub account, review state, exact commit ID, and required review-body metadata. It cannot prove AI-provider identity, reviewer cognition, or that every line was read. |
| Baseline/change-log continuity validation | PARTIAL | CI pins the vector hashes and uploads a baseline artifact. Add a parser/check that validates BASELINE.json and CHANGELOG previous→new hash continuity before permitting intentional baseline updates. |

## PR #1 review state

- Historical head before this governance-enforcement follow-up: `1f1c4d41b86777edd799404af762bd53b98792d3`. Always read the live head SHA from PR #1; each follow-up commit changes the review target.
- The governance enforcement follow-up adds commits after that head; therefore every audit and review tied to the prior SHA is historical and does not cover the new head.
- No eligible non-author human GitHub reviewer has yet been identified in the project record.
- The Grok connector is authenticated as the PR author account `abbotkinney`; its attempted formal review was rejected with "Resource not accessible by integration". Even if the permission issue were fixed, a review submitted from the PR author's account would not satisfy the non-author rule.
- Issue comments and Markdown audit reports are not GitHub review objects.
- PR #1 must remain draft and unmerged until a non-author human submits a formal review on the exact current head, required checks pass, and the owner decides.

## Historical audit records

Grok, Manus, and other audit reports in `review/` are historical artifacts pinned to their stated SHAs. They are useful evidence but are not approvals of later commits. Do not carry an old review forward silently.

## Owner checklist

- [ ] Identify a trusted non-author human collaborator with repository review access.
- [ ] Obtain a formal review of the latest exact PR #1 head from that collaborator.
- [ ] Confirm the independent-review workflow passes for the exact head after that review.
- [ ] Configure main-branch ruleset / branch protection.
- [ ] Require the independent-review workflow status check.
- [ ] Require the RP-13 reference conformance check.
- [ ] Require at least one eligible non-author approval and dismiss stale approvals.
- [ ] Require conversation resolution.
- [ ] Decide whether CODEOWNERS is practical with the repository's actual human/team identities.
- [ ] Implement machine-checkable baseline/change-log continuity validation.
- [ ] Record actual settings evidence and date here; never mark a control enabled based only on intention.

## Important limitations

GitHub can enforce review by an eligible GitHub account, required checks, and branch rules. It cannot prove that a particular AI model generated a review, that the reviewer read every line, or that a model-provider identity is independent. Those remain auditable process claims unless a provider supplies a verifiable integration/identity mechanism.
