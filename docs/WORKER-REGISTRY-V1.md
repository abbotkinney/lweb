# L-Web Worker Registry and Peer Exchange v1

## Purpose

This package establishes persistent local worker identity/records and a peer exchange protocol. It is a registry foundation, not yet a complete distributed scheduler.

## Architecture

- **Worker identity:** Ed25519 public-key identity. The browser registry stores the local private JWK in IndexedDB and never publishes it. Production deployments must protect the browser profile/device; this is not hardware-backed key storage.
- **Local persistence:** IndexedDB stores the local identity, peer worker records, and job records. `registry/schema/001-worker-registry.sql` defines the corresponding SQLite schema for a durable server/Node registry deployment. The SQL migration is supplied; a Node SQLite driver and migration runner are not yet wired into this repository.
- **Peer record:** signed, monotonically sequenced, expiring lease containing worker state, capabilities, and transport observations. A peer record is public discovery metadata; do not place secrets, precise user location, job payloads, or bearer capabilities in it.
- **Peer exchange:** `LWebWorkerPeer` exchanges records and heartbeats over a WebSocket-compatible connection. It verifies signatures and rejects expired or stale sequence numbers before persistence.
- **Optional relay:** `attachLWebWorkerHub` attaches to an existing `ws`-compatible WebSocketServer and forwards bounded protocol frames to connected peers. It keeps no durable registry state and does not authenticate a worker's claims; each receiving client verifies the record signature. Use TLS (WSS) and an authenticated admission policy in deployed environments.

## Worker record

A record contains `workerId`, `identityAlgorithm`, `publicKey`, `sequence`, `issuedAtMs`, `expiresAtMs`, `state`, `capabilities[]`, `transports[]`, and `signature`. Identity is independent of IP address, physical location, or transport. A lease expiry means "not recently observed"; it does not prove a device is offline.

Capabilities are declarations, not proof of available compute. Before assigning work, a scheduler must validate job constraints, worker policy, resource limits, and current reachability. GPU status is not equivalent to utilization telemetry.

## Interconnection

1. Each worker opens its local registry and calls `getOrCreateIdentity()`.
2. It publishes a signed lease with `publishLocalRecord()`.
3. It connects a WebSocket-compatible socket to another peer or an optional relay and constructs `new LWebWorkerPeer({ registry, socket })`.
4. It calls `peer.publish(record)`; connected peers receive and verify the signed record, then persist it locally.
5. Heartbeats detect stale connections. Registry leases expire independently of socket state.

The relay is only a rendezvous/forwarding option. Peers can connect directly when a reachable WebSocket endpoint exists. WebRTC, BLE, Wi-Fi Aware, LAN discovery, and L-Web transport adapters can implement the same peer-session contract later; they are not implemented by this WebSocket adapter.

## Security and consistency limits

- Ed25519 signature verification protects record authenticity and integrity, not confidentiality.
- A signed record does not prove that a worker's advertised hardware or capability is truthful.
- Sequence checks prevent simple replay against a known higher sequence, but concurrent first-seen records and key rotation/revocation require a future conflict and trust policy.
- The browser implementation currently uses WebCrypto Ed25519; runtimes without Ed25519 WebCrypto fail explicitly.
- Local private JWK persistence is not equivalent to secure hardware key storage.
- The relay forwards data and can observe public metadata. Use end-to-end encrypted application/job channels for private payloads.
- No global consensus, global uniqueness authority, Byzantine fault tolerance, or exactly-once job execution is claimed.
- The SQLite schema is a migration artifact only until a Node persistence adapter and migration runner are implemented.
- The peer relay is an optional communication bridge, not the central owner of worker state.

## Verification

Node tests cover protocol framing and size/error handling. They do not test IndexedDB persistence, WebCrypto Ed25519 support, browser multi-peer networking, TLS deployment, or actual cross-device connectivity. Those require browser/device integration testing.
