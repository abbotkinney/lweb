# Connecting AI tools to LWeb roles

The repository is the shared source of truth. AI apps do not automatically share conversations, files, memory, or permissions. Transfer work through a pinned commit, GitHub issue/PR, or task packet.

See:
- AI_LABOR_POLICY.md for mandatory independent-review rules.
- AGENT_REGISTRY.md for the current roster and fallback order.
- GOVERNANCE.md for protocol authority and owner approval.
- AGENT_TASKS.md for the protocol-specific initial work orders.

## Current app assignments

### ChatGPT — coordinator and primary builder
Create a ChatGPT Project for LWeb. Add the repository's governance and architecture documents as project sources, or connect GitHub if that integration is available. Use the coordinator role from AGENT_REGISTRY.md. When ChatGPT implements a change, assign Grok or Gemini as the independent reviewer; ChatGPT cannot review its own implementation.

### Grok — first-choice independent reviewer
Use a dedicated Grok conversation/workspace for LWeb reviews. Supply the exact PR URL, head commit SHA, baseline hash, relevant files, and the independent-review packet from AGENT_REGISTRY.md. Ask Grok to inspect the actual diff and source evidence, not just the implementation summary. If Grok implements, it must not review that same change.

### Gemini — Grok backup and second reviewer
Use a dedicated Gemini Gem or workspace if available, or a clearly labeled conversation with the reviewer packet. When Grok is unavailable, give Gemini the same pinned PR and baseline. If Gemini implements, assign Grok or another independent agent to review it.

### Manus — credit-limited specialist
Use Manus only for bounded tasks that benefit from browser or multi-step agent execution. Each run should have one objective, exact files/URLs, allowed and prohibited actions, expected report/patch, and a stop condition. Require a saved handoff report before credits are exhausted. Do not use Manus as the only reviewer of its own changes.

## Portable review prompt

Paste this into the independent reviewer's app:

```text
You are the independent reviewer for this LWeb change. You did not implement it.

Review PR: [URL]
Exact head commit: [SHA]
Base commit: [SHA]
Frozen baseline hash(es): [HASHES]
Task ID: [ID]

Inspect the actual diff and relevant repository source. Treat the pinned RP-13 Python reference, vectors, and documented state transitions as the RP-13 v1 behavioral authority. Do not infer behavior from summaries. Preserve RP-13 v1 and RP-13E as separate contracts. In particular, preserve 0x11 TABLE_PTR semantics, base 0x22's eight opaque argument bytes, profile-selected Anycast behavior, and 64x atomicity.

Check:
- unintended scope and vendored-reference changes;
- behavior changes against source and vectors;
- edge cases, malformed input, zero/sentinel behavior, leases, stale generations, and atomic rollback;
- positive/negative tests and cross-runtime parity where relevant;
- previous/new frozen-baseline hashes and required CHANGELOG entry for compatibility-affecting changes;
- whether reported tests actually ran.

Return: findings by severity, exact file/line, evidence, reproduction/test command, compatibility impact, missing tests, and a final status of CHANGES REQUESTED or VERIFIED. If you did not run a test, say NOT RUN. Do not approve or merge. Do not treat your own review as owner approval.
```

## GitHub handoff

1. Open the task issue or PR from the canonical LWeb repository.
2. Record one implementer and a different reviewer in the task packet.
3. Give both agents the same base commit and baseline hashes.
4. Implementer submits a branch/PR and records the exact head SHA.
5. Reviewer inspects that exact SHA and posts a review report.
6. Owner resolves findings and approves the merge.

## Limitations

Project instructions and prompts do not grant repository access, create separate agent identities, enforce branch protection, or change provider usage limits. Confirm the app's actual GitHub connection and current plan limits in its UI. Never share account credentials or attempt to evade provider limits.
