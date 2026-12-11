# AI agent registry

This registry records the project's available AI work roles and fallback assignments. It is a coordination document, not an authentication directory or access-control list. Availability, product features, usage limits, and repository permissions must be checked in the relevant app at the time of assignment.

## Current roster

| Provider/tool | Default role | Secondary role | Preferred use | Limit / fallback |
|---|---|---|---|---|
| ChatGPT | Coordinator / task decomposer | Implementer; reviewer only when it did not implement | Architecture coordination, bounded implementation, consolidating evidence, GitHub task packets | Primary coordination workspace. If unavailable, Gemini coordinates and Grok independently reviews. |
| Grok | Independent technical reviewer | Adversarial protocol challenger; implementer when explicitly assigned | Diff review, compatibility challenges, alternative interpretations, edge-case analysis | First-choice independent reviewer. If unavailable or rate-limited, Gemini takes review. |
| Gemini | Backup independent reviewer | Implementer, research specialist, coordinator fallback | Independent code review, second opinion, cross-checking Grok, implementation when assigned | First backup for Grok. If unavailable, choose another registered tool that did not implement the change. |
| Manus | Credit-limited execution specialist | Repository/browser research and bounded audit | Multi-step browser tasks, structured repository investigations, narrowly scoped deliverables | Use only when capability justifies credit use. If credits are exhausted, transfer the task packet and partial findings to ChatGPT/Gemini/Grok. |
| Additional tools | Unassigned until registered | Capability-specific | Use only after recording provider, role, access, limits, and reviewer independence | Add a row with actual provider/tool and verified capability; never assume access or quota. |

## Identity model: provider is not GitHub account

Record these as separate fields for every task:
- **AI implementer/provider:** tool or provider that performed implementation; self-reported unless independently verifiable.
- **AI reviewer/provider:** tool or provider that performed technical analysis; self-reported unless independently verifiable.
- **Implementer GitHub account:** account that authored the PR/commits.
- **Formal reviewer GitHub account:** account that submits the GitHub review object; must differ from the PR author.
- **Owner account:** account/person with final merge authority.

Using ChatGPT and Grok does not create independent GitHub identities if both connectors authenticate as the same GitHub user. Never share credentials or use alternate accounts to evade platform controls. A formal review must be submitted by a trusted non-author human collaborator. The reviewer may use AI assistance but is accountable for the review they submit.

## Assignment rules

1. Every implementation task has exactly one accountable implementation owner.
2. Every implementation must have a different independent reviewer before it can be marked VERIFIED.
3. The implementer may not review or approve its own work, even if it changes roles later in the same task.
4. Prefer a reviewer from a different provider for material changes.
5. If the assigned reviewer is unavailable, follow the fallback chain: Grok → Gemini → another available independent reviewer. ChatGPT may review only if it did not implement the change.
6. If no independent reviewer is available, status remains REVIEW PENDING; do not waive the requirement.
7. High-risk compatibility/security changes should receive two independent reviews where practical.
8. Provider labels describe the tool used, not a cryptographically verified human or agent identity.
9. A formal GitHub review object must be submitted by a non-author human account for merge approval. AI-generated reports and issue comments are supporting evidence, not substitutes.
10. The repository owner retains final merge authority.

## Provider-specific role packets

### ChatGPT — coordinator / implementation lead
Maintain the task queue, decompose work into bounded changes, preserve architectural boundaries, and consolidate evidence. When implementing, nominate Grok as technical reviewer; if unavailable, nominate Gemini. The formal GitHub approval must still come from an eligible non-author human. Never self-approve.

### Grok — independent reviewer
Inspect the exact PR diff and commit. Reconstruct behavior from pinned RP-13/RP-13E source, Python reference, vectors, and tests. Challenge assumptions, identify regressions and missing tests, and report findings with file/line evidence. Do not rely solely on the implementer's summary. If Grok implements, it must not review that same change.

### Gemini — backup reviewer / second opinion
Use the same independent review standard as Grok. When replacing Grok, inspect the same exact commit and baseline. If Gemini implements, assign Grok or another independent agent to review.

### Manus — bounded specialist
Receive one finite task per run, with exact source paths/URLs, permitted actions, prohibited actions, output format, and stop condition. Ask it to save partial findings to a report before spending remaining credits. Do not assign continuous coordination or routine review when another available reviewer can do it.

## Task assignment record

Copy this block into each issue/task packet:

```text
TASK ID:
OBJECTIVE:
REPOSITORY:
BASE BRANCH:
BASE COMMIT:
FROZEN BASELINE HASHES:
IMPLEMENTER (one):
IMPLEMENTER PROVIDER:
IMPLEMENTER GITHUB ACCOUNT:
AI REVIEWER (different agent):
AI REVIEWER PROVIDER:
FORMAL REVIEWER GITHUB ACCOUNT (non-author human):
FALLBACK REVIEWER:
ALLOWED FILES:
PROHIBITED CHANGES:
ACCEPTANCE CRITERIA:
TEST COMMANDS:
EXPECTED OUTPUT:
STOP CONDITION:
STATUS: PROPOSED
```

## Review handoff record

Copy this block into the PR description or review report:

```text
TASK ID:
IMPLEMENTER:
IMPLEMENTER PROVIDER:
IMPLEMENTER GITHUB ACCOUNT:
PR URL:
REVIEWED HEAD COMMIT:
AI REVIEWER:
AI REVIEWER PROVIDER:
FORMAL REVIEWER GITHUB ACCOUNT:
BASELINE HASH:
FILES INSPECTED:
FINDINGS (severity + file/line + evidence):
TESTS RUN + RESULTS:
TESTS NOT RUN:
COMPATIBILITY IMPACT:
GITHUB REVIEW URL/ID:
GITHUB REVIEW STATE:
UNRESOLVED OBJECTIONS:
REVIEW STATUS: REVIEW PENDING | CHANGES REQUESTED | VERIFIED
OWNER DECISION: PENDING
```

## Adding another AI tool

Before assigning work, add its provider/tool name, actual role, repository access method, known usage constraints, and fallback. Give it the relevant role packet and exact commit/PR. Do not claim it is connected to GitHub unless that connection has been verified. Do not send secrets or credentials in task packets.
