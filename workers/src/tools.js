import { assertPermission } from "./permissions.js";

export class ToolRegistry {
  constructor() {
    this.tools = new Map();
  }

  register({ name, description = "", requiredPermission, handler }) {
    if (typeof name !== "string" || !name) throw new TypeError("tool name is required");
    if (typeof requiredPermission !== "string" || !requiredPermission) {
      throw new TypeError("tool requiredPermission is required");
    }
    if (typeof handler !== "function") throw new TypeError("tool handler is required");
    if (this.tools.has(name)) throw new Error(`tool "${name}" is already registered`);
    const tool = Object.freeze({ name, description, requiredPermission, handler });
    this.tools.set(name, tool);
    return tool;
  }

  get(name) {
    const tool = this.tools.get(name);
    if (!tool) throw new Error(`unknown tool "${name}"`);
    return tool;
  }

  list() {
    return [...this.tools.values()].map(({ name, description, requiredPermission }) => ({
      name, description, requiredPermission
    }));
  }

  async invoke(worker, name, input) {
    if (!worker || typeof worker.id !== "string") throw new TypeError("worker identity is required");
    const tool = this.get(name);
    assertPermission(worker, tool.requiredPermission);
    return tool.handler(input, Object.freeze({
      id: worker.id, name: worker.name, role: worker.role
    }));
  }
}
