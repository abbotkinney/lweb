# LWeb

LWeb is the web-facing runtime and presentation shell for the RP13, RP-13E, VCF/Canoe, and future R-LINK adapters. It keeps each protocol's wire semantics and CPU trust gates separate while providing a shared GPU resource/device layer.

## Architecture specifications

- [LSI-1 Service Interface](docs/LSI-1-SERVICE-INTERFACE.md) — native service descriptors, discovery/reflection, RPC lifecycle, streaming, adapters, authorization boundaries, and execution receipts.
- [Architecture and WebGPU object inventory](docs/WEBGPU-ARCHITECTURE.md)
- [Object integration map and remaining work](docs/WEBGPU-OBJECT-MAP.md)
- [Common point/edge scene ABI v1](webgpu/SCENE-ABI-V1.md)

## WebGPU foundation

- [Shared GPU resource manager](webgpu/lweb-gpu-runtime.js)
- [LWeb shell](index.html)

The resource manager provides device lifecycle, CPU protocol-adapter registration, SHA-256-verified uploads, bounded resource accounting, buffers, textures, samplers, shader modules, bind groups/layouts, compute/render pipeline creation, command submission, query-set creation, device-loss handling, and cleanup. The root page currently submits one real GPU render pass for a static gradient probe only; it does not yet accelerate an L-Web compute workload. See [the exact WebGPU scope](docs/WEBGPU-ARCHITECTURE.md#current-lweb-implementation--verified-scope).

## Scope boundary

This is the LWeb GPU foundation, not a complete unified LWeb product. RP13, RP-13E, and Canoe still have separate protocol adapters and CPU validators. Offline resource storage, full transport registration, common pipeline registry, GPU telemetry dashboards, and complete protocol integration remain future milestones.

LSI-1 is a proposed service-interface specification; its parser, directory, dispatcher, adapters, and conformance suite are implementation work and are not claimed to exist yet.
