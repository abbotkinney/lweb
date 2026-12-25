# LWeb

LWeb is the web-facing runtime and presentation shell for RP13, RP-13E, VCF/Canoe, and future R-LINK adapters. The website is a read-only network console; protocol validation and trust decisions remain in the services and adapters.

## Website

- Local development: `npm install && npm run dev`
- Production build: `npm run build`
- Preview: `npm run preview`
- Runtime tests: `npm run test:webgpu-runtime`

The site uses the canonical TypeScript Graph client vendored from [RP13 `sdk/typescript`](https://github.com/abbotkinney/RP13/tree/main/sdk/typescript). The source is kept under `vendor/lweb-graph`; its upstream package depends on `graphql` and `graphql-ws`.

## Graph gateway configuration

Copy `.env.example` to `.env.local` and configure:

- `VITE_LWEB_GRAPH_HTTP_URL` — GraphQL HTTP endpoint. Required for discovery and topology.
- `VITE_LWEB_GRAPH_WEBSOCKET_URL` — optional GraphQL WebSocket endpoint using `graphql-transport-ws`.
- `VITE_LWEB_GRAPH_EVENTS_NAMESPACE` and `VITE_LWEB_GRAPH_EVENTS_NAME` — optional topic to subscribe to when WebSocket is configured.

Only configure endpoints that belong to the deployed L-Web gateway and use HTTPS/WSS in production. Do not put private keys, issuer secrets, or long-lived bearer tokens in Vite variables: all `VITE_*` values are public browser assets.

The page intentionally shows an unconfigured/disconnected state when no endpoint exists. It does not generate sample peers, simulate events, or claim that a daemon is online. The Graph SDK is a client only; it does not implement the GraphQL server, daemon, peer discovery, or GossipSub.

## Hosting

The `.github/workflows/pages.yml` workflow builds and deploys this site to GitHub Pages after changes reach `main`. The repository Pages deployment must be enabled for GitHub Actions. The expected project URL is `https://abbotkinney.github.io/lweb/` after a successful deployment; this is not a live URL until the deployment job succeeds.

## WebGPU foundation

- [Shared GPU resource manager](webgpu/lweb-gpu-runtime.js)
- [Architecture and WebGPU object inventory](docs/WEBGPU-ARCHITECTURE.md)
- [Object integration map and remaining work](docs/WEBGPU-OBJECT-MAP.md)
- [Common point/edge scene ABI v1](webgpu/SCENE-ABI-V1.md)

## Scope and security boundary

This repository is a website shell and GPU resource foundation, not a complete unified LWeb product. The GraphQL HTTP/WebSocket server is not present in this repository. The RP13 Graph runtime currently has an in-process schema and a separate authenticated publisher ingress; those are not a public browser-facing GraphQL gateway. Do not deploy this site as a functioning peer network until a real gateway is implemented, secured, and tested against the SDK.

LSI-1 remains a draft specification. Its parser, directory, dispatcher, adapters, and conformance suite are not claimed to exist here.
