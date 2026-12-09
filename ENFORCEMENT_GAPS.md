# GitHub enforcement gaps

Status: OPEN. This file is an operational checklist, not proof that any control is enabled. Update it only after checking the repository's actual settings and recording evidence.

Last reviewed: 2026-12-09
Repository: https://github.com/abbotkinney/lweb
Default branch: main

## Current known gaps

| Control | Status | Evidence / next action |
|---|---|---|
| Protect `main` with a ruleset or branch protection | NOT CONFIGURED / NOT VERIFIED | Owner must inspect repository Settings → Rules → Rulesets (or Branches). Require pull requests and prevent direct pushes. |
| Require the RP-13 conformance status check | NOT CONFIGURED / NOT VERIFIED | Require the exact check emitted by `.github/workflows/rp13-conformance.yml`; confirm the check name from a completed run before selecting it. |
| Require independent PR review | NOT CONFIGURED / NOT VERIFIED | Require at least one approving review from an eligible non-author. AI-provider independence still needs human process evidence; GitHub cannot verify which model produced text. |
| Dismiss stale approvals after new commits | NOT CONFIGURED / NOT VERIFIED | Enable stale-review dismissal or require approval of the latest push. |
| Require conversation resolution | NOT CONFIGURED / NOT VERIFIED | Enable before merge. |
| CODEOWNERS | NOT ADDED | Add `.github/CODEOWNERS` only after real GitHub usernames/teams and their authority are confirmed. Do not invent identities for ChatGPT, Grok, Gemini, or Manus. |
| Restrict branch pushes / bypass actors | NOT CONFIGURED / NOT VERIFIED | Configure a least-privilege ruleset; document any bypass actor explicitly. |
| Signed commits | NOT CONFIGURED / NOT VERIFIED | Optional hardening. Signed commits prove key possession, not independent AI review. |
| Review attestation validation | NOT IMPLEMENTED | A structured report can improve auditability, but provider labels and model identity are self-reported. Do not represent a text attestation as cryptographic proof. |
| Baseline/change-log continuity validation | PARTIAL | CI pins the vector hashes and uploads a baseline artifact. Add a parser/check that validates BASELINE.json and CHANGELOG previous→new hash continuity before permitting intentional baseline updates. |

## Review of PR #1's self-application

Grok audit report was supplied by the repository owner in the ChatGPT conversation and is summarized in `review/PR1-GROK-AUDIT.md`.

- Reported reviewer: Grok (provider identity/session is self-reported, not authenticated by GitHub).
- Reported reviewed head: `00bb572cd662f3da4ab60e75acc36e326c1f6daa`.
- Reported test execution by auditor: NONE; auditor inspected published CI status only.
- GitHub review object: none recorded when checked on 2026-12-09.
- Result: REQUEST CHANGES.
- This record is not an approving GitHub review and does not make the PR merge-ready.
- Any new commit changes the PR head. A reviewer must inspect the new exact head SHA before that revision can be marked reviewed.

## Owner checklist

- [ ] Configure main-branch ruleset / branch protection.
- [ ] Require the RP-13 reference conformance check after confirming its exact check name.
- [ ] Require at least one eligible non-author approval and dismiss stale approvals.
- [ ] Require conversation resolution.
- [ ] Decide whether CODEOWNERS is practical with the repository's actual human/team identities.
- [ ] Implement machine-checkable baseline/change-log continuity validation.
- [ ] Obtain a fresh independent review of the latest PR head after governance follow-up commits.
- [ ] Record actual settings evidence and date here; never mark a control enabled based only on intention.

## Important limitations

GitHub can enforce review by an eligible GitHub account, required checks, and branch rules. It cannot prove that a particular AI model generated a review, that the reviewer read every line, or that a model-provider identity is independent. Those remain auditable process claims unless a provider supplies a verifiable integration/identity mechanism.
