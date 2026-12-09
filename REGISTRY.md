# Project registry policy

This file governs LWeb-owned project identifiers only. It is not an IANA registry and does not assign values in RP-13 or RP-13E registries.

## Rules

- Every identifier must have a name, scope, owner, status, version, and collision policy.
- Never reuse a retired identifier without an explicit migration record.
- Never allocate RP-13 opcode values from LWeb.
- Never allocate RP-13E profile/service values from LWeb; propose changes in the RP-13E repository and preserve its authority.
- A project-local assignment does not imply global uniqueness or external registration.
- Unknown identifiers fail closed or return an explicit unsupported result; never guess semantics.
- Keep separate registries for namespaces, table families, schema/template IDs, adapter IDs and operation names.
- Record reserved ranges and experimental assignments.

## Initial status

No LWeb global numeric assignments are frozen by this file. Names below are conceptual operation labels, not wire opcodes:
- IDENTIFY
- DISCOVER
- RESOLVE
- DESCRIBE
- READ
- UPDATE
- OBSERVE
- RELATE
- VERIFY

The RP-13E source registry is vendored at `references/rp13e/registry/rp13-registry.json` for reference. Its contents remain governed by RP-13E. RP-13E Anycast service IDs documented in its source profile are not automatically LWeb IDs.
