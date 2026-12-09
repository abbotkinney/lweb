# Protocol and security boundaries

LWeb is a separate application/resource layer. RP-13 and RP-13E remain independent repositories with their own normative documents and conformance suites.

## RP-13

A future LWeb adapter may consume RP-13, but:
- Do not add or imply a new RP-13 opcode for resource resolution.
- Do not change the fixed RP-13 v1 frame, field meanings, admission behavior, or frozen vectors.
- Do not assume a 13-octet frame can carry a manifest or full resource.
- Do not treat an announcement or locator as proof of content integrity or publisher identity.
- Put any future compact resource profile in a separately versioned specification.

The current resolver has no RP-13 dependency and performs no radio I/O.

## RP-13E

RP-13E remains authoritative for its authenticated envelope, key lifecycle, replay protection, rules, FSM, and security policy. LWeb must consume documented contracts rather than duplicate or reinterpret those mechanisms.

A signed LWeb manifest and authenticated RP-13E transport solve different problems:
- Manifest signature: who authorized this resource publication?
- Secure transport: which peer is communicating, and what transport protections apply?
- CID: are these exact bytes named by this digest?

None substitutes for the others.

## Adapter contract checklist

Before implementing an adapter, record exact source repository/branch/spec revision; stable API or frame contract; ownership of authentication and authorization; maximum message/object size and fragmentation behavior; timeout/retry/rate/airtime limits; typed error mapping; golden and negative test vectors; and explicit non-guarantees.

No protocol constants in this document substitute for authoritative RP-13/RP-13E specifications.
