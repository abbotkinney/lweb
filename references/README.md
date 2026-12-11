# Imported reference snapshots

These files are copied verbatim from the source repositories at the exact source refs below. They are reference snapshots, not a fork or transfer of ownership. Upstream repositories remain authoritative.

## Provenance

| Source | Ref | Source commit |
|---|---|---|
| https://github.com/abbotkinney/RP13 | proposal/lweb-resource-tables-v0.2 | 92317237f2e5001020869c1d51687467c35efcbb |
| https://github.com/abbotkinney/rp13e | main | 68089d66915dcc9d93f1b713555709d9eacba6ef |

## RP-13 snapshot

Includes RFC0001-DRAFT.md, PYTHON_REFERENCE_AUTHORITY.md, rp13_codec.py, rp13_state_engine.py, dispatch_engine.py, rp13_receiver.py, atom_dictionary.py, rp13_dump.py, rp13_state_engine.js, rp13_dispatch.c, rp13_dispatch.h, vectors.json, test_conformance.py, RECEIVER_RUNTIME.md, PROJECT_PHILOSOPHY.md, ARCHITECTURE.md, LWEB_RESOURCE_RESOLUTION_V0_1.md, LWEB_TABLES_AND_RESOURCE_MODEL_PROPOSAL.md, and Python/JavaScript tests under tests/.

The additional rp13_receiver.py, atom_dictionary.py, and rp13_dump.py files are required dependencies of the vendored Python test suite and were copied from the same pinned RP-13 source commit.

## RP-13E snapshot

Includes RFC0001-DRAFT.md, docs/INTEROPERABILITY.md, docs/SECURITY-PEER-TABLE-AND-CI.md, docs/ANYCAST-ACTION-V1.md, docs/TABLE-DEMO-FIXTURE-V1.md, registry/rp13-registry.json, and vectors/vectors_anycast_0x22.json.

## Snapshot rules

1. Do not edit imported files during ordinary LWeb implementation.
2. Upstream updates require a separately reviewed snapshot refresh and new source commit.
3. A copied proposal is not thereby normative; copied code is not thereby tested.
4. RP-13 Python implementation, vectors, and documented state transitions are the v1 behavioral baseline.
5. RP-13E cross-runtime conformance remains NOT DEMONSTRATED until evidence changes that status.
6. LWeb resolver and binary table bundle are not implemented by these reference snapshots.
