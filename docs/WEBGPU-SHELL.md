# LWeb WebGPU shell

The root `index.html` is a standalone WebGPU rendering capability probe.

When WebGPU is available, the page requests a real adapter and device, compiles a small WGSL vertex/fragment shader, creates a render pipeline, encodes a render pass, draws a three-vertex triangle, and submits the command buffer to the GPU queue. This is actual GPU rendering, not a CSS or Canvas 2D imitation.

The output is intentionally only a static gradient. It does not run an L-Web graph, topology, content-resolution, cryptographic, or routing workload. The page does not dispatch compute shaders.

If WebGPU is unavailable or initialization/render-pipeline creation fails, the page displays a separate Canvas 2D fallback surface and reports the fallback state. The fallback is not represented as GPU execution.

The page does not connect to RP13, Venice Bridge, a gateway, or any network service. It does not enroll peers, authenticate users, or indicate that transport services are ready.

Serve over localhost or HTTPS for consistent secure-context behavior. Device and browser conformance, physical GPU execution, and performance have not been certified by this repository's unit tests.
