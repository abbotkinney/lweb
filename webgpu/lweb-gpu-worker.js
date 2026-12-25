import { LWebGPUContext } from "./lweb-gpu-runtime.js";
import { runAffineWorkload } from "./lweb-gpu-compute.js";

const runtime = new LWebGPUContext({
  onStatus: message => postMessage({ type: "runtime-status", message, report: runtime.report() })
});
let initialized = false;
let activeJob = false;
let stopped = false;

function status(state, extra = {}) {
  postMessage({ type: "status", state, report: runtime.report(), ...extra });
}

async function initialize() {
  if (stopped) throw new Error("Worker has been stopped");
  let gpuReady = false;
  let initializationError = null;
  try {
    gpuReady = await runtime.init();
  } catch (error) {
    initializationError = error?.message || String(error);
  }
  initialized = true;
  status(gpuReady ? "ready" : "cpu-only", {
    gpuReady,
    initializationError,
    capabilities: {
      adapterInfo: runtime.adapterInfo,
      isFallbackAdapter: runtime.isFallbackAdapter,
      features: runtime.device ? [...runtime.device.features] : [],
      limits: runtime.device ? {
        maxBufferSize: runtime.device.limits.maxBufferSize,
        maxStorageBufferBindingSize: runtime.device.limits.maxStorageBufferBindingSize,
        maxComputeWorkgroupsPerDimension: runtime.device.limits.maxComputeWorkgroupsPerDimension
      } : null
    },
    telemetry: { utilization: null, temperatureC: null, physicalMemoryBytes: null }
  });
}

async function run(message) {
  if (!initialized) throw new Error("Worker must be initialized before submitting work");
  if (activeJob) throw new Error("Worker is busy; concurrent jobs are not accepted");
  if (stopped) throw new Error("Worker has been stopped");
  if (typeof message.jobId !== "string" || !message.jobId || message.jobId.length > 128) {
    throw new TypeError("jobId must be a non-empty string of at most 128 characters");
  }
  if (!(message.values instanceof Float32Array)) throw new TypeError("values must be sent as a Float32Array");
  activeJob = true;
  status("busy", { jobId: message.jobId });
  try {
    const result = await runAffineWorkload({
      runtime,
      values: message.values,
      scale: message.scale ?? 2,
      bias: message.bias ?? 1,
      backend: message.backend ?? "auto",
      onStatus: detail => status(detail.state, { jobId: message.jobId, detail })
    });
    postMessage({
      type: "job-result",
      jobId: message.jobId,
      backend: result.backend,
      correctness: result.correctness,
      compared: result.compared,
      mismatches: result.mismatches ?? 0,
      maxAbsoluteError: result.maxAbsoluteError ?? 0,
      output: result.output
    }, [result.output.buffer]);
    status("ready", { completedJobId: message.jobId });
  } catch (error) {
    postMessage({ type: "job-error", jobId: message.jobId, error: error?.message || String(error) });
    status("error", { failedJobId: message.jobId });
  } finally {
    activeJob = false;
  }
}

self.onmessage = async event => {
  const message = event.data;
  if (!message || typeof message !== "object") {
    postMessage({ type: "protocol-error", error: "Worker messages must be objects" });
    return;
  }
  try {
    if (message.type === "init") await initialize();
    else if (message.type === "run-affine") await run(message);
    else if (message.type === "shutdown") {
      stopped = true;
      runtime.destroy();
      status("stopped");
      close();
    } else {
      postMessage({ type: "protocol-error", error: "Unknown worker message type" });
    }
  } catch (error) {
    postMessage({ type: "worker-error", error: error?.message || String(error) });
  }
};
