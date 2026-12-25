import test from "node:test";
import assert from "node:assert/strict";
import {
  affineCpuReference,
  compareFloat32Results
} from "../webgpu/lweb-gpu-compute.js";

test("CPU reference computes a Float32 affine transform", () => {
  const input = new Float32Array([-2, -0.5, 0, 1, 2.25]);
  const output = affineCpuReference(input, 2, 1);
  assert.deepEqual([...output], [-3, 0, 1, 3, 5.5]);
});

test("CPU reference rounds parameters and results to Float32", () => {
  const input = new Float32Array([1 / 3]);
  const output = affineCpuReference(input, 1 / 3, 1 / 7);
  assert.equal(output[0], Math.fround(Math.fround(input[0] * Math.fround(1 / 3)) + Math.fround(1 / 7)));
});

test("CPU reference rejects invalid input rather than coercing it", () => {
  assert.throws(() => affineCpuReference([1, 2], 2, 1), /Float32Array/);
  assert.throws(() => affineCpuReference(new Float32Array(0), 2, 1), /at least one/);
  assert.throws(() => affineCpuReference(new Float32Array([1, Infinity]), 2, 1), /finite/);
  assert.throws(() => affineCpuReference(new Float32Array([1]), NaN, 1), /finite/);
});

test("result comparison catches mismatches and reports maximum error", () => {
  const expected = new Float32Array([1, 2, 3]);
  const matching = compareFloat32Results(new Float32Array([1, 2.000001, 3]), expected);
  assert.equal(matching.matches, true);
  const mismatch = compareFloat32Results(new Float32Array([1, 2.1, 3]), expected);
  assert.equal(mismatch.matches, false);
  assert.equal(mismatch.mismatches, 1);
  assert.ok(Math.abs(mismatch.maxAbsoluteError - 0.09999990463256836) < 1e-7);
});

test("result comparison rejects incompatible buffers and invalid tolerances", () => {
  assert.throws(() => compareFloat32Results(new Float32Array(1), new Float32Array(2)), /equal length/);
  assert.throws(() => compareFloat32Results(new Float32Array(1), new Float32Array(1), { absoluteTolerance: -1 }), /tolerances/);
});
