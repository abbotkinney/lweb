import test from "node:test";
import assert from "node:assert/strict";
import {
  createInitialWorkforce, WorkerMessageBus, createWorkerMessage,
  LWebWorker, WorkerRegistry
} from "../src/index.js";

test("initial workforce registers the five established identities and reserves five seats", () => {
  const workforce = createInitialWorkforce();
  assert.deepEqual(workforce.workers.map(worker => worker.id),
    ["oscar", "development", "network", "protocol", "outreach"]);
  assert.equal(workforce.capacity, 10);
  assert.equal(workforce.filledSeats, 5);
  assert.equal(workforce.vacantSeats, 5);
  assert.deepEqual(workforce.workerTypes, ["Worker", "Connector", "Scholar", "Strategist", "Steward"]);
  assert.equal(workforce.daemonCapacity, 10);
  assert.equal(workforce.daemonRegistry.capacity, 10);
  assert.equal(workforce.daemonRegistry.vacantSlots, 0);
  assert.equal(workforce.daemonRegistry.unconfiguredSlots, 10);
  assert.equal(workforce.daemonRegistry.list().length, 10);
  assert.equal(workforce.workerRoster.length, 10);
  assert.deepEqual(workforce.workerRoster.slice(0, 5).map(seat => seat.status),
    ["active", "active", "active", "active", "active"]);
  assert.deepEqual(workforce.workerRoster.slice(5).map(seat => seat.status),
    ["unassigned", "unassigned", "unassigned", "unassigned", "unassigned"]);
  assert.deepEqual(workforce.independentEntities, ["oracle"]);
});

test("workers cannot assign tasks without workers.manage", async () => {
  const workforce = createInitialWorkforce({ provider: { execute: async () => "ok" } });
  workforce.registry.startAll();
  await assert.rejects(
    workforce.registry.assign("development", "network", { title: "unauthorized" }),
    error => error.code === "LWEB_PERMISSION_DENIED"
  );
});

test("Oscar can assign a task to a running worker", async () => {
  const provider = { execute: async ({ worker, task }) => ({ workerId: worker.id, task }) };
  const workforce = createInitialWorkforce({ provider });
  workforce.registry.startAll();
  const result = await workforce.registry.assign("oscar", "development", { title: "test task" });
  assert.equal(result.workerId, "development");
  assert.equal(result.task.title, "test task");
});

test("message bus routes addressed messages without changing sender identity", () => {
  const bus = new WorkerMessageBus();
  const registry = new WorkerRegistry();
  const sender = new LWebWorker({ id: "sender", name: "Sender", role: "test", bus });
  const receiver = new LWebWorker({ id: "receiver", name: "Receiver", role: "test", bus });
  registry.register(sender);
  registry.register(receiver);
  receiver.start();
  let received;
  receiver.on("message", message => { received = message; });
  const message = createWorkerMessage({
    from: sender.id, to: receiver.id, type: "request", subject: "status", payload: { ok: true }
  });
  bus.publish(message);
  assert.equal(received.from, "sender");
  assert.equal(received.to, "receiver");
});

test("registry rejects duplicate worker IDs", () => {
  const registry = new WorkerRegistry();
  const worker = new LWebWorker({ id: "same", name: "One", role: "test" });
  registry.register(worker);
  assert.throws(() => registry.register(new LWebWorker({
    id: "same", name: "Two", role: "test"
  })), /already registered/);
});
