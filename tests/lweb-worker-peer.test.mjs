import test from "node:test";
import assert from "node:assert/strict";
import { decodeFrame, encodeFrame, LWEB_WORKER_PROTOCOL } from "../registry/lweb-worker-peer.js";

test("registry peer frames include the protocol version", () => {
  const encoded = encodeFrame({ type: "hello", sentAtMs: 123 });
  assert.deepEqual(decodeFrame(encoded), { protocol: LWEB_WORKER_PROTOCOL, type: "hello", sentAtMs: 123 });
});

test("registry peer rejects malformed and unsupported frames", () => {
  assert.throws(() => decodeFrame("{}"), /Unsupported peer protocol/);
  assert.throws(() => decodeFrame(new Uint8Array([1, 2])), /text frames/);
  assert.throws(() => decodeFrame("not-json"), SyntaxError);
});

test("registry peer enforces frame size", () => {
  assert.throws(() => encodeFrame({ type: "data", payload: "x".repeat(300_000) }), /exceeds 256 KiB/);
});
