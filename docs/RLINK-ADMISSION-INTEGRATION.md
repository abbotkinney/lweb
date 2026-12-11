# LWeb R-LINK Admission Integration

**Status:** integration contract only. This repository currently has no implemented application/API; this document defines the boundary for future work.

## LWeb responsibility

LWeb is the human-facing application and administration surface. It should display discovery, enrollment progress, machine interview evidence, qualification levels, scoped grants, expiry and revocation.

LWeb must not implement RP13/RP13E packet codecs, invent trust from an advertisement, grant relay authority from a score alone, or store node private/session keys in browser storage.

## Backend authority

The R-LINK/RP13E service remains authoritative for:
- candidate identity and challenge verification;
- capability interview execution and evidence storage;
- qualification score and hard-gate evaluation;
- RPRL authorization and RPFS state transitions;
- grant issuance, expiry and revocation;
- key agreement/session lifecycle and replay protection.

LWeb requests actions through authenticated, authorized APIs. The backend returns explicit state and evidence references.

## Suggested event contract

Version every event and bind it to a candidate key fingerprint and immutable evidence reference where applicable:

- node.advertisement.received
- node.enrollment.requested
- node.identity.verified
- node.interview.started
- node.capability.updated
- node.qualification.completed
- node.grant.issued
- node.grant.revoked
- node.telemetry.updated

The browser may receive deterministic CBOR or JSON over HTTPS/WSS at the application boundary. That format is not the RP13 radio wire format.

## UI states

- Advertised / untrusted
- Identity pending
- Quarantined / interview running
- Verified capability
- Blocked / failed with reason
- Qualified worker (scope shown)
- Relay eligible (pending separate approval)
- Approved grant (scope, quota and expiry shown)
- Revoked / expired

Show capability evidence separately from granted authority. A capability may be verified while its corresponding permission remains denied.

## Security and privacy

Never expose private keys, session keys, bearer tokens, raw challenge secrets or sensitive neighbor tables. Show public-key fingerprints and redacted evidence references. Require explicit confirmation for state-changing operations, relay approval, policy changes, key rotation and revocation. Keep an audit trail of operator decisions.

## Integration order

1. Implement read-only status and evidence views.
2. Add invitation/ticket creation and enrollment review.
3. Add explicit scoped grant approval and revocation.
4. Add live telemetry and optional node display status.
5. Do not expose public enrollment until RP13E production security gates are passed and approved.
