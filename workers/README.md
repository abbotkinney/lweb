# @lweb/worker-sdk

A Node.js 20+ runtime for permission-scoped LWeb workers.

## Included

- Worker runtime with explicit identity, role, department, provider, state, and permissions.
- Registry for registration, lookup, start/stop, and delegated task assignment.
- Capability checks; workers cannot assign work unless they hold `workers.manage`.
- Process-local addressed message bus with typed messages and correlation IDs.
- Initial workforce profiles for Oscar, Development, Network, Protocol, and Research & Outreach.
- Ten-seat workforce capacity. Five seats are currently vacant because only five identities have been explicitly established in the project record.

## Initial workforce

| ID | Worker | Responsibility |
| --- | --- | --- |
| `oscar` | Oscar | Chief of Labor; worker coordination, AI/API development, daemon operations, organizational records |
| `development` | Development Worker | Build, test, and maintain LWeb |
| `network` | Network Worker | Node connectivity, topology inspection, availability, continuity |
| `protocol` | Protocol Worker | Specifications, schemas, compatibility, conformance |
| `outreach` | Research and Outreach Worker | External research, communications, contributor engagement |

Oracle is an independent entity, not a worker subordinate to Oscar.

The remaining five seats are intentionally not assigned invented identities or permissions. Add their approved profiles to `INITIAL_WORKER_PROFILES` when their names and responsibilities are established.

## Quick start

```js
import { createInitialWorkforce } from "@lweb/worker-sdk";

const provider = {
  async execute({ worker, instructions, task }) {
    // Connect this adapter to the selected model/provider.
    return { workerId: worker.id, accepted: true, task };
  }
};

const workforce = createInitialWorkforce({ provider });
workforce.registry.startAll();

const result = await workforce.registry.assign(
  "oscar",
  "development",
  { title: "Run the LWeb test suite" }
);
```

## Boundaries

- No model-provider implementation is bundled; supply an explicit `provider.execute` adapter.
- The message bus is in-process and non-durable. It is not a network transport.
- There is no remote authentication, durable queue, or cross-process delivery yet.
- Permissions are enforced at the SDK's worker/registry entry points; external tools must independently enforce their own authorization.
- Worker output is not automatically trusted, merged, published, or deployed.
- No Damian loop behavior is specified here; that is a separate design decision.

## Tests

Run `npm test` from this directory.
