import { EventEmitter } from "node:events";
import { assertPermission } from "./permissions.js";

export class WorkerRegistry extends EventEmitter {
  constructor() {
    super();
    this.workers = new Map();
  }

  register(worker) {
    if (!worker || typeof worker.id !== "string" || typeof worker.start !== "function") {
      throw new TypeError("register expects an LWeb worker");
    }
    if (this.workers.has(worker.id)) throw new Error(`worker "${worker.id}" is already registered`);
    this.workers.set(worker.id, worker);
    this.emit("registered", worker);
    return worker;
  }

  get(id) {
    return this.workers.get(id) ?? null;
  }

  list() {
    return [...this.workers.values()].map(worker => ({
      id: worker.id, name: worker.name, department: worker.department,
      role: worker.role, workerType: worker.workerType, state: worker.state,
      permissions: [...worker.permissions]
    }));
  }

  start(id) {
    const worker = this.get(id);
    if (!worker) throw new Error(`unknown worker "${id}"`);
    worker.start();
    return worker;
  }

  startAll() {
    for (const worker of this.workers.values()) worker.start();
    return this.list();
  }

  assign(actorId, workerId, task) {
    const actor = this.get(actorId);
    const worker = this.get(workerId);
    if (!actor) throw new Error(`unknown assigning worker "${actorId}"`);
    if (!worker) throw new Error(`unknown target worker "${workerId}"`);
    assertPermission(actor, "workers.manage");
    if (worker.state !== "running") throw new Error(`target worker "${workerId}" is not running`);
    return worker.execute(task);
  }
}
