const DB_NAME = "lweb-worker-registry";
const DB_VERSION = 1;
const STORE_NAMES = ["identity", "workers", "events", "jobs"];

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB request failed"));
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error("IndexedDB transaction failed"));
    transaction.onabort = () => reject(transaction.error || new Error("IndexedDB transaction aborted"));
  });
}

function openDatabase(indexedDB = globalThis.indexedDB) {
  if (!indexedDB) throw new Error("IndexedDB is unavailable in this runtime");
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("identity")) db.createObjectStore("identity");
      if (!db.objectStoreNames.contains("workers")) {
        const store = db.createObjectStore("workers", { keyPath: "workerId" });
        store.createIndex("byExpiry", "expiresAtMs", { unique: false });
      }
      if (!db.objectStoreNames.contains("events")) {
        const store = db.createObjectStore("events", { keyPath: "eventId" });
        store.createIndex("bySubjectSequence", ["subjectWorkerId", "sequence"], { unique: true });
      }
      if (!db.objectStoreNames.contains("jobs")) {
        const store = db.createObjectStore("jobs", { keyPath: "jobId" });
        store.createIndex("byState", "state", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Unable to open worker registry"));
    request.onblocked = () => reject(new Error("Worker registry upgrade is blocked by another open tab"));
  });
}

function canonical(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  return "{" + Object.keys(value).sort().map(key => JSON.stringify(key) + ":" + canonical(value[key])).join(",") + "}";
}

function validateWorkerRecord(record, now = Date.now()) {
  if (!record || typeof record !== "object") throw new TypeError("Worker record must be an object");
  if (typeof record.workerId !== "string" || record.workerId.length < 8 || record.workerId.length > 160) throw new TypeError("Invalid workerId");
  if (record.identityAlgorithm !== "Ed25519" || typeof record.publicKey !== "string") throw new TypeError("Unsupported worker identity");
  if (!Number.isSafeInteger(record.sequence) || record.sequence < 1) throw new TypeError("Invalid worker record sequence");
  if (!Number.isSafeInteger(record.issuedAtMs) || !Number.isSafeInteger(record.expiresAtMs) || record.expiresAtMs <= now || record.expiresAtMs <= record.issuedAtMs) throw new TypeError("Worker record lease is invalid or expired");
  if (!Array.isArray(record.capabilities) || !Array.isArray(record.transports)) throw new TypeError("Worker capabilities and transports must be arrays");
  if (record.capabilities.length > 128 || record.transports.length > 32) throw new RangeError("Worker record exceeds registry limits");
  return record;
}

export class LWebWorkerRegistry {
  constructor({ indexedDB = globalThis.indexedDB, crypto = globalThis.crypto, now = () => Date.now() } = {}) {
    this.indexedDB = indexedDB;
    this.crypto = crypto;
    this.now = now;
    this.dbPromise = null;
  }

  async db() {
    if (!this.dbPromise) this.dbPromise = openDatabase(this.indexedDB);
    return this.dbPromise;
  }

  async getOrCreateIdentity() {
    if (!this.crypto?.subtle) throw new Error("WebCrypto is required for worker identity");
    const db = await this.db();
    const read = db.transaction("identity", "readonly");
    const existing = await requestResult(read.objectStore("identity").get("local"));
    await transactionDone(read);
    if (existing) return existing;

    const pair = await this.crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
    const publicRaw = new Uint8Array(await this.crypto.subtle.exportKey("raw", pair.publicKey));
    const privateJwk = await this.crypto.subtle.exportKey("jwk", pair.privateKey);
    const publicKey = Array.from(publicRaw, byte => byte.toString(16).padStart(2, "0")).join("");
    const workerId = "ed25519:" + publicKey;
    const identity = { workerId, identityAlgorithm: "Ed25519", publicKey, privateJwk };
    const write = db.transaction("identity", "readwrite");
    write.objectStore("identity").put(identity, "local");
    await transactionDone(write);
    return identity;
  }

  async signRecord(record) {
    const identity = await this.getOrCreateIdentity();
    const privateKey = await this.crypto.subtle.importKey("jwk", identity.privateJwk, { name: "Ed25519" }, false, ["sign"]);
    const bytes = new TextEncoder().encode(canonical(record));
    const signature = new Uint8Array(await this.crypto.subtle.sign({ name: "Ed25519" }, privateKey, bytes));
    return { ...record, signature: Array.from(signature, byte => byte.toString(16).padStart(2, "0")).join("") };
  }

  async verifyRecord(record) {
    validateWorkerRecord(record, this.now());
    const { signature, ...unsigned } = record;
    if (typeof signature !== "string" || !/^[0-9a-f]{128}$/i.test(signature)) return false;
    const keyBytes = Uint8Array.from(record.publicKey.match(/.{2}/g) || [], part => parseInt(part, 16));
    if (keyBytes.length !== 32 || record.workerId !== "ed25519:" + record.publicKey.toLowerCase()) return false;
    const publicKey = await this.crypto.subtle.importKey("raw", keyBytes, { name: "Ed25519" }, false, ["verify"]);
    const signatureBytes = Uint8Array.from(signature.match(/.{2}/g), part => parseInt(part, 16));
    return this.crypto.subtle.verify({ name: "Ed25519" }, publicKey, signatureBytes, new TextEncoder().encode(canonical(unsigned)));
  }

  async publishLocalRecord({ capabilities, transports, state = "online", leaseMs = 60_000 }) {
    if (!Number.isSafeInteger(leaseMs) || leaseMs < 5_000 || leaseMs > 300_000) throw new RangeError("Lease must be between 5 and 300 seconds");
    if (!Array.isArray(capabilities) || !Array.isArray(transports)) throw new TypeError("capabilities and transports must be arrays");
    const identity = await this.getOrCreateIdentity();
    const db = await this.db();
    const tx = db.transaction("workers", "readonly");
    const previous = await requestResult(tx.objectStore("workers").get(identity.workerId));
    await transactionDone(tx);
    const issuedAtMs = this.now();
    const unsigned = {
      workerId: identity.workerId,
      identityAlgorithm: identity.identityAlgorithm,
      publicKey: identity.publicKey,
      sequence: (previous?.sequence || 0) + 1,
      issuedAtMs,
      expiresAtMs: issuedAtMs + leaseMs,
      state,
      capabilities: capabilities.slice(0, 128),
      transports: transports.slice(0, 32)
    };
    const record = await this.signRecord(unsigned);
    const write = db.transaction("workers", "readwrite");
    write.objectStore("workers").put(record);
    await transactionDone(write);
    return record;
  }

  async acceptPeerRecord(record) {
    if (!await this.verifyRecord(record)) throw new Error("Peer record signature is invalid");
    const db = await this.db();
    const tx = db.transaction("workers", "readwrite");
    const done = transactionDone(tx);
    const store = tx.objectStore("workers");
    const lookup = store.get(record.workerId);
    const decision = new Promise((resolve, reject) => {
      lookup.onsuccess = () => {
        const existing = lookup.result;
        if (existing && record.sequence <= existing.sequence) {
          tx.abort();
          reject(new Error("Replay or stale worker record"));
          return;
        }
        store.put(record);
        resolve();
      };
      lookup.onerror = () => reject(lookup.error || new Error("Unable to read existing worker record"));
    });
    try {
      await decision;
      await done;
    } catch (error) {
      await done.catch(() => {});
      throw error;
    }
    return true;
  }

  async listWorkers({ includeExpired = false } = {}) {
    const db = await this.db();
    const tx = db.transaction("workers", "readonly");
    const rows = await requestResult(tx.objectStore("workers").getAll());
    await transactionDone(tx);
    return includeExpired ? rows : rows.filter(row => row.expiresAtMs > this.now());
  }

  async recordJob(job) {
    if (!job || typeof job.jobId !== "string" || job.jobId.length > 160) throw new TypeError("Invalid jobId");
    const allowed = new Set(["offered", "accepted", "running", "completed", "rejected", "failed", "expired", "cancelled"]);
    if (!allowed.has(job.state)) throw new TypeError("Invalid job state");
    const db = await this.db();
    const tx = db.transaction("jobs", "readwrite");
    tx.objectStore("jobs").put({ ...job, updatedAtMs: this.now() });
    await transactionDone(tx);
  }

  async close() {
    if (!this.dbPromise) return;
    const db = await this.dbPromise;
    db.close();
    this.dbPromise = null;
  }
}

export { validateWorkerRecord };
