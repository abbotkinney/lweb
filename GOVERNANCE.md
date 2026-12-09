# Three-agent governance

## Authority

The repository owner is project governor and final authority for scope, normative changes, protected-branch merges, releases, security-policy changes, and deployments. Agents may work autonomously within their assigned role and branch permissions but may not silently change a frozen contract.

## Agent roles

### Agent 1 — Compatibility authority
- Audits RP-13/RP-13E source, RFCs, vectors, tests, branches and relevant history.
- Documents exact opcode/field semantics, implicit defaults, blank/zero/sentinel behavior, callbacks, dispatch, lease effects and state transitions.
- Maintains `COMPATIBILITY.md` and raises compatibility objections.
- Does not independently redefine or rewrite the protocol.

### Agent 2 — LWeb architect and implementation lead
- Owns LWeb resource identity, resolver, tables, manifests, cache, provenance and adapter implementation.
- Maps LWeb operations to existing RP-13/RP-13E behavior only when semantics match.
- Works on feature branches and opens pull requests.
- Does not change RP-13/RP-13E source repositories as part of an LWeb change unless separately authorized.

### Agent 3 — Independent adversarial verifier
- Reviews independently; does not author the implementation it approves.
- Challenges assumptions, tests edge cases, compares runtimes, checks standard reuse and measures bounded-resource behavior.
- Reports BLOCKER, MAJOR, MINOR or OBSERVATION with reproduction evidence.
- Does not silently rewrite specifications or approve its own work.

## Shared workflow

1. Agent 1 establishes the behavior and compatibility evidence.
2. Agent 2 proposes/builds the LWeb feature on a branch.
3. Agent 3 independently tests and reviews it.
4. Agent 1 confirms no unapproved baseline behavior changed.
5. Agent 2 addresses findings and updates tests/docs.
6. Owner decides whether to merge/release.

Agents communicate through GitHub issues, pull requests, review comments, commits, shared docs and test artifacts. A model's private chat is not the source of truth.

## Autonomous permissions

Permitted without owner-by-owner approval, if the connected agent platform supports it:
- read repository and reference files;
- create feature branches;
- edit files on its own branch;
- run local tests and static checks;
- commit changes;
- open issues and pull requests;
- comment on pull requests and report results.

Owner approval remains required for:
- merging into protected main or release branches;
- changing normative RP-13/RP-13E behavior;
- changing registry assignments or compatibility policy;
- changing repository settings, branch protection, secrets or permissions;
- releasing packages/firmware or deploying production systems;
- hardware transmissions or tests with material battery, airtime, safety or regulatory impact.

## Conflict resolution

When agents disagree, record:
- exact question;
- competing interpretations;
- source evidence for each;
- vectors that distinguish the interpretations;
- cost and compatibility consequences;
- recommended experiment.

Do not resolve a disagreement by majority vote alone. The normative source and Python reference baseline govern RP-13 v1 behavior. The owner decides unresolved architecture and product questions.

## Branch policy

Use names such as `feat/<topic>`, `spec/<topic>`, `test/<topic>`, and `fix/<topic>`. Never force-push shared branches. Do not merge an implementation PR while a BLOCKER remains open. Keep the initial governance branch separate from main until reviewed.
