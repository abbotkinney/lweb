# Conformance, vectors and verification

## RP-13 v1 behavioral baseline

The Python reference implementation and its vectors are the baseline. Start with the vendored:
- `references/rp13/rp13_codec.py`
- `references/rp13/rp13_state_engine.py`
- `references/rp13/dispatch_engine.py`
- `references/rp13/vectors.json`
- `references/rp13/test_conformance.py`
- receiver, dispatch and 64x bundle tests under `references/rp13/tests/`

Run tests in the source RP-13 repository or a controlled checkout with its declared dependencies. Vendored copies are provenance snapshots; do not assume they are directly runnable from the LWeb root without adapting imports.

## RP-13E baseline

Consult the RP-13E RFC, interoperability contract, security peer-table/CI contract, Anycast profile, registry and Anycast vectors under `references/rp13e/`. The source interoperability document states that cross-runtime conformance has not yet been demonstrated. Do not upgrade this status without running the required tests.

## Required LWeb test families

- canonical name normalization and RID stability;
- CID verification against exact bytes;
- namespace and table ID collisions;
- table format/version/length/count bounds;
- generation mismatch and stale handles;
- duplicate keys and cross-table reference validation;
- atomic table installation and rollback;
- local/peer/gateway resolution ordering;
- freshness, expiry and provenance;
- locator is not identity or authority;
- adapter timeout, retry, payload and rate bounds;
- offline and partial connectivity behavior;
- no unintended mutation after any failed validation.

## Evidence report

Every PR must state:
- exact commands run;
- test count and pass/fail/skip;
- runtime/compiler versions;
- target architecture where relevant;
- vectors added/changed and why;
- tests not run and reason;
- memory/flash/CPU/bandwidth/airtime measurements when relevant.

Compilation is not conformance. Unit tests are not hardware verification. A single runtime passing is not cross-runtime interoperability.
