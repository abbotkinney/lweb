# Conformance, vectors and verification

## RP-13 v1 behavioral baseline

The Python reference implementation, its shared vectors, and documented receiver state transitions are the behavioral baseline. The vendored dependencies and tests live under references/rp13/.

The GitHub Actions workflow .github/workflows/rp13-conformance.yml verifies the canonical vector corpus Git blob hash, records its SHA-256, and runs:
- python -m unittest -v test_conformance
- python -m unittest discover -s tests -v

Run those commands from references/rp13/. CI is the repeatable check; a local run must record Python version and exact results. A baseline failure must remain visible and must not be fixed by changing vectors.

## RP-13E baseline

Consult the RP-13E RFC, interoperability contract, security peer-table/CI contract, Anycast profile, registry and Anycast vectors under references/rp13e/. Its interoperability document states cross-runtime conformance has not yet been demonstrated. Do not upgrade that status without required evidence.

## Required LWeb test families

- canonical name normalization and RID stability;
- CID verification against exact bytes;
- namespace/table ID collisions;
- table format/version/length/count bounds;
- generation mismatch and stale handles;
- duplicate keys and cross-table reference validation;
- atomic table installation and rollback;
- local/peer/gateway resolution ordering;
- freshness, expiry and provenance;
- locator is not identity or authority;
- adapter timeout, retry, payload and rate bounds;
- offline and partial connectivity behavior;
- no unintended mutation after failed validation.

## Evidence report

Every PR states exact commands, pass/fail/skip counts, runtime/compiler versions, target architecture where relevant, vectors added/changed and why, tests not run and why, and resource measurements when relevant.

Compilation is not conformance. Unit tests are not hardware verification. One runtime passing is not cross-runtime interoperability. See CHANGELOG.md for the required previous/new baseline hash record for every compatibility-affecting change.
