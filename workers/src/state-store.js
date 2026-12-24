/**
 * Small process-local reference store. Replace with a durable adapter for
 * persistence; values are structured-cloned on write/read to avoid shared
 * mutable references.
 */
export class InMemoryWorkerStore {
  constructor() {
    this.namespaces = new Map();
  }

  async get(workerId, key) {
    const value = this.namespaces.get(workerId)?.get(key);
    return value === undefined ? undefined : structuredClone(value);
  }

  async set(workerId, key, value) {
    if (typeof workerId !== "string" || !workerId || typeof key !== "string" || !key) {
      throw new TypeError("workerId and key are required");
    }
    let namespace = this.namespaces.get(workerId);
    if (!namespace) {
      namespace = new Map();
      this.namespaces.set(workerId, namespace);
    }
    namespace.set(key, structuredClone(value));
  }

  async delete(workerId, key) {
    return this.namespaces.get(workerId)?.delete(key) ?? false;
  }

  async list(workerId) {
    return [...(this.namespaces.get(workerId)?.keys() ?? [])];
  }
}
