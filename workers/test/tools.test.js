import test from "node:test";
import assert from "node:assert/strict";
import { createInitialWorkforce, ToolRegistry, InMemoryWorkerStore } from "../src/index.js";

test("ToolRegistry enforces each tool's required capability", async () => {
  const workforce = createInitialWorkforce();
  workforce.registry.startAll();
  const tools = new ToolRegistry();
  tools.register({
    name: "inspect-topology",
    requiredPermission: "topology.read",
    handler: async () => ({ nodes: 3 })
  });
  assert.deepEqual(
    await workforce.registry.get("network").invokeTool(tools, "inspect-topology", {}),
    { nodes: 3 }
  );
  await assert.rejects(
    workforce.registry.get("development").invokeTool(tools, "inspect-topology", {}),
    error => error.code === "LWEB_PERMISSION_DENIED"
  );
});

test("worker state is namespaced by worker identity", async () => {
  const store = new InMemoryWorkerStore();
  const workforce = createInitialWorkforce({ store });
  const [oscar, development] = workforce.workers;
  await oscar.setState("queue", [{ id: "task-1" }]);
  assert.deepEqual(await oscar.getState("queue"), [{ id: "task-1" }]);
  assert.equal(await development.getState("queue"), undefined);
  const value = await oscar.getState("queue");
  value[0].id = "mutated";
  assert.equal((await oscar.getState("queue"))[0].id, "task-1");
});
