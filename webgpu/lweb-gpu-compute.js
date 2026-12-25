import { LWebGPUContext } from "./lweb-gpu-runtime.js";

export const LWEB_AFFINE_SHADER = `
struct Params {
  count: u32,
  scale: f32,
  bias: f32,
  reserved: u32,
}
@group(0) @binding(0) var<storage, read> inputValues: array<f32>;
@group(0) @binding(1) var<storage, read_write> outputValues: array<f32>;
@group(0) @binding(2) var<uniform> params: Params;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let index = gid.x;
  if (index >= params.count) {
    return;
  }
  outputValues[index] = inputValues[index] * params.scale + params.bias;
}
`;

let nextRunId = 0;

function validateWorkload(values, scale, bias) {
  if (!(values instanceof Float32Array)) throw new TypeError("values must be a Float32Array");
  if (values.length === 0) throw new RangeError("values must contain at least one element");
  if (!Number.isFinite(scale) || !Number.isFinite(bias)) throw new TypeError("scale and bias must be finite numbers");
  for (let i = 0; i < values.length; i++) {
    if (!Number.isFinite(values[i])) throw new TypeError("values[" + i + "] must be finite");
  }
}

export function affineCpuReference(values, scale, bias) {
  validateWorkload(values, scale, bias);
  const fScale = Math.fround(scale);
  const fBias = Math.fround(bias);
  const output = new Float32Array(values.length);
  for (let i = 0; i < values.length; i++) {
    output[i] = Math.fround(Math.fround(values[i] * fScale) + fBias);
  }
  return output;
}

export function compareFloat32Results(actual, expected, { absoluteTolerance = 1e-5, relativeTolerance = 1e-5 } = {}) {
  if (!(actual instanceof Float32Array) || !(expected instanceof Float32Array) || actual.length !== expected.length) {
    throw new TypeError("actual and expected must be Float32Arrays of equal length");
  }
  if (!Number.isFinite(absoluteTolerance) || absoluteTolerance < 0 ||
      !Number.isFinite(relativeTolerance) || relativeTolerance < 0) {
    throw new RangeError("comparison tolerances must be finite and non-negative");
  }
  let maxAbsoluteError = 0;
  let mismatches = 0;
  for (let i = 0; i < actual.length; i++) {
    const a = actual[i], e = expected[i];
    const error = Math.abs(a - e);
    if (!Number.isFinite(a) || error > absoluteTolerance + relativeTolerance * Math.abs(e)) mismatches++;
    if (Number.isFinite(error)) maxAbsoluteError = Math.max(maxAbsoluteError, error);
    else maxAbsoluteError = Infinity;
  }
  return { matches: mismatches === 0, mismatches, maxAbsoluteError, compared: actual.length };
}

export async function runAffineWorkload({
  runtime,
  values,
  scale = 2,
  bias = 1,
  backend = "auto",
  onStatus = () => {}
}) {
  if (!(runtime instanceof LWebGPUContext)) throw new TypeError("runtime must be an LWebGPUContext");
  if (!["auto", "gpu", "cpu"].includes(backend)) throw new TypeError("backend must be auto, gpu, or cpu");
  if (typeof onStatus !== "function") throw new TypeError("onStatus must be a function");
  validateWorkload(values, scale, bias);

  const reference = affineCpuReference(values, scale, bias);
  if (backend === "cpu" || runtime.state !== "ready" || !runtime.device) {
    if (backend === "gpu") throw new Error("GPU backend was requested but no WebGPU device is ready");
    onStatus({ state: "completed", backend: "cpu", reason: "WebGPU device unavailable or CPU backend requested" });
    return { backend: "cpu", output: reference, correctness: "cpu-reference", compared: values.length };
  }

  const device = runtime.device;
  const count = values.length;
  const byteLength = count * Float32Array.BYTES_PER_ELEMENT;
  const workgroups = Math.ceil(count / 64);
  const limits = device.limits;
  if (!Number.isSafeInteger(byteLength) ||
      byteLength > limits.maxStorageBufferBindingSize ||
      byteLength > limits.maxBufferSize ||
      workgroups > limits.maxComputeWorkgroupsPerDimension) {
    if (backend === "gpu") throw new RangeError("Workload exceeds this GPU device's binding, buffer, or dispatch limits");
    onStatus({ state: "completed", backend: "cpu", reason: "Workload exceeds GPU device limits" });
    return { backend: "cpu", output: reference, correctness: "cpu-reference", compared: count };
  }

  const runId = ++nextRunId;
  const prefix = "affine-" + runId + "-";
  const ids = ["input", "output", "readback", "params", "shader", "pipeline", "bind-group"];
  const created = [];
  const makeBuffer = (id, size, usage) => {
    const fullId = prefix + id;
    const buffer = runtime.createBuffer({ id: fullId, size, usage });
    created.push(fullId);
    return buffer;
  };

  try {
    onStatus({ state: "busy", backend: "gpu", count, workgroups });
    const input = makeBuffer("input", byteLength, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);
    const output = makeBuffer("output", byteLength, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC);
    const readback = makeBuffer("readback", byteLength, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST);
    const params = makeBuffer("params", 16, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST);
    device.queue.writeBuffer(input, 0, values);
    const parameterBytes = new ArrayBuffer(16);
    const view = new DataView(parameterBytes);
    view.setUint32(0, count, true);
    view.setFloat32(4, scale, true);
    view.setFloat32(8, bias, true);
    view.setUint32(12, 0, true);
    device.queue.writeBuffer(params, 0, parameterBytes);

    const shader = runtime.createShaderModule({ id: prefix + "shader", code: LWEB_AFFINE_SHADER });
    created.push(prefix + "shader");
    const compilation = await shader.getCompilationInfo();
    const shaderErrors = compilation.messages.filter(message => message.type === "error");
    if (shaderErrors.length) throw new Error("WGSL compilation failed: " + shaderErrors.map(message => message.message).join("; "));

    const pipeline = await runtime.createComputePipelineAsync({
      id: prefix + "pipeline",
      layout: "auto",
      compute: { module: shader, entryPoint: "main" }
    });
    created.push(prefix + "pipeline");
    const bindGroup = runtime.createBindGroup({
      id: prefix + "bind-group",
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: input } },
        { binding: 1, resource: { buffer: output } },
        { binding: 2, resource: { buffer: params } }
      ]
    });
    created.push(prefix + "bind-group");

    const encoder = runtime.createCommandEncoder({ label: "L-Web affine compute workload" });
    const pass = encoder.beginComputePass({ label: "L-Web affine compute pass" });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindGroup);
    pass.dispatchWorkgroups(workgroups);
    pass.end();
    encoder.copyBufferToBuffer(output, 0, readback, 0, byteLength);
    await runtime.submitAndCheck(encoder);
    if (runtime.device !== device || runtime.state !== "ready") {
      throw new Error("GPU device changed before compute results could be read");
    }

    await readback.mapAsync(GPUMapMode.READ);
    let actual;
    try {
      actual = new Float32Array(readback.getMappedRange().slice(0));
    } finally {
      readback.unmap();
    }
    const comparison = compareFloat32Results(actual, reference);
    if (!comparison.matches) {
      throw new Error("GPU result failed CPU cross-check (" + comparison.mismatches +
        " mismatches; max absolute error " + comparison.maxAbsoluteError + ")");
    }
    onStatus({ state: "completed", backend: "gpu", count, workgroups, comparison });
    return { backend: "gpu", output: actual, correctness: "cpu-cross-check", ...comparison };
  } catch (error) {
    onStatus({ state: "error", backend: "gpu", message: error?.message || String(error) });
    throw error;
  } finally {
    for (const id of created.reverse()) runtime.destroyResource(id);
  }
}
