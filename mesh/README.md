# LWeb Mesh Node SDK

Node-side peer runtime core for the existing LWeb Mesh data-channel format. This package is part of the existing `abbotkinney/lweb` repository; it is not a new repository and does not modify Canoe or RP13.

## Implemented

- Browser-compatible channel naming: `lweb-` plus the sanitized channel ID, capped at 40 characters.
- Existing data-frame prefixes: `0x4A` for UTF-8 JSON and `0x42` for binary payloads.
- Existing text message record shape: `t`, `id`, `channelId`, `fromId`, `fromName`, `text`, `ts`, `kind`.
- Peer registration, message deduplication, bounded recent-message history, and peer-to-peer forwarding.
- A transport injection boundary so the node core does not fork or redefine signaling and WebRTC behavior.

## Runtime contract

Construct `LWebMeshNode` with:
- `channelId`: the same channel ID used by the browser.
- `identity`: `{ id, name }`, matching the browser's application identity fields.
- `swarm`: an EventEmitter-compatible swarm that emits `connect(peer)` and `disconnect(peer)`. Each peer emits `data(bytes)`, supports `send(bytes)`, and may support `destroy()`.

The SDK does not create the signaling client or WebRTC peer implementation itself. That adapter must supply the same SignalHub channel, WebRTC swarm options, and channel-key signaling transform as the browser. The browser inventory identifies `signalhub`, `webrtc-swarm`, and `simple-peer`, but the exact installed versions and the original `wrap`/`unwrap` implementation were not present in the LWeb repository inspected for this change. Those details are deliberately injected rather than guessed.

## Deliberate compatibility limits

- This package does not claim to join a live browser swarm yet; no live connectivity test has been run.
- Channel-key encryption applies to signaling payloads in the inspected browser implementation. The exact transform must be ported from its source before a compatible signaling adapter can be declared.
- Binary file frames are surfaced as `binary-frame` events. The existing browser file protocol has no transfer ID on binary chunks and uses peer-local current-file state; this SDK does not pretend that concurrent file transfers are safe.
- Control messages are surfaced as `control` events. The browser's full hello, sync, file, and control handlers still need to be ported from the original source before those flows are advertised as implemented.
- `fromId` and `fromName` remain self-asserted browser fields, not authenticated identities.

## Test

From this directory:

```sh
npm test
```

Tests use Node's built-in test runner and require Node.js 20 or newer. No physical radio is required.

## Next integration gate

Bring the exact browser Mesh source (especially swarm construction, SignalHub setup, and `wrap`/`unwrap`) into the source-of-truth review, then implement and test the Node signaling/WebRTC adapter against those exact functions. Do not change the existing frame prefixes or message schema to make the adapter easier.
