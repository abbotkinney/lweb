# LWeb common GPU scene ABI v1

**Status:** proposed shared presentation contract for LWeb, RP13, and Canoe. It is not a protocol wire format and does not replace any repository's canonical CPU-side records.

## Invariants

- Scene ABI version is independent of RP13, RP-13E, and VCF protocol versions.
- Every record is explicitly packed by a CPU adapter; arbitrary wire bytes are never cast directly to WGSL structs.
- Integrity status is set only by a CPU verifier/resolver.
- Subject hashes, peer IDs, locators, and authorization claims remain host-side metadata unless a renderer needs a non-authoritative display label.
- GPU buffers are disposable presentation/acceleration state. Rebuild them from verified host records after device loss.

## Node record — 32 bytes

| Byte offset | Type | Field | Meaning |
|---:|---|---|---|
| 0 | f32 | x | normalized clip/world x |
| 4 | f32 | y | normalized clip/world y |
| 8 | f32 | size | radius/half-size in clip units |
| 12 | u32 | integrity | 0 unknown, 1 CPU-verified, 2 CPU-verification-failed |
| 16 | u32 | kind | renderer-defined node class |
| 20 | u32 | texture_layer | 0 means no thumbnail; 1..N texture-array layer |
| 24 | u32 | reserved0 | MUST be zero in ABI v1 |
| 28 | u32 | reserved1 | MUST be zero in ABI v1 |

## Directed edge record — 32 bytes

| Byte offset | Type | Field | Meaning |
|---:|---|---|---|
| 0 | f32 | ax | source x |
| 4 | f32 | ay | source y |
| 8 | f32 | bx | target x |
| 12 | f32 | by | target y |
| 16 | u32 | direction | 0 forward, 1 reverse |
| 20 | u32 | kind | renderer-defined edge class |
| 24 | u32 | reserved0 | MUST be zero in ABI v1 |
| 28 | u32 | reserved1 | MUST be zero in ABI v1 |

Coordinates are normalized for a particular scene transform. Geographic scenes retain authoritative integer E7 coordinates on the CPU and project them to normalized coordinates for display.

## Integrity and thumbnail rules

- 0 = unknown/not checked.
- 1 = verified against an expected cryptographic digest by the CPU resolver.
- 2 = digest mismatch or CPU verification failure.
- A 64-bit VCF subject hash is never an integrity digest.
- A thumbnail may be uploaded only after its source bytes have been verified against a trusted expected digest.
- Texture layer 0 is reserved for no-thumbnail/blank.
- The renderer may tint or outline nodes by integrity state; it must not infer trust from visual appearance.

## Existing adapters

- Canoe's VCFSceneGPU currently uses the same 32-byte node and edge layouts for normalized points, directed references, texture layers, and integrity overlays.
- RP13 currently uses specialized 16-byte resolved-peer records, 8-byte anchor records, and a 720-byte 80×60 XOR framebuffer. A future LWeb adapter can transform its E7 coordinates into the common node ABI without changing RP13 frames.
- RP-13E uses a separate schema-versioned fixed-table ABI for row lookup and range masks. Table records are not scene records.

## GPU bindings

The initial renderer binding layout is:
- binding 0: read-only storage buffer of node records;
- binding 1: read-only storage buffer of directed edge records;
- binding 2: sampled 2D-array thumbnail texture;
- binding 3: filtering sampler.

Future geographic, framebuffer, and resource-card pipelines may use additional versioned layouts. Do not silently extend the v1 layout; create a new layout version and adapter.
