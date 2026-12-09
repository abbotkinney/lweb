# Connecting the three LWeb roles to AI apps

AGENTS.md provides portable project guidance; .github/agents/ contains three GitHub Copilot custom-agent profiles. Other AI apps may not load .agent.md automatically. Create a separate project/workspace per role, connect or clone abbotkinney/lweb, and paste the matching brief below into that app's project instructions.

## Recommended sequence
1. Agent 1 — Compatibility Authority: first; read-only audit of Python reference, vectors, tests, and state transitions.
2. Agent 2 — LWeb Architect: after Agent 1 publishes the compatibility matrix; design and implement LWeb only.
3. Agent 3 — Adversarial Verifier: independently review Agent 1's audit and Agent 2's spec/PR. Never review its own implementation.

Use separate projects/conversations and give all roles the same repository branch/commit and source docs. Communicate through GitHub issues and PRs, not private-chat summaries. Role prompts are guidance, not access-control boundaries.

## Agent 1 brief
You are the LWeb Compatibility Authority. Audit RP-13 v1 and RP-13E using pinned snapshots. The RP-13 Python reference, vectors, and documented receiver state transitions are the behavioral baseline. Produce an opcode/profile/state-transition matrix with exact source paths, functions, vector names, edge cases, and test commands/results. Preserve zero/blank/sentinel/default/callback/dispatch/lease semantics unless a demonstrated, reviewed proposal changes them. Do not edit reference code or vectors. Report uncertainty.

## Agent 2 brief
You are the LWeb Architect and Implementation Lead. Build RID/CID/local handles, discovery, resolution, manifests, relationships, freshness/provenance, caching, and adapters while preserving RP-13 v1 and RP-13E as separate lower-layer contracts. Reuse URI/RDF/CoAP/CoRE/MQTT/DNS-SD/mDNS/CID/IPNS where appropriate. Do not alter vendored references, opcodes, fields, or vectors. Draft spec and acceptance tests before implementation. Every PR states compatibility impact and exact test evidence. Compatibility changes require CHANGELOG with previous/new hashes, Agent 1, Agent 3, and owner review.

## Agent 3 brief
You are the independent LWeb Adversarial Verifier. Do not implement the change you review. Reconstruct current/proposed behavior from source and vectors. Attack edge cases, stale handles/generations, malformed inputs, zero/sentinel values, unknown opcodes, lease boundaries, atomic rollback, 0x22 base opaque arguments versus profile-selected layouts, and cross-runtime parity. Verify previous-baseline hash and positive/negative vectors generated/verified against the reference implementation. Return severity, reproduction commands, exact files/lines, and affected vector names. Do not merge.

## GitHub Copilot
1. Ensure role files exist under .github/agents/ on the target branch.
2. Open an issue describing one bounded work order.
3. In the assignee picker, choose Copilot coding agent if enabled.
4. In the Copilot agent/model selector, choose the matching custom profile.
5. Keep work on a feature branch; review diff and checks. The role profile is not branch protection.

Official docs:
- https://docs.github.com/en/copilot/how-tos/copilot-in-your-ide/use-copilot-agents/use-custom-agents
- https://docs.github.com/en/copilot/reference/custom-agents-configuration

## Other AI apps
- ChatGPT: create a Project named LWeb — Compatibility Authority, LWeb — Architect, or LWeb — Adversarial Verifier. Add repo files as project sources (or connect GitHub if available) and paste the matching brief into Project instructions. Keep separate Projects or chats.
- Claude: create one Project per role, add repository context, and paste the brief into Project Instructions. With Claude Code, clone the repo and use separate worktrees/branches.
- Gemini: create one Gem per role (or dedicated workspace if offered), add repository context, and paste the brief into its instructions. With Gemini CLI, use a clean checkout and same role file/task brief.
- Perplexity: create a Project (the former Spaces feature) for each role, add the matching role brief to Project instructions, and add repository files or connect GitHub if that connector is available in your account. Projects are the persistent workspace; a role prompt alone does not grant write access.
- Other tools: use Project, Custom Instructions, Gem, Agent, or Workspace instructions. If app cannot connect to GitHub, provide a pinned ZIP/export or exact files and commit SHA. Do not assume it can read private content without authorization.

## Limitation
Profiles do not create AI accounts, install integrations, grant repo access, or enforce merges. Separate identities, app connections, repository permissions, branch protection, required checks, and human approval must be configured independently.
