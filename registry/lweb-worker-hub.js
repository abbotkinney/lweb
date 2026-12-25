import { decodeFrame, encodeFrame } from "./lweb-worker-peer.js";

const MAX_FRAME_BYTES = 256 * 1024;

// Attach to an existing ws-compatible WebSocketServer. This relay forwards
// signed registry records but does not become the registry's source of truth.
export function attachLWebWorkerHub(webSocketServer, { maxPeers = 2_000, maxBufferedBytes = 1_048_576, onError = () => {} } = {}) {
  if (!webSocketServer || typeof webSocketServer.on !== "function") throw new TypeError("A WebSocketServer-compatible instance is required");
  const peers = new Set();
  const onConnection = socket => {
    if (peers.size >= maxPeers) {
      socket.close(1013, "Worker relay is at capacity");
      return;
    }
    peers.add(socket);
    const onMessage = (data, isBinary) => {
      try {
        if (isBinary) throw new Error("Binary frames are not supported by registry protocol v1");
        const text = typeof data === "string" ? data : data?.toString?.("utf8");
        if (!text || Buffer.byteLength(text, "utf8") > MAX_FRAME_BYTES) throw new RangeError("Frame exceeds protocol limit");
        const frame = decodeFrame(text);
        if (frame.type !== "worker-record" && frame.type !== "ping" && frame.type !== "pong" && frame.type !== "hello" && frame.type !== "hello-ack") {
          throw new Error("Frame type is not permitted by registry relay");
        }
        const outgoing = encodeFrame(frame);
        for (const peer of peers) {
          if (peer === socket || peer.readyState !== 1) continue;
          if ((peer.bufferedAmount || 0) > maxBufferedBytes) {
            peer.close(1013, "Peer is too slow");
            peers.delete(peer);
            continue;
          }
          peer.send(outgoing, error => { if (error) onError(error); });
        }
      } catch (error) {
        onError(error);
        socket.close(1008, "Invalid L-Web registry frame");
      }
    };
    const onClose = () => peers.delete(socket);
    const onErrorEvent = error => { peers.delete(socket); onError(error); };
    socket.on("message", onMessage);
    socket.once("close", onClose);
    socket.once("error", onErrorEvent);
  };
  webSocketServer.on("connection", onConnection);
  return {
    get peerCount() { return peers.size; },
    close() {
      webSocketServer.off?.("connection", onConnection);
      for (const peer of peers) peer.close(1001, "Registry relay shutting down");
      peers.clear();
    }
  };
}
