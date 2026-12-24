import test from "node:test";
import assert from "node:assert/strict";
import {
  BINARY_FRAME,
  JSON_FRAME,
  channelName,
  decodeFrame,
  encodeBinaryFrame,
  encodeJsonFrame
} from "../src/protocol.js";

test("channel naming matches the browser channel convention", () => {
  assert.equal(channelName("room one/alpha"), "lweb-roomonealpha");
  assert.equal(channelName("x".repeat(50)), `lweb-${"x".repeat(40)}`);
});

test("JSON frames use the 0x4A prefix and round-trip", () => {
  const value = { t: "msg", id: "m1", text: "hello" };
  const frame = encodeJsonFrame(value);
  assert.equal(frame[0], JSON_FRAME);
  assert.deepEqual(decodeFrame(frame), { kind: "json", value });
});

test("binary frames use the 0x42 prefix and round-trip bytes", () => {
  const payload = new Uint8Array([0, 1, 2, 255]);
  const frame = encodeBinaryFrame(payload);
  assert.equal(frame[0], BINARY_FRAME);
  assert.deepEqual([...decodeFrame(frame).value], [...payload]);
});

test("rejects unknown prefixes, invalid JSON and oversized JSON", () => {
  assert.throws(() => decodeFrame(new Uint8Array([0xff])));
  assert.throws(() => decodeFrame(new Uint8Array([JSON_FRAME, 0xff])));
  assert.throws(() => decodeFrame(encodeJsonFrame({ long: "abcdef" }), { maxJsonBytes: 2 }));
});
