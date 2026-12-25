const MAX_FRAME_BYTES = 256 * 1024;
const PROTOCOL = "lweb-worker-registry/1";

function encodeFrame(message) {
  const json = JSON.stringify({ protocol: PROTOCOL, ...message });
  const bytes = new TextEncoder().encode(json);
  if (bytes.byteLength > MAX_FRAME_BYTES) throw new RangeError("Peer frame exceeds 256 KiB");
  return json;
}

function decodeFrame(data) {
  if (typeof data !== "string") throw new TypeError("Peer protocol accepts text frames only");
  if (new TextEncoder().encode(data).byteLength > MAX_FRAME_BYTES) throw new RangeError("Peer frame exceeds 256 KiB");
  const frame = JSON.parse(data);
  if (!frame || frame.protocol !== PROTOCOL || typeof frame.type !== "string") throw new TypeError("Unsupported peer protocol frame");
  return frame;
}

export class LWebWorkerPeer {
  constructor({ registry, socket, onMessage = () => {}, onState = () => {}, now = () => Date.now(), heartbeatMs = 15_000, peerTimeoutMs = 45_000 }) {
    if (!registry || !socket) throw new TypeError("registry and WebSocket-compatible socket are required");
    this.registry = registry;
    this.socket = socket;
    this.onMessage = onMessage;
    this.onState = onState;
    this.now = now;
    this.heartbeatMs = heartbeatMs;
    this.peerTimeoutMs = peerTimeoutMs;
    this.lastPongAt = now();
    this.timer = null;
    this.closed = false;
    this.handleMessage = event => this.receive(event.data);
    this.handleClose = () => this.stop("closed");
    this.handleError = () => this.onState({ state: "degraded", reason: "socket-error" });
    socket.addEventListener("message", this.handleMessage);
    socket.addEventListener("close", this.handleClose);
    socket.addEventListener("error", this.handleError);
    if (socket.readyState === 1) this.start();
    else socket.addEventListener("open", () => this.start(), { once: true });
  }

  start() {
    if (this.closed || this.timer) return;
    this.onState({ state: "connected" });
    this.send({ type: "hello", sentAtMs: this.now() });
    this.timer = setInterval(() => {
      if (this.now() - this.lastPongAt > this.peerTimeoutMs) {
        this.onState({ state: "degraded", reason: "heartbeat-timeout" });
        this.stop("heartbeat-timeout");
        return;
      }
      this.send({ type: "ping", sentAtMs: this.now() });
    }, this.heartbeatMs);
  }

  send(frame) {
    if (this.closed || this.socket.readyState !== 1) throw new Error("Peer connection is not open");
    this.socket.send(encodeFrame(frame));
  }

  async publish(record) {
    this.send({ type: "worker-record", record });
  }

  async receive(data) {
    let frame;
    try {
      frame = decodeFrame(data);
      if (frame.type === "ping") this.send({ type: "pong", sentAtMs: frame.sentAtMs, receivedAtMs: this.now() });
      else if (frame.type === "pong") this.lastPongAt = this.now();
      else if (frame.type === "worker-record") {
        await this.registry.acceptPeerRecord(frame.record);
        this.onMessage({ type: "worker-record-accepted", workerId: frame.record.workerId });
      } else if (frame.type === "hello") this.send({ type: "hello-ack", receivedAtMs: this.now() });
      else if (frame.type === "hello-ack") this.onState({ state: "peer-ready" });
      else throw new Error("Unknown peer message type");
    } catch (error) {
      this.onState({ state: "protocol-error", reason: error?.message || String(error) });
      this.onMessage({ type: "protocol-error", error: error?.message || String(error) });
    }
  }

  stop(reason = "stopped") {
    if (this.closed) return;
    this.closed = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.socket.removeEventListener("message", this.handleMessage);
    this.socket.removeEventListener("close", this.handleClose);
    this.socket.removeEventListener("error", this.handleError);
    this.onState({ state: "disconnected", reason });
  }
}

export { PROTOCOL as LWEB_WORKER_PROTOCOL, encodeFrame, decodeFrame };
