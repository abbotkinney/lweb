# AI labor and independent review policy

Status: governance policy for contributors and AI-assisted work. The repository owner remains the final authority.

## 1. Core rule: no self-verification

Every implementation change MUST receive an independent review by an agent other than the implementing agent. Every PR, including documentation-only and governance-only PRs, must carry a review record; the review depth may be proportionate to risk, but the independent-review gate is not silently waived.

- The implementer cannot be the sole reviewer or mark its own work verified.
- A review is not a test run. Record static review, test execution, and hardware verification separately.
- If no independent reviewer is available, the change remains **UNVERIFIED — REVIEW PENDING**. Do not merge it as verified.
- The human repository owner makes the final merge and release decision.
- For compatibility-affecting, security-sensitive, or cross-runtime changes, require two independent reviews where practical. At minimum, one reviewer must be independent of the implementer and must hold the Compatibility Authority role or explicitly consult that authority.
- Governance changes must apply this policy to themselves. A PR that adds or modifies governance rules is not exempt from independent review.

## 2. Task ownership and labor allocation

Every task has one accountable implementation owner and at least one separately assigned reviewer.

A task packet must state:
- unique task ID and objective;
- repository, base branch, exact base commit, and frozen baseline hashes;
- allowed files and prohibited changes;
- implementation owner and independent reviewer;
- acceptance criteria and test commands;
- expected artifacts (commit, PR, report, tests);
- stop condition and unresolved questions.

Do not assign multiple agents to edit the same files concurrently unless the task explicitly defines a conflict-free partition. Do not duplicate work merely to keep an agent busy. Agents may independently investigate the same high-risk question when the purpose is adversarial comparison.

## 3. Provider-neutral roster and fallback

AI providers are interchangeable work resources, not authorities. The registry in AGENT_REGISTRY.md lists current preferred assignments and fallback order. Reassign work when a tool is unavailable, out of credits, rate-limited, or unsuitable.

Default allocation is a planning heuristic, not a quota:
- ChatGPT: coordination, task decomposition, primary implementation where appropriate.
- Grok: independent technical review / adversarial challenge.
- Gemini: independent reviewer and Grok fallback; may implement when assigned.
- Manus: credit-limited specialist for bounded browser, repository, or multi-step investigations.
- Additional tools: register by capability, access scope, and actual availability before assigning work.

Do not assume providers expose identical limits, context windows, repository access, or agent capabilities. Never bypass usage limits, create accounts to evade quotas, or share credentials.

## 4. Required implementation-to-review workflow

1. Coordinator creates a bounded task packet and records the selected implementer/reviewer.
2. Implementer works on a feature branch and submits a commit/PR with changed-file list, rationale, tests run, tests not run, and compatibility impact.
3. Reviewer receives the exact PR URL and head commit SHA, then independently inspects the diff and relevant baseline files/vectors.
4. Reviewer records findings with severity, file/line, evidence, reproduction or test command, and disposition. A reviewer must state explicitly if it did not run tests.
5. Implementer addresses findings in a new commit; reviewer rechecks the changed commit.
6. Compatibility Authority confirms no unapproved RP-13/RP-13E behavior drift. For changes that affect the frozen baseline, apply the CHANGELOG.md requirements.
7. Owner decides whether to merge. No agent may merge or release on the owner's behalf unless the owner has explicitly granted that authority for that specific action.

## 5. Reviewer independence and escalation

- The reviewer must be a different agent instance/provider role from the implementer. Prefer a different provider for material code changes.
- If Grok is unavailable, use Gemini. If Gemini is unavailable, use another available independent tool, including ChatGPT only when ChatGPT did not implement the change. If no independent reviewer is available, wait.
- If two reviewers disagree, preserve both positions in the PR or REVIEW_RECORDS.md. Resolve using source evidence, vectors, reproducible tests, and owner decision—not majority vote.
- A reviewer must disclose shared assumptions, missing context, unavailable tools, and unverified claims.
- An AI-generated approval is evidence, not a substitute for CI, human approval, or repository protections.
- Record the reviewer provider/tool as self-reported metadata. Where practical, retain the exact review prompt or a prompt-file digest and the review report. Do not describe provider labels, prompt hashes, or copied text as cryptographic proof of model identity or independent cognition.
- A review applies only to the exact commit SHA inspected. Any subsequent change requires the reviewer to inspect the new head or explicitly identify the limited files/commits covered; do not carry an old approval forward silently.
- **Provider identity and GitHub identity are different things.** Using Grok instead of ChatGPT does not create a separate GitHub reviewer if both integrations authenticate as the same GitHub account.
- The formal GitHub reviewer must use an account different from the PR author. Never share credentials, impersonate another account, or use the author's account to manufacture independence.
- The required formal approval for merge readiness must be submitted by a non-author human GitHub account. AI tools may prepare and challenge the review, but the human reviewer owns the formal submission and must evaluate the diff/report independently.
- A GitHub review object establishes the submitting account, review state, and reviewed commit ID. It does not prove which AI model generated the analysis or that every line was read.
- Bot/GitHub App reviews may provide additional evidence, but do not replace the required non-author human approval under the current policy.

## 6. Manus credit discipline

Manus is treated as a limited-credit specialist, not a continuously staffed worker.

Use it only when its agent/browser/multi-step capabilities materially help. Prefer one task per run with a narrow scope, exact files/URLs, explicit prohibited actions, a concrete report or patch, and a stop condition. Avoid open-ended brainstorming, repeated summaries, or tasks another available agent can do cheaply. Record any partial result before credits are exhausted.

## 7. Shared record and handoff

GitHub is the shared project record. Each handoff must include:
- task ID;
- role/provider label (not a claim of verified identity);
- exact commit SHA and PR URL;
- baseline hash(es);
- changed files;
- tests run and results, or NOT RUN;
- review findings and unresolved objections;
- status: PROPOSED, IMPLEMENTED, REVIEW PENDING, CHANGES REQUESTED, VERIFIED, or OWNER ACCEPTED.

Do not treat a private chat, pasted summary, or agent memory as the canonical project record. Do not claim that one AI app can see another app's conversation. Transfer work through repository files, PRs, issues, or an explicit task packet.

## 8. Authority and enforcement boundary

This policy is repository guidance. It does not itself create separate GitHub identities, enforce required reviews, configure branch protection, or prevent a contributor from merging. Those controls must be configured separately by the owner. Until configured, treat this policy as a process requirement and report enforcement gaps honestly. The current known gaps are tracked in ENFORCEMENT_GAPS.md.

The workflow in `.github/workflows/independent-review-gate.yml` checks for an actual APPROVED review object from a non-author human GitHub account on the exact current PR head, with required review metadata. The workflow is only a merge gate after the repository owner marks its status check as required in branch protection or a ruleset. A workflow file alone does not protect a branch.

## 9. Minimum PR review record

Every PR, regardless of change classification, must identify:
- Task ID:
- Implementer and implementer provider/tool:
- Independent reviewer and reviewer provider/tool (self-reported):
- Formal reviewer GitHub account (must differ from PR author):
- Reviewed head commit SHA:
- Baseline hash:
- Scope and compatibility impact:
- Review prompt path/digest or prompt reference:
- Review artifact URL/path:
- Reviewer statement that they did not implement the change:
- GitHub review URL/ID and submitted state:
- Tests run:
- Tests not run:
- Findings and disposition:
- Compatibility Authority confirmation (when applicable):
- Owner decision:
- Provider/session identity limitation disclosed:

If any field is unknown, write UNKNOWN or NOT RUN; do not invent it. A copied review report is not a GitHub review object. A provider label is not proof of model identity. A review of an earlier commit does not cover later changes.

## 10. Current PR #1 exception status

There is no exception for PR #1. It remains draft/unmerged until a non-author human GitHub account submits a formal review of the exact current head, the required checks pass, and the owner makes an explicit decision. Historical audit reports and issue comments are not review objects.
