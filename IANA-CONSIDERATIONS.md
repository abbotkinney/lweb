# IANA considerations and external registration plan

## Status

No IANA registration is claimed or completed by this repository. Project-local registries are not IANA registries.

## URI scheme

The proposed `lweb:` URI scheme requires a complete scheme specification before any registration request. The specification must define:
- syntax and character encoding;
- authority/namespace ownership;
- canonicalization and equivalence;
- path/query/fragment semantics;
- whether a URI identifies a resource, representation, operation or locator;
- resolution behavior and failure modes;
- security and privacy considerations;
- interaction with existing URI and web standards.

The proposed example `lweb://venice/sensors/temperature/01` is illustrative, not a globally assigned name or proof of registration. Until an appropriate registration is accepted, treat it as a project/deployment convention.

## Other registries

Before seeking any external assignment, determine whether one is necessary. Most internal table IDs, schema IDs, template IDs and adapter names can remain project-local and versioned. Do not request IANA code points merely to make an internal implementation work.

## Registration workflow

1. Draft a standalone specification with stable semantics and security considerations.
2. Review the relevant IANA registry policy and applicable RFC process.
3. Identify the exact registry and registration policy.
4. Submit only after owner approval.
5. Record the request, review outcome and assigned value; do not represent a pending request as an assignment.

External standards references are guidance, not proof of approval. The authoritative registration state is the live IANA registry.
