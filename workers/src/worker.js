import { EventEmitter } from "node:events";
import { assertPermission, normalizePermissions } from "./permissions.js";
import { createWorkerMessage } from "./message-bus.js";

export class LWebWorker extends EventEmitter {
  constructor({ id, name, department, role, workerType = null, permissions = [], instructions = "", provider = null, store = null, bus = null }) {
    super();
    if (typeof id !== "string" || !id) throw new TypeError("worker id is required");
    if (typeof name !== "string" || !name) throw new TypeError("worker name is required");
    if (typeof role !== "string" || !role) throw new TypeError("worker role is required");
    this.id = id;
    this.name = name;
    this.department = department ?? null;
    this.role = role;
    this.workerType = workerType ?? null;
    this.permissions = normalizePermissions(permissions);
    this.instructions = instructions;
    this.provider = provider;
    this.store = store;
    this.bus = bus;
    this.state = "created";
    this._unsubscribe = null;
  }

  start() {
    if (this.state === "running") return this;
    this.state = "running";
    if (this.bus && !this._unsubscribe) {
      this._unsubscribe = this.bus.subscribe(this.id, message => {
        this.emit("message", message);
      });
    }
    this.emit("started", { workerId: this.id });
    return this;
  }

  stop() {
    this._unsubscribe?.();
    this._unsubscribe = null;
    this.state = "stopped";
    this.emit("stopped", { workerId: this.id });
  }

  send({ to, type, subject, payload, correlationId = null }) {
    if (!this.bus) throw new Error("worker has no message bus");
    const message = createWorkerMessage({
      from: this.id, to, type, subject, payload, correlationId
    });
    this.bus.publish(message);
    return message;
  }

  async getState(key) {
    if (!this.store || typeof this.store.get !== "function") {
      throw new Error("worker has no compatible state store");
    }
    return this.store.get(this.id, key);
  }

  async setState(key, value) {
    if (!this.store || typeof this.store.set !== "function") {
      throw new Error("worker has no compatible state store");
    }
    return this.store.set(this.id, key, value);
  }

  async invokeTool(toolRegistry, name, input) {
    if (this.state !== "running") throw new Error(`worker "${this.id}" is not running`);
    if (!toolRegistry || typeof toolRegistry.invoke !== "function") {
      throw new TypeError("a compatible ToolRegistry is required");
    }
    return toolRegistry.invoke(this, name, input);
  }

  async execute(task) {
    if (this.state !== "running") throw new Error(`worker "${this.id}" is not running`);
    assertPermission(this, "tasks.execute");
    if (!this.provider || typeof this.provider.execute !== "function") {
      throw new Error(`worker "${this.id}" has no execution provider configured`);
    }
    const result = await this.provider.execute({
      worker: Object.freeze({
        id: this.id, name: this.name, department: this.department,
        role: this.role, workerType: this.workerType, permissions: this.permissions
      }),
      instructions: this.instructions,
      task
    });
    this.emit("task-complete", { workerId: this.id, result });
    return result;
  }
}
