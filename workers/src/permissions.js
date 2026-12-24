export const PERMISSIONS = Object.freeze({
  WORKER_MANAGE: "workers.manage",
  DAEMON_MANAGE: "daemons.manage",
  API_DEVELOP: "api.develop",
  RESEARCH_CREATE: "research.create",
  RESEARCH_READ: "research.read",
  ORGANIZATION_READ: "organization.read",
  ORGANIZATION_WRITE: "organization.write",
  TASKS_EXECUTE: "tasks.execute",
  CODE_READ: "code.read",
  CODE_PROPOSE: "code.propose",
  TESTS_RUN: "tests.run",
  TOPOLOGY_READ: "topology.read",
  NETWORK_INSPECT: "network.inspect",
  NETWORK_PROPOSE: "network.propose",
  PROTOCOL_READ: "protocol.read",
  PROTOCOL_PROPOSE: "protocol.propose",
  COMMUNICATIONS_DRAFT: "communications.draft"
});

export function normalizePermissions(values = []) {
  if (!Array.isArray(values)) throw new TypeError("permissions must be an array");
  const result = [...new Set(values)];
  for (const permission of result) {
    if (typeof permission !== "string" || !permission.trim()) {
      throw new TypeError("each permission must be a non-empty string");
    }
  }
  return Object.freeze(result);
}

export function hasPermission(worker, permission) {
  return Array.isArray(worker?.permissions) && worker.permissions.includes(permission);
}

export function assertPermission(worker, permission) {
  if (!hasPermission(worker, permission)) {
    const id = worker?.id ?? "unknown";
    const error = new Error(`worker "${id}" lacks permission "${permission}"`);
    error.code = "LWEB_PERMISSION_DENIED";
    throw error;
  }
}
