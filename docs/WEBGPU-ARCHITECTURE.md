# LWeb WebGPU architecture

## Purpose

LWeb is the web-facing runtime and presentation shell for multiple independently versioned systems. WebGPU is a local rendering/compute backend inside LWeb; it is not a wire protocol, transport, identity provider, or authorization system.

LWeb must not merge the meanings of the RP13 v1 frame, RP-13E v2 frame, and proposed VCF profile just because they can all be visualized by one GPU. Each protocol adapter owns its own byte parser, version checks, CPU validation, and typed-record packer.

## Runtime flow

```text
WebSocket / Web Serial / WebUSB / local gateway
                    |
                    v
       protocol adapter registry
       (RP13 / RP13E / VCF / R-LINK)
                    |
                    v
    CPU decode + version + bounds validation
       authentication / authorization gates
                    |
                    v
      canonical typed scene/table records
                    |
                    v
       WebGPU resource manager (this repo)
       buffers / textures / samplers / layouts
                    |
          +---------+---------+
          |                   |
          v                   v
     compute pipelines    render pipelines
     resolve / lookup     map / graph / cards
     XOR / range masks    thumbnails / overlays
          |                   |
          +---------+---------+
                    |
                    v
       GPU textures / storage buffers
                    |
                    v
            GPUCanvasContext
                    |
                    v
            LWeb user surface
```

CPU validation is the admission boundary. A GPU result may accelerate lookup or rendering, but it cannot approve a peer, authorize a route, revoke an identity, verify a signature, or change protocol state without the host runtime's decision.

## Core WebGPU objects LWeb needs

| WebGPU object | LWeb role | Current repository examples |
|---|---|---|
| GPUAdapter / GPUDevice | Discover and own local GPU capability | RP13, RP13E, Canoe |
| GPUQueue | Upload and ordered command submission | All three |
| GPUBuffer | Frames, anchors, peer history, fixed tables, graph nodes/edges | RP13 anchors/history; RP13E rows; Canoe VCF graph |
| GPUTexture / GPUTextureView | Map imagery, thumbnails, framebuffer surfaces, integrity layers | Canoe thumbnail array; RP13 scanline surface |
| GPUSampler | Filter map/thumbnail textures | Canoe |
| GPUShaderModule (WGSL) | Versioned compute and render programs | All three |
| GPUBindGroupLayout / GPUBindGroup | Explicit, stable resource binding ABI | RP13 map; Canoe scene |
| GPUPipelineLayout | Bind layouts to shader stages | RP13 map; Canoe scene |
| GPUComputePipeline | Resolve pointers, XOR rows, table lookup, range masks | RP13 and RP13E |
| GPURenderPipeline | Map markers, scanline display, resource graph, cards | RP13 and Canoe |
| GPUCommandEncoder | Record ordered compute and render passes | All three |
| GPUComputePassEncoder / GPURenderPassEncoder | Dispatch workgroups and draw instances | All three |
| GPUCommandBuffer | Submit a completed frame's work | All three |
| GPUCanvasContext | Present the final GPU surface | RP13, RP13E demo, Canoe |
| GPUQuerySet | Optional timestamp/performance measurements | Exposed by LWeb manager; not yet wired into dashboards |

## The missing LWeb layer

RP13 already demonstrates most of the basic device/queue/buffer/compute/render/canvas lifecycle. Canoe adds texture arrays, samplers, graph records, and thumbnail cards. RP13E adds digest-first table upload, fixed-row lookup, and range-mask compute.

LWeb's job is to make those capabilities reusable and govern them consistently:

1. Protocol adapter registry — register a protocol ID and version; keep RP13, RP13E, VCF, and R-LINK distinct.
2. Typed scene ABI — common display records for points, edges, resource cards, thumbnail layer IDs, geographic positions, and integrity states.
3. Resource registry and memory budget — stable resource IDs, byte accounting, cleanup, and bounded allocations.
4. Pipeline registry — version WGSL modules and their bind-group layouts together; reject incompatible ABI versions.
5. Texture manager — raster map tiles, local thumbnails, and integrity/status textures with explicit cache policies.
6. Transport bridge — binary WebSocket, supported Web Serial, WebUSB/native companion, and authorized gateway adapters.
7. Lifecycle manager — device loss, adapter absence, cancellation, buffer recreation, and CPU fallback.
8. Telemetry — dispatch counts, queue time, GPU timestamps where supported, memory use, and fallback reason.
9. Offline resource store — OPFS/IndexedDB/service-worker storage and digest manifests; storage and integrity checks remain CPU-side.
10. Policy boundary — no raw untrusted frame reaches a shader before CPU validation; no GPU output is treated as authorization.

## Versioning rule

Do not version browser objects. Version the application-owned contracts:
- protocol adapter ID and version;
- table schema ID and version;
- scene record ABI version;
- bind-group layout version;
- WGSL module/pipeline version;
- texture format and dimensions;
- resource manifest version.

A pipeline may only bind buffers/textures produced for the exact compatible ABI version. Keep a CPU implementation for every correctness-sensitive compute operation.

## Current LWeb implementation — verified scope

The current root page performs one real WebGPU rendering operation when the browser exposes WebGPU:

1. Requests a GPU adapter with the `high-performance` preference and then requests a GPU device. This preference is advisory; the browser chooses the adapter, which may be integrated or software-backed. Adapter details and fallback status are reported only when the browser exposes them.
2. Creates a WGSL vertex and fragment shader module.
3. Checks shader compilation messages.
4. Creates a render pipeline asynchronously (so pipeline validation failures reject).
5. Acquires/configures a GPUCanvasContext.
6. Encodes a render pass, draws three vertices, finishes a command buffer, and submits it to the device queue.

That is genuine GPU execution. It is only a static gradient-triangle capability probe. It is **not** evidence that LWeb currently accelerates graph routing, content-addressed resolution, geographic queries, protocol parsing, or any other L-Web workload. The current page does not dispatch a compute shader.

The shared manager in webgpu/lweb-gpu-runtime.js provides:
- adapter/device initialization and explicit CPU-only fallback;
- versioned CPU protocol-adapter registration and bounded decode/pack output;
- SHA-256 verification before a byte buffer is uploaded;
- resource IDs, logical memory accounting, and buffer/texture dimension checks;
- shader, bind-group, layout, compute/render pipeline, query-set, and command-encoder creation;
- asynchronous compute/render pipeline creation APIs;
- command submission, resource destruction, and device-loss invalidation.

Important limits:
- The resource manager exposes compute-pipeline and command-encoder APIs, but the repository's page does not yet create or dispatch a compute pipeline. Requesting `high-performance` does not guarantee a discrete or even hardware-backed adapter; browser policy controls the actual adapter.
- CPU protocol validation remains authoritative. The GPU is not an identity, signature, authorization, or routing-policy authority.
- The reported memory budget is logical resource accounting, not measured physical VRAM. Texture estimates use base-level dimensions and known/supplied bytes per pixel; driver allocation granularity, implementation overhead, and physical residency are not observable through this counter.
- Resource creation, pipeline compilation, queue submission, and actual execution still require browser/device conformance testing. A successful JavaScript call alone does not prove a shader produced the intended result.
- On device loss, tracked handles are invalidated and the application must rebuild disposable GPU state from verified host-side records. Reinitialization deliberately discards old GPU resources.

This is a real WebGPU foundation and a small real rendering probe, not yet a GPU-accelerated LWeb application or a production-ready compute runtime.

## Security and deployment

WebGPU and Web Crypto require a secure context (localhost is generally treated as secure). A browser page served over HTTPS cannot connect to an insecure ws:// endpoint; use WSS with a trusted certificate. A local unauthenticated WebSocket should remain on a trusted LAN and must not be exposed publicly. Transport security does not replace protocol-level identity and authorization.
