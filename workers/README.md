# @lweb/worker-sdk

A Node.js 20+ runtime for LWeb workers and autonomous daemon loops.

## Workforce

The workforce has ten worker seats. The first five operational profiles are the initial activated group: Oscar, Development, Network, Protocol, and Research & Outreach. Five further seats remain available for the next approved workers.

The five accepted worker archetypes are recorded independently: **Worker, Connector, Scholar, Strategist, Steward**. Archetype-to-person and archetype-to-department assignments are intentionally not guessed in this implementation.

| Initial profile | Responsibility |
| --- | --- |
| Oscar | Chief of Labor; worker coordination, AI/API development, daemon operations, organizational records |
| Development | Build, test, and maintain LWeb |
| Network | Node connectivity, topology inspection, availability, continuity |
| Protocol | Specifications, schemas, compatibility, conformance |
| Research & Outreach | External research, communications, contributor engagement |

Oracle is an independent entity, not a worker subordinate to Oscar.

## Daemons

The organization has a separate ten-slot daemon registry. A daemon is an autonomous node/loop with its own identity, lifecycle, optional worker owner, loop label, handler, last-run record, and fault state.

Worker and daemon registries are separate. A daemon may have an owner worker, but the SDK does not impose a one-to-one pairing. Ten daemon slots are available at bootstrap; no specific loop implementations are invented. A daemon only starts when a handler is explicitly configured. The SDK exposes `runOnce()`; a production scheduler/continuous loop driver is a separate adapter.

## Included

- Worker runtime, registry, start/stop, delegated task assignment.
- Capability permissions and a tool registry with per-tool permission checks.
- Addressed in-process worker message bus with correlation IDs.
- Worker-scoped state-store interface and process-local in-memory adapter.
- Independent daemon runtime and ten-slot daemon registry.
- Fault tracking and per-cycle results for daemon handlers.

## Quick start

```js
import {
  createInitialWorkforce, ToolRegistry, LWebDaemon
} from "@lweb/worker-sdk";

const provider = {
  async execute({ worker, instructions, task }) {
    return { workerId: worker.id, accepted: true, task };
  }
};

const org = createInitialWorkforce({ provider });
org.registry.startAll();

org.daemonRegistry.register(new LWebDaemon({
  id: "topology-watch",
  name: "Topology Watch",
  ownerWorkerId: "network",
  loop: "topology-observation",
  handler: async () => ({ observedAt: Date.now() })
}));
org.daemonRegistry.start("topology-watch");
await org.daemonRegistry.get("topology-watch").runOnce();
```

## Boundaries

- No model-provider implementation is bundled; supply an explicit `provider.execute` adapter.
- The message bus is in-process and non-durable; it is not a network transport.
- The in-memory state store is not durable; supply a persistent adapter for restart-safe state.
- No remote authentication, durable queue, or cross-process delivery is included.
- No continuous scheduler is bundled; daemon loop cadence is supplied by a host runtime.
- Permission checks guard SDK tool invocation. External tools must independently enforce authorization for direct access paths.
- Worker output is not automatically trusted, merged, published, or deployed.
- Oracle remains independent.

## Tests

Run `npm test` from this directory.
