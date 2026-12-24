import test from "node:test";
import assert from "node:assert/strict";
import { DaemonRegistry, LWebDaemon, createInitialWorkforce } from "../src/index.js";

test("daemon registry has ten slots and does not pair daemons to workers", () => {
  const registry = new DaemonRegistry({ capacity: 10 });
  assert.equal(registry.vacantSlots, 10);
  const daemon = new LWebDaemon({
    id: "daemon-01", name: "Daemon 01",
    loop: null, handler: async () => "ok"
  });
  registry.register(daemon);
  assert.equal(registry.vacantSlots, 9);
  assert.equal(registry.get("daemon-01").ownerWorkerId, null);
});

test("daemon runs an explicitly supplied loop handler", async () => {
  const registry = new DaemonRegistry();
  const daemon = registry.register(new LWebDaemon({
    id: "daemon-test", name: "Test daemon", loop: "test-cycle",
    handler: async input => ({ seen: input })
  }));
  await assert.rejects(daemon.runOnce("before-start"), /not running/);
  registry.start("daemon-test");
  assert.deepEqual(await daemon.runOnce("payload"), { seen: "payload" });
  assert.equal(daemon.state, "running");
  assert.equal(typeof daemon.lastRunAt, "number");
});

test("daemon registry enforces capacity and unique identities", () => {
  const registry = new DaemonRegistry({ capacity: 1 });
  registry.register(new LWebDaemon({ id: "one", name: "One", handler: async () => null }));
  assert.throws(() => registry.register(new LWebDaemon({
    id: "one", name: "Duplicate", handler: async () => null
  })), /already registered/);
  assert.throws(() => registry.register(new LWebDaemon({
    id: "two", name: "Overflow", handler: async () => null
  })), /capacity reached/);
});

test("daemon faults stop the loop and preserve the error", async () => {
  const registry = new DaemonRegistry();
  const daemon = registry.register(new LWebDaemon({
    id: "bad", name: "Failing daemon",
    handler: async () => { throw new Error("loop failure"); }
  }));
  daemon.start();
  await assert.rejects(daemon.runOnce(), /loop failure/);
  assert.equal(daemon.state, "faulted");
  assert.equal(daemon.lastError.message, "loop failure");
});

test("bootstrap daemon slots can be configured without changing their identities", () => {
  const org = createInitialWorkforce();
  org.daemonRegistry.configure("daemon-01", {
    ownerWorkerId: "network",
    loop: "topology-watch",
    handler: async () => ({ ok: true })
  });
  const daemon = org.daemonRegistry.get("daemon-01");
  assert.equal(daemon.ownerWorkerId, "network");
  assert.equal(daemon.loop, "topology-watch");
  assert.equal(daemon.state, "registered");
  assert.equal(org.daemonRegistry.unconfiguredSlots, 9);
});
