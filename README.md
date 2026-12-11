# LWeb

LWeb is the web-facing runtime and presentation shell for the RP13, RP-13E, VCF/Canoe, and future R-LINK adapters. It keeps each protocol's wire semantics and CPU trust gates separate while providing a shared GPU resource/device layer.

## WebGPU foundation

- [Architecture and WebGPU object inventory](docs/WEBGPU-ARCHITECTURE.md)
- [Object integration map and remaining work](docs/WEBGPU-OBJECT-MAP.md)
- [Common point/edge scene ABI v1](webgpu/SCENE-ABI-V1.md)
- [Shared GPU resource manager](webgpu/lweb-gpu-runtime.js)
- [LWeb shell](index.html)

The resource manager provides device lifecycle, protocol-adapter registration, digest-verified uploads, bounded resource allocation, buffers, textures, samplers, shader modules, bind groups/layouts, pipelines, command submission, query-set creation, and cleanup.

## Scope boundary

This is the LWeb GPU foundation, not a complete unified LWeb product. RP13, RP-13E, and Canoe still have separate protocol adapters and CPU validators. Offline resource storage, full transport registration, common pipeline registry, GPU telemetry dashboards, and complete protocol integration remain future milestones.


## R-LINK read-only integration

The LWeb index mounts a read-only R-LINK node/transport panel. It consumes only the same-origin snapshot and SSE endpoints through `/rlink`; see [the integration contract](docs/LWEB13-RLINK-READONLY-PANEL.md). It does not alter the GPU runtime, RP13 WebSocket/data path, enrollment state, or radio authority. The same-origin reverse proxy is a separate deployment requirement.
