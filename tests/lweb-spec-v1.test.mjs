import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  LWebSpecError,
  canonicalAnchorsBytes,
  canonicalStatesBytes,\n  crc32Ieee,
  decodeWireFragment,
  encodeWireFragment,
  resolveCanoeRoute,
  resolveReference
} from "../src/lweb-spec-v1.js";

const root = new URL("../", import.meta.url);
const fixture = JSON.parse(readFileSync(new URL("fixtures/lweb-spec-v1.json", root), "utf8"));

test("anchor bytes match the literal shared fixture before fingerprints", () => {
  const c = fixture.cartridge;
  const actual = canonicalAnchorsBytes(c.anchors);
  const expected = new TextEncoder().encode(c.anchors_utf8);
  assert.deepEqual(actual, expected);
  assert.equal(actual.length, c.anchors_byte_length);
  const digest = createHash("sha256").update(actual).digest("hex");
  assert.equal(digest, c.anchors_sha256);
  assert.equal(digest.slice(0, 8), c.table_hash_u32_be);
});

test("state bytes match the literal shared fixture before CRC", () => {
  const c = fixture.cartridge;
  const actual = canonicalStatesBytes(c.states);
  const expected = new TextEncoder().encode(c.states_utf8);
  assert.deepEqual(actual, expected);
  assert.equal(actual.length, c.states_byte_length);
  assert.equal(crc32Ieee(actual).toString(16).padStart(8, "0"), c.states_crc32_ieee);
});

test("anchor input order is normalized by numeric ID", () => {
  assert.deepEqual(
    canonicalAnchorsBytes([...fixture.cartridge.anchors].reverse()),
    new TextEncoder().encode(fixture.cartridge.anchors_utf8)
  );
});

test("state IDs are sorted numerically, not lexicographically", () => {
  const actual = new TextDecoder().decode(canonicalStatesBytes({ "10": "ten", "2": "two", "1": "one" }));
  assert.equal(actual, '{"1":"one","2":"two","10":"ten"}');
});

test("compiler rejects duplicate IDs, unknown keys, wrong types, and invalid state keys", () => {
  const anchors = fixture.cartridge.anchors;
  assert.throws(() => canonicalAnchorsBytes([...anchors, { ...anchors[0] }]), /unique/);
  assert.throws(() => canonicalAnchorsBytes([{ ...anchors[0], extra: 1 }]), /exactly/);
  assert.throws(() => canonicalAnchorsBytes([{ ...anchors[0], lat_e7: true }]), /safe integer/);
  assert.throws(() => canonicalStatesBytes({ "01": "bad" }), /canonical/);
  assert.throws(() => canonicalStatesBytes({ "0": 7 }), /strings/);
});

test("canonical URI and local alias positive vectors", () => {
  for (const vector of fixture.address_vectors.valid) {
    assert.deepEqual(resolveReference(vector.input, fixture.registry), vector.expected, vector.input);
  }
});

test("canonical URI and local alias negative vectors return typed errors", () => {
  for (const vector of fixture.address_vectors.invalid) {
    assert.throws(
      () => resolveReference(vector.input, fixture.registry),
      error => error instanceof LWebSpecError && error.code === vector.error,
      vector.input
    );
  }
});

test("Canoe #lweb route is parsed separately from #x256 wire fragments", () => {
  for (const vector of fixture.address_vectors.canoe_route_valid) {
    assert.deepEqual(resolveCanoeRoute(vector.input, fixture.registry), vector.expected);
  }
  for (const vector of fixture.address_vectors.canoe_route_invalid) {
    assert.throws(
      () => resolveCanoeRoute(vector.input, fixture.registry),
      error => error instanceof LWebSpecError && error.code === vector.error
    );
  }
});

test("#x256 canonical 19-byte Base64URL vector round-trips", () => {
  const vector = fixture.wire_vectors.valid;
  const frame = decodeWireFragment(vector.fragment);
  assert.equal(Buffer.from(frame).toString("hex"), vector.frame_hex);
  assert.equal(frame.length, vector.frame_byte_length);
  assert.equal(encodeWireFragment(frame), vector.fragment);
});

test("#x256 rejects noncanonical trailing bits, wrong length, and namespace mixups", () => {
  for (const vector of fixture.wire_vectors.invalid) {
    assert.throws(
      () => decodeWireFragment(vector.fragment),
      error => error instanceof LWebSpecError && error.code === vector.error,
      vector.fragment
    );
  }
});
