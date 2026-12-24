import { WorkerMessageBus } from "./message-bus.js";
import { WorkerRegistry } from "./registry.js";
import { DaemonRegistry, LWebDaemon } from "./daemon.js";
import { LWebWorker } from "./worker.js";
import { PERMISSIONS as P } from "./permissions.js";

export const WORKFORCE_CAPACITY = 10;
export const DAEMON_CAPACITY = 10;
export const WORKER_TYPES = Object.freeze([
  "Worker", "Connector", "Scholar", "Strategist", "Steward"
]);

/**
 * The first five operational profiles are the initial activated workforce.
 * Worker archetypes are recorded separately from departmental assignments:
 * do not silently equate an archetype with a department or person.
 */
export const INITIAL_WORKER_PROFILES = Object.freeze([
  {
    id: "oscar",
    name: "Oscar",
    department: "Executive Operations",
    role: "Chief of Labor",
    workerType: null,
    permissions: [P.WORKER_MANAGE, P.DAEMON_MANAGE, P.API_DEVELOP, P.RESEARCH_CREATE,
      P.RESEARCH_READ, P.ORGANIZATION_READ, P.ORGANIZATION_WRITE, P.TASKS_EXECUTE],
    instructions: "Coordinate the worker organization, develop AI/API capabilities, oversee daemon operations, and organize work and deliverables. Do not claim authority over independent entities."
  },
  {
    id: "development",
    name: "Development Worker",
    department: "Development",
    role: "Build, test, and maintain LWeb",
    workerType: null,
    permissions: [P.TASKS_EXECUTE, P.CODE_READ, P.CODE_PROPOSE, P.TESTS_RUN, P.RESEARCH_READ, P.ORGANIZATION_READ],
    instructions: "Build, test, review, and maintain LWeb components. Propose changes with evidence; do not merge or approve protected changes."
  },
  {
    id: "network",
    name: "Network Worker",
    department: "Network Administration",
    role: "Node connectivity, availability, and continuity",
    workerType: null,
    permissions: [P.TASKS_EXECUTE, P.TOPOLOGY_READ, P.NETWORK_INSPECT, P.NETWORK_PROPOSE, P.ORGANIZATION_READ],
    instructions: "Inspect node connectivity, topology, availability, and continuity. Propose network changes; do not apply unapproved routing or security changes."
  },
  {
    id: "protocol",
    name: "Protocol Worker",
    department: "Protocol Organization",
    role: "Specifications, schemas, compatibility, and conformance",
    workerType: null,
    permissions: [P.TASKS_EXECUTE, P.PROTOCOL_READ, P.PROTOCOL_PROPOSE, P.TESTS_RUN, P.RESEARCH_READ, P.ORGANIZATION_READ],
    instructions: "Maintain protocol specifications, schemas, compatibility analysis, and conformance evidence. Do not silently change wire semantics."
  },
  {
    id: "outreach",
    name: "Research and Outreach Worker",
    department: "Public Relations",
    role: "External research, communications, and contributor engagement",
    workerType: null,
    permissions: [P.TASKS_EXECUTE, P.RESEARCH_CREATE, P.RESEARCH_READ, P.COMMUNICATIONS_DRAFT, P.ORGANIZATION_READ],
    instructions: "Research external developments, prepare communications, and engage contributors. Draft communications; do not publish or make commitments without approval."
  }
]);

export function createInitialWorkforce({
  provider = null, store = null, bus = new WorkerMessageBus(),
  registry = new WorkerRegistry(), daemonRegistry = new DaemonRegistry({ capacity: DAEMON_CAPACITY })
} = {}) {
  const workers = INITIAL_WORKER_PROFILES.map(profile => new LWebWorker({
    ...profile, provider, store, bus
  }));
  for (const worker of workers) registry.register(worker);
  const workerRoster = Object.freeze(Array.from({ length: WORKFORCE_CAPACITY }, (_, index) => {
    const worker = workers[index] ?? null;
    return Object.freeze({
      seat: index + 1,
      id: worker?.id ?? `worker-${String(index + 1).padStart(2, "0")}`,
      name: worker?.name ?? null,
      status: worker ? "active" : "unassigned"
    });
  }));
  for (let index = 1; index <= DAEMON_CAPACITY; index += 1) {
    const id = `daemon-${String(index).padStart(2, "0")}`;
    daemonRegistry.register(new LWebDaemon({ id, name: `Daemon ${String(index).padStart(2, "0")}` }));
  }
  return Object.freeze({
    registry,
    daemonRegistry,
    bus,
    workers: Object.freeze(workers),
    workerRoster,
    capacity: WORKFORCE_CAPACITY,
    filledSeats: workers.length,
    vacantSeats: WORKFORCE_CAPACITY - workers.length,
    workerTypes: WORKER_TYPES,
    daemonCapacity: DAEMON_CAPACITY,
    daemonRoster: Object.freeze(daemonRegistry.list()),
    independentEntities: Object.freeze(["oracle"])
  });
}
