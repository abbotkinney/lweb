# L-Web GPU workers — foundation v1

## Decision

The initial worker contract is JavaScript/TypeScript with WebGPU and WGSL. The worker owns its local GPU device and executes bounded jobs. It reports capability and lifecycle state; it does not claim to report physical GPU utilization, temperature, power, or VRAM residency when the platform does not expose those measurements.

The browser worker is the first supported target in this foundation. A Node.js worker-thread host is a separate adapter target and is not claimed here: Node's WebGPU binding/runtime must be selected, pinned, and qualified before that target is implemented. Native CUDA, ROCm, and Vulkan backends remain future adapters, not hidden assumptions.

## Files

- `webgpu/lweb-gpu-runtime.js`: device, resource, budget, and lifecycle management.
- `webgpu/lweb-gpu-compute.js`: first real compute workload, CPU reference, and output comparison.
- `webgpu/lweb-gpu-worker.js`: browser module-worker message protocol.
- `tests/lweb-gpu-compute.test.mjs`: deterministic CPU-reference and comparison tests.

## Worker protocol

Send one of these messages to a module Worker created from `webgpu/lweb-gpu-worker.js`:

- `{ type: "init" }` — initialize WebGPU and report `ready` or `cpu-only`.
- `{ type: "run-affine", jobId, values: Float32Array, scale?, bias?, backend? }` — run the workload. `backend` is `"auto"`, `"gpu"`, or `"cpu"`; default is `"auto"`. GPU mode fails closed if no GPU device is ready. Auto mode uses the CPU reference if the device is unavailable or device limits are exceeded.
- `{ type: "shutdown" }` — destroy worker-owned GPU resources and stop the worker.

Responses include `status`, `runtime-status`, `job-result`, `job-error`, or `worker-error`. The worker serializes jobs: a second job while one is active is rejected. Job IDs are required and bounded.

## First workload: affine Float32 transform

For each input value, compute:

`output[i] = input[i] * scale + bias`

The WGSL compute shader dispatches 64 invocations per workgroup and bounds-checks the final partial workgroup. Input is uploaded to a storage buffer; output is written to a storage buffer, copied to a map-readable buffer, and read back. The result is compared with an independent CPU Float32 reference before the job is reported as successful.

This workload is intentionally small and generic. It proves an actual compute dispatch and readback path; it is not yet an L-Web routing, location, or pointer-resolution algorithm.

## Status semantics

- `uninitialized / initializing / ready / cpu-only / lost / error / destroyed` describe the local GPU runtime.
- `busy / completed / stopped` describe worker/job lifecycle.
- A `ready` status means a WebGPU device was initialized. It does not mean a GPU job has run.
- A GPU `job-result` is emitted only after command submission, readback, and CPU cross-check.
- `correctness: "cpu-cross-check"` means the GPU output matched the CPU reference within the declared tolerance.
- CPU fallback results are labeled `backend: "cpu"` and `correctness: "cpu-reference"`; they are never presented as GPU work.
- Utilization, temperature, and physical memory telemetry are explicitly null because this WebGPU path does not provide those measurements.

## Resource and trust boundaries

- The worker validates workload shape and finite values before upload.
- Device limits bound storage-buffer size and dispatch dimensions.
- The runtime's resource budget and resource registry own all GPU allocations; per-job resources are destroyed in a finally block.
- GPU output is acceleration output only. It cannot make identity, authorization, signature, or route-policy decisions.
- A device loss invalidates GPU state. The host must reinitialize and reconstruct resources from trusted host-side data.
- The worker currently accepts one job at a time. It does not implement a distributed scheduler, peer discovery, remote job transport, or persistent job queue.

## Verification status and limitations

Node tests cover the CPU reference and result-comparison logic. They do not execute WebGPU. Real shader compilation, dispatch, buffer mapping, browser-worker lifecycle, device loss, and hardware selection require an actual WebGPU-capable browser/device and are not claimed as tested by the Node test suite.

The browser must be in a secure context and support WebGPU. Software/fallback adapters may be selected by the browser. The adapter information is reported only when available. Browser WebGPU does not expose a portable physical-GPU utilization percentage, temperature, power draw, or physical VRAM measurement through this contract.
