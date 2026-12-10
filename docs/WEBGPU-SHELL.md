# LWeb WebGPU shell

The root `index.html` is a minimal, standalone rendering capability probe and visual surface.

- WebGPU is optional and used only to draw a static gradient triangle.
- The page does not connect to RP13, Venice Bridge, a gateway, or any network service.
- It does not enroll peers, authenticate users, or indicate that transport services are ready.
- Browsers without WebGPU use a small Canvas 2D fallback.
- Serve over localhost or HTTPS for consistent secure-context behavior.

This is a rendering foundation only. Future protocol adapters must remain separately versioned and must use the CPU-side validators as their authority.
