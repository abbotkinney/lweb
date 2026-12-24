# LWeb

LWeb is the web-facing runtime and presentation shell for the RP13, RP-13E, VCF/Canoe, and future R-LINK adapters. It keeps each protocol's wire semantics and CPU trust gates separate while providing a shared GPU resource/device layer.

## Current SDK packages

- [LWeb Mesh Node SDK](mesh/README.md) — Node-side Mesh frame handling, peer messaging, deduplication, bounded history, and transport injection.
- [LWeb Worker SDK](workers/README.md) — ten-seat worker roster, ten independent daemon identities, worker runtime, permissions, tool registry, state store, and autonomous loop lifecycle.

The initial workforce activates five profiles; five more worker seats are represented as unassigned. Ten daemon identities are registered as unconfigured slots, ready for their loop handlers. The five accepted worker archetypes are Worker, Connector, Scholar, Strategist, and Steward; their assignment to individual people/departments remains separate from the roster. Oracle remains independent.

These packages are under active development. The Mesh Node SDK does not yet claim live browser SignalHub/WebRTC compatibility. The Worker SDK's message bus and reference state store are process-local; persistent/network adapters and daemon scheduling remain host integrations.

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

This repository contains the LWeb GPU foundation and the SDK packages; it is not yet a complete unified LWeb product. RP13, RP-13E, and other adapters still require their respective integration and validation work. Offline resource storage, full transport registration, common pipeline registry, GPU telemetry dashboards, and complete protocol integration remain future milestones.

LSI-1 is a proposed service-interface specification; its parser, directory, dispatcher, adapters, and conformance suite are implementation work and are not claimed to exist yet.
