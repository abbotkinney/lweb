# L-Web Control Panel v1

Open `index.html` from a secure origin (HTTPS or localhost). The page is the unified browser operator surface for the local worker registry, optional WebSocket peer connection, local GPU worker, and local job history.

## Current panel functions

- Initialize or restore the browser's Ed25519 worker identity from IndexedDB.
- Start the browser GPU worker and show whether WebGPU device initialization succeeded or the worker is CPU-only.
- Publish a signed, expiring worker record with declared capabilities and observed transport state.
- Connect to an optional WebSocket relay or reachable peer endpoint.
- Exchange and verify peer worker records through the registry protocol.
- List unexpired locally-known workers.
- Submit a local affine compute job and display backend and CPU cross-check status.
- Show local runtime and peer diagnostics.

## Running

1. Serve the repository over HTTPS or localhost. Browser WebCrypto and WebGPU require secure contexts in supported browsers.
2. Open `index.html`.
3. Select **Initialize local worker**.
4. Select **Publish worker record** if you want to refresh the local lease manually.
5. To connect peers, enter a configured `wss://` relay/peer endpoint and select **Connect**.
6. Select **Run verified compute job** to run the local test workload.

The optional relay service is `registry/lweb-worker-hub.js`; attach it to a WebSocketServer created by a separately configured Node.js service. This repository does not yet include a packaged/runnable relay server or its dependency/deployment configuration.

## Important boundaries

- This is a single-browser control panel, not a multi-tenant admin console.
- IndexedDB is local to the browser profile. It is not shared automatically across devices.
- WebSocket connectivity is an adapter path, not universal peer discovery. Direct BLE, Wi-Fi Aware, WebRTC, LAN discovery and other L-Web adapters are not wired into this panel yet.
- Worker advertisements are signed but not confidential. Do not put private location, secrets, credentials, job input data, or bearer capabilities in public records.
- Peer advertisements are not proof of physical GPU hardware or truthful capability. The panel reports only the worker's declarations and observable runtime state.
- The panel can run jobs on the local worker only. Remote job dispatch, remote result retrieval, scheduler policy, quotas, and durable distributed job queues are not implemented yet.
- The job list is currently page-local display state. Persistent durable job history must be backed by the registry database adapter before this is used operationally.
- The SQLite schema exists, but a Node SQLite persistence adapter and migration runner remain future work.
- Do not expose the optional relay publicly without TLS, admission/rate controls, operational monitoring, and a deliberate abuse policy.
