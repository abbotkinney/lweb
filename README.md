# LWeb

LWeb is the web-facing runtime and presentation shell for RP13, RP-13E, VCF/Canoe, and future R-LINK adapters. The website is a read-only network console; protocol validation and trust decisions remain in the services and adapters.

## Website

- Local development: `npm install && npm run dev`
- Static production build: `npm run build`
- Preview: `npm run preview`
- Type checking: `npm run typecheck`
- Existing WebGPU runtime tests: `npm run test:webgpu-runtime`

The site imports the TypeScript Graph client from [RP13 `sdk/typescript`](https://github.com/abbotkinney/RP13/tree/main/sdk/typescript), vendored under `vendor/lweb-graph`. The upstream SDK uses `graphql-ws` for GraphQL-over-WebSocket subscriptions.

## Graph gateway configuration

Copy `.env.example` to `.env.local` and configure:

- `VITE_LWEB_GRAPH_HTTP_URL` — GraphQL HTTP endpoint. Required for discovery and topology.
- `VITE_LWEB_GRAPH_WEBSOCKET_URL` — optional GraphQL WebSocket endpoint using `graphql-transport-ws`.
- `VITE_LWEB_GRAPH_EVENTS_NAMESPACE` and `VITE_LWEB_GRAPH_EVENTS_NAME` — optional topic to subscribe to when WebSocket is configured.

Only configure endpoints that belong to the deployed L-Web Graph gateway and use HTTPS/WSS in production. Every `VITE_*` value is public browser data. Never put private keys, issuer secrets, or long-lived bearer tokens in these variables.

**Authentication is not implemented in this website yet.** The current page does not obtain a user credential or supply authorization headers to the SDK. Do not expose a private or write-capable GraphQL gateway to the public internet through this frontend until a browser-safe authentication and authorization design is implemented and reviewed.

The page shows an explicit unconfigured/disconnected state when no endpoint exists. It does not generate sample nodes or demo traffic. A responding GraphQL gateway does not by itself prove that any remote peers are connected.

## Hosting status

A production deployment is intentionally not configured in this change. The RP13 Graph runtime currently provides an in-process GraphQL schema and a separate authenticated publisher ingress, not a public browser-facing GraphQL HTTP/WebSocket server. Deploying this UI before that gateway and its browser authentication boundary exist would produce a disconnected shell, not an operational L-Web network.

The website's static hosting provider and public domain remain to be selected after the gateway's deployment and security requirements are established.

## WebGPU foundation

- [Shared GPU resource manager](webgpu/lweb-gpu-runtime.js)
- [Architecture and WebGPU object inventory](docs/WEBGPU-ARCHITECTURE.md)
- [Object integration map and remaining work](docs/WEBGPU-OBJECT-MAP.md)
- [Common point/edge scene ABI v1](webgpu/SCENE-ABI-V1.md)

## Scope and security boundary

This repository is a website shell and GPU resource foundation, not a complete unified LWeb product. The GraphQL HTTP/WebSocket server is not present in this repository. The RP13 Graph runtime's in-process schema and authenticated publisher ingress are not a public browser-facing GraphQL gateway.

LSI-1 remains a draft specification. Its parser, directory, dispatcher, adapters, and conformance suite are not claimed to exist here.
