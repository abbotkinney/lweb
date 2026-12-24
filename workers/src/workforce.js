import { WorkerMessageBus } from "./message-bus.js";
import { WorkerRegistry } from "./registry.js";
import { LWebWorker } from "./worker.js";
import { PERMISSIONS as P } from "./permissions.js";

export const WORKFORCE_CAPACITY = 10;

/**
 * Only five worker identities have been explicitly established in the
 * available project decisions. The other five positions remain vacant:
 * this factory deliberately does not invent names, authority, or duties.
 */
export const INITIAL_WORKER_PROFILES = Object.freeze([
  {
    id: "oscar",
    name: "Oscar",
    department: "Executive Operations",
    role: "Chief of Labor",
    permissions: [P.WORKER_MANAGE, P.DAEMON_MANAGE, P.API_DEVELOP, P.RESEARCH_CREATE,
      P.RESEARCH_READ, P.ORGANIZATION_READ, P.ORGANIZATION_WRITE, P.TASKS_EXECUTE],
    instructions: "Coordinate the worker organization, develop AI/API capabilities, oversee daemon operations, and organize work and deliverables. Do not claim authority over independent entities."
  },
  {
    id: "development",
    name: "Development Worker",
    department: "Development",
    role: "Build, test, and maintain LWeb",
    permissions: [P.TASKS_EXECUTE, P.CODE_READ, P.CODE_PROPOSE, P.TESTS_RUN, P.RESEARCH_READ, P.ORGANIZATION_READ],
    instructions: "Build, test, review, and maintain LWeb components. Propose changes with evidence; do not merge or approve protected changes."
  },
  {
    id: "network",
    name: "Network Worker",
    department: "Network Administration",
    role: "Node connectivity, availability, and continuity",
    permissions: [P.TASKS_EXECUTE, P.TOPOLOGY_READ, P.NETWORK_INSPECT, P.NETWORK_PROPOSE, P.ORGANIZATION_READ],
    instructions: "Inspect node connectivity, topology, availability, and continuity. Propose network changes; do not apply unapproved routing or security changes."
  },
  {
    id: "protocol",
    name: "Protocol Worker",
    department: "Protocol Organization",
    role: "Specifications, schemas, compatibility, and conformance",
    permissions: [P.TASKS_EXECUTE, P.PROTOCOL_READ, P.PROTOCOL_PROPOSE, P.TESTS_RUN, P.RESEARCH_READ, P.ORGANIZATION_READ],
    instructions: "Maintain protocol specifications, schemas, compatibility analysis, and conformance evidence. Do not silently change wire semantics."
  },
  {
    id: "outreach",
    name: "Research and Outreach Worker",
    department: "Public Relations",
    role: "External research, communications, and contributor engagement",
    permissions: [P.TASKS_EXECUTE, P.RESEARCH_CREATE, P.RESEARCH_READ, P.COMMUNICATIONS_DRAFT, P.ORGANIZATION_READ],
    instructions: "Research external developments, prepare communications, and engage contributors. Draft communications; do not publish or make commitments without approval."
  }
]);

export function createInitialWorkforce({ provider = null, store = null, bus = new WorkerMessageBus(), registry = new WorkerRegistry() } = {}) {
  const workers = INITIAL_WORKER_PROFILES.map(profile => new LWebWorker({
    ...profile, provider, store, bus
  }));
  for (const worker of workers) registry.register(worker);
  return Object.freeze({
    registry,
    bus,
    workers: Object.freeze(workers),
    capacity: WORKFORCE_CAPACITY,
    filledSeats: workers.length,
    vacantSeats: WORKFORCE_CAPACITY - workers.length,
    independentEntities: Object.freeze(["oracle"])
  });
}
