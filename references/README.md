# Imported reference snapshots

These files are copied verbatim from the source repositories at the exact source refs below. They are reference snapshots, not a fork or transfer of ownership. The upstream repositories remain authoritative for their respective protocols.

## Provenance

| Source | Ref | Source commit |
|---|---|---|
| https://github.com/abbotkinney/RP13 | `proposal/lweb-resource-tables-v0.2` | `92317237f2e5001020869c1d51687467c35efcbb` |
| https://github.com/abbotkinney/rp13e | `main` | `68089d66915dcc9d93f1b713555709d9eacba6ef` |

## RP-13 snapshot

Copied from `abbotkinney/RP13`:
- `RFC0001-DRAFT.md`
- `PYTHON_REFERENCE_AUTHORITY.md`
- `rp13_codec.py`
- `rp13_state_engine.py`
- `dispatch_engine.py`
- `rp13_state_engine.js`
- `rp13_dispatch.c`
- `rp13_dispatch.h`
- `vectors.json`
- `test_conformance.py`
- `RECEIVER_RUNTIME.md`
- `PROJECT_PHILOSOPHY.md`
- `ARCHITECTURE.md`
- `LWEB_RESOURCE_RESOLUTION_V0_1.md`
- `LWEB_TABLES_AND_RESOURCE_MODEL_PROPOSAL.md`
- Python tests: receiver state, dispatch, atom-bundle 64x, atom-bundle state
- JavaScript state-engine test

## RP-13E snapshot

Copied from `abbotkinney/rp13e`:
- `RFC0001-DRAFT.md`
- `docs/INTEROPERABILITY.md`
- `docs/SECURITY-PEER-TABLE-AND-CI.md`
- `docs/ANYCAST-ACTION-V1.md`
- `docs/TABLE-DEMO-FIXTURE-V1.md`
- `registry/rp13-registry.json`
- `vectors/vectors_anycast_0x22.json`

## Snapshot rules

1. Do not edit these imported files as part of ordinary LWeb implementation work.
2. If upstream changes, import a new snapshot in a separately reviewed update and record the new source commit.
3. Never imply that copying a document makes its proposal normative or its code tested.
4. The RP-13 Python implementation, vectors and documented state transitions are the behavioral baseline for RP-13 v1, subject to the source authority document and RFC.
5. RP-13E interoperability documentation says its cross-runtime conformance is not yet demonstrated; preserve that status until evidence changes it.
6. LWeb's standalone repository was a placeholder at the time this foundation branch was created. This branch establishes its governance and imported references; it does not claim a working LWeb resolver or binary table bundle.
