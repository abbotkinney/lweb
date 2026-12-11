# LWeb WebGPU object map and integration checklist

| Object family | Current implementation | LWeb integration work |
|---|---|---|
| Adapter/device/queue | RP13, RP13E, Canoe demos | Centralize in LWebGPUContext; device-loss rebuild |
| Buffers | RP13 frames/anchors/history/framebuffer; RP13E fixed tables; Canoe nodes/edges | Common IDs, memory accounting, pool/reuse |
| Textures/views | Canoe 128×128 thumbnail array; RP13 map/screen canvas surfaces | Map tile texture policy, atlas/layer cache, offline store |
| Samplers | Canoe linear thumbnail sampler | Shared sampler presets and filtering policy |
| WGSL modules | Separate protocol-specific shaders | Version shader source with matching ABI metadata |
| Bind group layouts/groups | RP13 map explicit layout; Canoe scene explicit layout | Registry keyed by layout ABI version |
| Pipeline layouts | RP13/Canoe demos | Pipeline cache and compatibility checks |
| Compute pipelines | RP13 pointer/XOR; RP13E lookup/range mask | Shared dispatch scheduler and CPU-oracle interface |
| Render pipelines | RP13 geographic markers/screen; Canoe graph/cards | Shared scene ABI and compositing conventions |
| Command encoders/passes | Each prototype owns its own frame | Central frame scheduler and pass ordering |
| Query sets | Runtime can create them | Add supported timestamp-query feature detection and telemetry UI |
| Canvas contexts | Each prototype owns canvas setup | Central surface sizing, DPR, resize and fallback |

## LWeb assembly order

1. Stabilize protocol adapter contracts: RP13 v1, RP-13E v2, VCF draft, and R-LINK each decode independently.
2. Stabilize the common scene ABI in SCENE-ABI-V1.md.
3. Move device/resource lifecycle into LWebGPUContext.
4. Add texture/thumbnail and geographic tile managers.
5. Add render graph composition: map base, anchor/peer layer, VCF graph, local resource cards, integrity overlays.
6. Add transport registry for WebSocket, serial, USB companion, and authorized gateway feeds.
7. Add offline object store and trusted manifest loader.
8. Add device-loss recovery and CPU fallback.
9. Add timestamp/performance telemetry after feature detection.
10. Run browser/device conformance and memory/performance tests.

## What RP13 contributes

RP13 is a substantial reference implementation for the receiver-side GPU flow: a validated 13-byte frame queue, shared anchor storage, compute resolution, atomic XOR framebuffer, a GPU peer-history ring, a geographic marker render pass, and a GPU scanline display pass. It also provides a local WebSocket sender and a browser serial reader.

It is not a complete LWeb runtime. It does not provide VCF resource graph semantics, RP-13E table/identity runtime semantics, offline resource storage, a general texture registry, a common pipeline registry, or a complete cross-protocol trust layer.

## What the other repositories contribute

- RP-13E: fixed-width table upload ABI, SHA-256-before-upload, GPU row lookup, range masks, CPU oracle.
- Canoe: VCF wire codec and draft profile, point-first simulator, GPU point/edge scene, texture-array thumbnails and integrity border.
- Oscar-resolve: local reference resolver, budgets, capability gates, fixed-width SHA-256-verified tables, object digest checks, and human-only one-shot approval. Keep it CPU-authoritative.
- LWeb: central shell and common resource/device manager.

This is an integration framework, not a claim that every listed subsystem has already been merged into one running LWeb application.
