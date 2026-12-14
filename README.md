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

The resource manager provides device lifecycle, protocol-adapter registration, digest-verified uploads, bounded resource allocation, buffers, textures, samplers, shader modules, bind groups/layouts, pipelines, command submission, query-set creation, and cleanup.

## Scope boundary

This is the LWeb GPU foundation, not a complete unified LWeb product. RP13, RP-13E, and Canoe still have separate protocol adapters and CPU validators. Offline resource storage, full transport registration, common pipeline registry, GPU telemetry dashboards, and complete protocol integration remain future milestones.

LSI-1 is a proposed service-interface specification; its parser, directory, dispatcher, adapters, and conformance suite are implementation work and are not claimed to exist yet.

## LWeb v1 addressing and cartridge conformance

- [LWeb Addressing and Cartridge Specification v1](docs/lweb-spec-v1.md)
- [Shared canonical UTF-8 fixture and address/wire vectors](fixtures/lweb-spec-v1.json)
- Python reference implementation: `lweb_spec_v1.py`
- JavaScript reference implementation: `src/lweb-spec-v1.js`

Run the JavaScript suites with `npm test`. The LWeb v1 CI workflow also runs
the Python conformance suite and the existing WebGPU runtime regression suite.

