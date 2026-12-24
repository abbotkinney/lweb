import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { LWebMeshNode } from "../src/node.js";
import { decodeFrame, encodeJsonFrame } from "../src/protocol.js";

class FakePeer extends EventEmitter {
  sent = [];
  destroyed = false;
  send(frame) { this.sent.push(frame); }
  destroy() { this.destroyed = true; this.emit("close"); }
  receive(value) { this.emit("data", encodeJsonFrame(value)); }
}

test("relays a message once and suppresses duplicate IDs", () => {
  const swarm = new EventEmitter();
  const node = new LWebMeshNode({
    channelId: "test-room",
    identity: { id: "local", name: "Local" },
    swarm
  });
  const source = new FakePeer();
  const target = new FakePeer();
  swarm.emit("connect", source);
  swarm.emit("connect", target);

  const incoming = {
    t: "msg", id: "remote-1", channelId: "test-room",
    fromId: "remote", fromName: "Remote", text: "hello", ts: 1, kind: "text"
  };
  source.receive(incoming);
  source.receive(incoming);

  assert.equal(target.sent.length, 1);
  assert.equal(source.sent.length, 0);
  assert.equal(node.recentMessages().length, 1);
  assert.deepEqual(decodeFrame(target.sent[0]).value, incoming);
  node.close();
});

test("sendText emits the existing message record shape", () => {
  const swarm = new EventEmitter();
  const node = new LWebMeshNode({
    channelId: "test-room",
    identity: { id: "local", name: "Local" },
    swarm
  });
  const peer = new FakePeer();
  swarm.emit("connect", peer);

  const message = node.sendText("hello");
  assert.deepEqual(
    Object.keys(message),
    ["t", "id", "channelId", "fromId", "fromName", "text", "ts", "kind"]
  );
  assert.equal(decodeFrame(peer.sent[0]).value.text, "hello");
  node.close();
});
