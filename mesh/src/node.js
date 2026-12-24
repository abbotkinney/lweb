import { EventEmitter } from "node:events";
import { randomBytes } from "node:crypto";
import { decodeFrame, encodeJsonFrame, channelName } from "./protocol.js";

function makeId() {
  return randomBytes(12).toString("hex");
}

export class LWebMeshNode extends EventEmitter {
  constructor({
    channelId,
    identity,
    swarm,
    maxHistory = 300,
    maxFrameBytes = 1024 * 1024
  }) {
    super();
    if (!swarm || typeof swarm.on !== "function") {
      throw new TypeError("swarm must be an EventEmitter-compatible peer swarm");
    }
    if (!identity || typeof identity.id !== "string" || typeof identity.name !== "string") {
      throw new TypeError("identity must contain string id and name fields");
    }
    if (!Number.isInteger(maxHistory) || maxHistory < 1) {
      throw new RangeError("maxHistory must be a positive integer");
    }

    this.channelId = channelId;
    this.signalChannel = channelName(channelId);
    this.identity = { id: identity.id, name: identity.name };
    this.swarm = swarm;
    this.maxHistory = maxHistory;
    this.maxFrameBytes = maxFrameBytes;
    this.peers = new Set();
    this.seen = new Set();
    this.history = [];
    this.closed = false;

    this._onConnect = peer => this.addPeer(peer);
    this._onDisconnect = peer => this.removePeer(peer);
    swarm.on("connect", this._onConnect);
    swarm.on("disconnect", this._onDisconnect);
  }

  addPeer(peer) {
    if (this.closed || !peer || typeof peer.on !== "function" || typeof peer.send !== "function") {
      return false;
    }
    if (this.peers.has(peer)) return false;
    this.peers.add(peer);

    const onData = data => this.receive(peer, data);
    const onClose = () => this.removePeer(peer);
    peer.on("data", onData);
    peer.once?.("close", onClose);
    peer.once?.("error", error => this.emit("peer-error", { peer, error }));
    this.emit("peer-connect", peer);
    return true;
  }

  removePeer(peer) {
    if (!this.peers.delete(peer)) return false;
    this.emit("peer-disconnect", peer);
    return true;
  }

  receive(peer, data) {
    let frame;
    try {
      frame = decodeFrame(data, { maxJsonBytes: this.maxFrameBytes });
    } catch (error) {
      this.emit("protocol-error", { peer, error });
      return;
    }

    if (frame.kind === "binary") {
      this.emit("binary-frame", { peer, payload: frame.value });
      return;
    }

    const message = frame.value;
    if (!message || typeof message !== "object" || Array.isArray(message)) {
      this.emit("protocol-error", { peer, error: new TypeError("JSON frame must contain an object") });
      return;
    }

    if (message.channelId && message.channelId !== this.channelId) {
      this.emit("channel-mismatch", { peer, message });
      return;
    }

    if (message.t === "msg") {
      if (typeof message.id !== "string" || !message.id) {
        this.emit("protocol-error", { peer, error: new TypeError("message id is required") });
        return;
      }
      if (this.seen.has(message.id)) return;
      this._remember(message);
      this._broadcast(message, peer);
      this.emit("message", message);
      return;
    }

    this.emit("control", { peer, message });
  }

  sendText(text) {
    if (typeof text !== "string" || text.length === 0) {
      throw new TypeError("text must be a non-empty string");
    }
    const message = {
      t: "msg",
      id: makeId(),
      channelId: this.channelId,
      fromId: this.identity.id,
      fromName: this.identity.name,
      text,
      ts: Date.now(),
      kind: "text"
    };
    this._remember(message);
    this._broadcast(message);
    this.emit("message", message);
    return message;
  }

  sendControl(message) {
    if (!message || typeof message !== "object" || Array.isArray(message)) {
      throw new TypeError("control message must be an object");
    }
    this._broadcast(message);
  }

  recentMessages(limit = 200) {
    if (!Number.isInteger(limit) || limit < 0) {
      throw new RangeError("limit must be a non-negative integer");
    }
    return this.history.slice(-Math.min(limit, 200));
  }

  _remember(message) {
    if (this.seen.has(message.id)) return;
    this.seen.add(message.id);
    this.history.push(message);
    while (this.history.length > this.maxHistory) {
      const removed = this.history.shift();
      this.seen.delete(removed.id);
    }
  }

  _broadcast(message, except = null) {
    const frame = encodeJsonFrame(message);
    for (const peer of this.peers) {
      if (peer === except || peer.destroyed) continue;
      try {
        peer.send(frame);
      } catch (error) {
        this.emit("peer-error", { peer, error });
      }
    }
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.swarm.off?.("connect", this._onConnect);
    this.swarm.off?.("disconnect", this._onDisconnect);
    for (const peer of this.peers) {
      try { peer.destroy?.(); } catch {}
    }
    this.peers.clear();
    this.emit("close");
  }
}
