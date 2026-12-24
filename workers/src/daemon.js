import { EventEmitter } from "node:events";

export const DAEMON_STATES = Object.freeze(["unconfigured", "registered", "running", "stopped", "faulted"]);

export class LWebDaemon extends EventEmitter {
  constructor({ id, name, ownerWorkerId = null, loop = null, handler = null, metadata = {} }) {
    super();
    if (typeof id !== "string" || !id) throw new TypeError("daemon id is required");
    if (typeof name !== "string" || !name) throw new TypeError("daemon name is required");
    if (loop !== null && typeof loop !== "string") throw new TypeError("loop must be a string or null");
    if (handler !== null && typeof handler !== "function") throw new TypeError("handler must be a function or null");
    this.id = id;
    this.name = name;
    this.ownerWorkerId = ownerWorkerId;
    this.loop = loop;
    this.handler = handler;
    this.metadata = Object.freeze({ ...metadata });
    this.state = handler ? "registered" : "unconfigured";
    this.lastRunAt = null;
    this.lastResult = undefined;
    this.lastError = null;
  }

  configure({ ownerWorkerId = this.ownerWorkerId, loop, handler, metadata = this.metadata }) {
    if (typeof handler !== "function") throw new TypeError("daemon loop handler is required");
    if (loop !== undefined && loop !== null && typeof loop !== "string") {
      throw new TypeError("loop must be a string or null");
    }
    if (this.state === "running") throw new Error("stop daemon before reconfiguration");
    this.ownerWorkerId = ownerWorkerId;
    this.loop = loop ?? null;
    this.handler = handler;
    this.metadata = Object.freeze({ ...metadata });
    this.state = "registered";
    this.lastError = null;
    this.emit("configured", { daemonId: this.id });
    return this;
  }

  start() {
    if (!this.handler) throw new Error(`daemon "${this.id}" has no loop handler configured`);
    this.state = "running";
    this.emit("started", { daemonId: this.id });
    return this;
  }

  stop() {
    this.state = this.handler ? "stopped" : "unconfigured";
    this.emit("stopped", { daemonId: this.id });
  }

  async runOnce(input = undefined) {
    if (this.state !== "running") throw new Error(`daemon "${this.id}" is not running`);
    if (!this.handler) throw new Error(`daemon "${this.id}" has no loop handler configured`);
    try {
      const result = await this.handler(input, Object.freeze({
        id: this.id, name: this.name, ownerWorkerId: this.ownerWorkerId, loop: this.loop
      }));
      this.lastRunAt = Date.now();
      this.lastResult = result;
      this.lastError = null;
      this.emit("cycle-complete", { daemonId: this.id, result, at: this.lastRunAt });
      return result;
    } catch (error) {
      this.lastError = error;
      this.state = "faulted";
      this.emit("fault", { daemonId: this.id, error });
      throw error;
    }
  }
}

/** Ten independent daemon identities; worker ownership is optional, never one-to-one by default. */
export class DaemonRegistry extends EventEmitter {
  constructor({ capacity = 10 } = {}) {
    super();
    if (!Number.isInteger(capacity) || capacity < 1) throw new TypeError("capacity must be a positive integer");
    this.capacity = capacity;
    this.daemons = new Map();
  }

  register(daemon) {
    if (!(daemon instanceof LWebDaemon)) throw new TypeError("register expects an LWebDaemon");
    if (this.daemons.has(daemon.id)) throw new Error(`daemon "${daemon.id}" is already registered`);
    if (this.daemons.size >= this.capacity) throw new Error("daemon registry capacity reached");
    this.daemons.set(daemon.id, daemon);
    this.emit("registered", daemon);
    return daemon;
  }

  get(id) {
    return this.daemons.get(id) ?? null;
  }

  configure(id, config) {
    const daemon = this.get(id);
    if (!daemon) throw new Error(`unknown daemon "${id}"`);
    return daemon.configure(config);
  }

  list() {
    return [...this.daemons.values()].map(daemon => ({
      id: daemon.id, name: daemon.name, ownerWorkerId: daemon.ownerWorkerId,
      loop: daemon.loop, state: daemon.state, configured: Boolean(daemon.handler),
      lastRunAt: daemon.lastRunAt
    }));
  }

  start(id) {
    const daemon = this.get(id);
    if (!daemon) throw new Error(`unknown daemon "${id}"`);
    return daemon.start();
  }

  stop(id) {
    const daemon = this.get(id);
    if (!daemon) throw new Error(`unknown daemon "${id}"`);
    daemon.stop();
  }

  get vacantSlots() {
    return this.capacity - this.daemons.size;
  }

  get unconfiguredSlots() {
    return [...this.daemons.values()].filter(daemon => !daemon.handler).length;
  }
}
