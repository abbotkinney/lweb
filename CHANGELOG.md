# Compatibility changelog

Chronological compatibility ledger. Add an entry for every compatibility-affecting change; PR descriptions are not a substitute.

## Hash and entry rules
- Frozen-baseline identifier: Git blob SHA-1 of the exact canonical vector corpus in compatibility/BASELINE.json. This is a content-addressed Git object ID, not a claim that SHA-1 is a modern security primitive.
- CI also computes SHA-256 for the canonical corpus and records it in compatibility/BASELINE.json and the run artifact.
- Each compatibility entry MUST record previous and new frozen-baseline hashes (Git blob SHA-1 and SHA-256), source commits, changed vector names, old/new behavior, rationale, mixed-version impact, reference test command/results, Agent 1 report, Agent 3 review, and owner decision.
- Previous hash must equal the baseline hash in the immediately preceding accepted compatibility entry. Never rewrite history to hide a transition.
- If baseline fails, record BASELINE FAILURE; do not alter vectors to obtain a pass.

## Initial baseline — 2026-12-09
- Classification: INITIAL FROZEN REFERENCE SNAPSHOT; no compatibility behavior changed.
- RP-13 source commit: 92317237f2e5001020869c1d51687467c35efcbb.
- RP-13E source commit: 68089d66915dcc9d93f1b713555709d9eacba6ef.
- Canonical vector corpus: references/rp13/vectors.json.
- Frozen baseline hash (Git blob SHA-1): 2b756bba29911c51ef6c8e974f3d4ad7111d45c6.
- Frozen baseline hash (SHA-256): 01c4043dd0170f6935dd7d7864497871210b8e2523dd00b64782ff6b899695cc.
- Previous baseline: NONE (initial baseline).
- New baseline: same as above; this is the first frozen snapshot, not a behavior change.
- Verification: GitHub Actions run 48384861862, commit fd806d3808449e7bb471ce82f19c7653b3807ecd, Python 3.12.16; 17 vector/reference tests + 22 receiver/dispatch/64x tests = 39 passed, 0 failed, 0 skipped.

## Compatibility-affecting changes
<!-- Append newest entries below; never delete accepted historical entries. -->

## Non-compatibility changes
- 2026-12-09 — Added agent roles, baseline bookkeeping, PR evidence requirements, CI wiring, and missing test support snapshots from the same pinned upstream commit. No protocol behavior or golden vectors intentionally changed.
