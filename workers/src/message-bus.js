import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";

const MESSAGE_TYPES = new Set([
  "task", "result", "research", "status",
  "organizational-update", "request"
]);

export function createWorkerMessage({
  from, to, type, subject, payload,
  correlationId = null, id = randomUUID(), createdAt = Date.now()
}) {
  if (typeof from !== "string" || !from) throw new TypeError("message.from is required");
  if (typeof to !== "string" || !to) throw new TypeError("message.to is required");
  if (!MESSAGE_TYPES.has(type)) throw new TypeError("unsupported worker message type");
  if (typeof subject !== "string" || !subject) throw new TypeError("message.subject is required");
  return Object.freeze({ id, from, to, type, subject, payload, createdAt, correlationId });
}

/**
 * Process-local delivery only. This bus does not persist, authenticate, or
 * deliver messages across processes. A transport adapter must provide that.
 */
export class WorkerMessageBus extends EventEmitter {
  publish(message) {
    if (!message || !MESSAGE_TYPES.has(message.type) ||
        typeof message.from !== "string" || typeof message.to !== "string") {
      throw new TypeError("invalid worker message");
    }
    this.emit("message", message);
    this.emit(`message:${message.to}`, message);
    return message;
  }

  subscribe(workerId, handler) {
    if (typeof workerId !== "string" || !workerId || typeof handler !== "function") {
      throw new TypeError("workerId and handler are required");
    }
    const event = `message:${workerId}`;
    this.on(event, handler);
    return () => this.off(event, handler);
  }
}
