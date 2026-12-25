/* LWeb GPU object/resource manager. Protocol parsing and policy stay on the CPU. */
const TEXTURE_BPP=Object.freeze({
 "r8unorm":1,"r8snorm":1,"r8uint":1,"r8sint":1,
 "rg8unorm":2,"rg8snorm":2,"rg8uint":2,"rg8sint":2,
 "rgba8unorm":4,"rgba8unorm-srgb":4,"bgra8unorm":4,"bgra8unorm-srgb":4,
 "r16float":2,"rg16float":4,"rgba16float":8,
 "r32float":4,"rg32float":8,"rgba32float":16
});
export function estimateTextureBytes({width,height,layers=1,format="rgba8unorm",bytesPerPixel=null}){
 if(![width,height,layers].every(Number.isInteger)||width<1||height<1||layers<1)throw new RangeError("invalid texture dimensions");
 const bpp=bytesPerPixel??TEXTURE_BPP[format];
 if(!Number.isInteger(bpp)||bpp<1||bpp>16)throw new RangeError("unknown texture format; provide an explicit bytesPerPixel estimate");
 const total=width*height*layers*bpp;
 if(!Number.isSafeInteger(total))throw new RangeError("texture allocation estimate exceeds safe integer range");
 return total;
}
export class LWebGPUContext {
  constructor({ maxBytes = 128 * 1024 * 1024, maxProtocolFrameBytes = 16 * 1024 * 1024, onStatus = () => {} } = {}) {
    if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) throw new RangeError("maxBytes must be a positive safe integer");
    if (!Number.isSafeInteger(maxProtocolFrameBytes) || maxProtocolFrameBytes < 1) throw new RangeError("maxProtocolFrameBytes must be a positive safe integer");
    if (typeof onStatus !== "function") throw new TypeError("onStatus must be a function");
    this.maxBytes = maxBytes;
    this.maxProtocolFrameBytes = maxProtocolFrameBytes;
    this.onStatus = onStatus;
    this.state = "uninitialized";
    this.adapter = null;
    this.adapterInfo = null;
    this.isFallbackAdapter = null;
    this.device = null;
    this.queue = null;
    this.resources = new Map();
    this.protocolAdapters = new Map();
    this.allocatedBytes = 0;
    this._initPromise = null;
    this._generation = 0;
  }

  registerProtocolAdapter(adapter) {
    if (!adapter || typeof adapter.id !== "string" || !adapter.id || adapter.id.length > 128 ||
        !Number.isInteger(adapter.version) || adapter.version < 1 || adapter.version > 65535) {
      throw new TypeError("adapter requires an ID (1-128 characters) and version (1-65535)");
    }
    for (const method of ["decode", "validate", "pack"]) {
      if (typeof adapter[method] !== "function") throw new TypeError("protocol adapter requires " + method + "()");
    }
    const key = adapter.id + "@" + adapter.version;
    if (this.protocolAdapters.has(key)) throw new Error("Protocol adapter already registered: " + key);
    this.protocolAdapters.set(key, Object.freeze({ ...adapter }));
    return key;
  }

  decodeAndPack(adapterKey, frameOrRecords) {
    const adapter = this.protocolAdapters.get(adapterKey);
    if (!adapter) throw new Error("Unknown protocol adapter: " + adapterKey);
    if (frameOrRecords instanceof Uint8Array && frameOrRecords.byteLength > this.maxProtocolFrameBytes) {
      throw new RangeError("Protocol frame exceeds configured size limit");
    }
    const decoded = adapter.decode(frameOrRecords);
    const checked = adapter.validate(decoded);
    if (checked === false || checked === null || checked === undefined) {
      throw new Error("Protocol CPU validation rejected input");
    }
    const packed = adapter.pack(checked);
    if (!(packed instanceof Uint8Array)) throw new TypeError("adapter pack() must return Uint8Array");
    if (packed.byteLength > this.maxProtocolFrameBytes) throw new RangeError("Packed protocol data exceeds configured size limit");
    return packed.slice();
  }

  async init() {
    if (this.state === "destroyed") throw new Error("A destroyed LWebGPUContext cannot be reinitialized");
    if (this.state === "ready") return true;
    if (this._initPromise) return this._initPromise;
    const generation = ++this._generation;
    this._initPromise = this._initialize(generation);
    try {
      return await this._initPromise;
    } finally {
      this._initPromise = null;
    }
  }

  async _initialize(generation) {
    const gpu = globalThis.navigator?.gpu;
    if (!gpu) {
      this.state = "cpu-only";
      this.onStatus("WebGPU unavailable; CPU adapters remain usable.");
      return false;
    }
    this.state = "initializing";
    try {
      const adapter = await gpu.requestAdapter({ powerPreference: "high-performance" });
      if (generation !== this._generation || this.state === "destroyed") return false;
      if (!adapter) {
        this.state = "cpu-only";
        this.onStatus("No WebGPU adapter was available; CPU adapters remain usable.");
        return false;
      }
      const requiredFeatures = adapter.features?.has("timestamp-query") ? ["timestamp-query"] : [];
      const device = await adapter.requestDevice({ requiredFeatures });
      if (generation !== this._generation || this.state === "destroyed") {
        device.destroy();
        return false;
      }
      this.adapter = adapter;
      const info = adapter.info;
      this.adapterInfo = info ? {
        vendor: info.vendor || "",
        architecture: info.architecture || "",
        device: info.device || "",
        description: info.description || ""
      } : null;
      this.isFallbackAdapter = typeof adapter.isFallbackAdapter === "boolean" ? adapter.isFallbackAdapter : null;
      this.device = device;
      this.queue = device.queue;
      this.state = "ready";
      device.lost.then(info => {
        if (this.device !== device || generation !== this._generation) return;
        this.resources.clear();
        this.allocatedBytes = 0;
        this.device = null;
        this.queue = null;
        this.state = "lost";
        this.onStatus("GPU device lost (" + (info.reason || "unknown") + "): " + (info.message || "no details supplied"));
      });
      this.onStatus("LWeb GPU device ready.");
      return true;
    } catch (error) {
      if (generation !== this._generation || this.state === "destroyed") throw error;
      this.adapter = null;
      this.adapterInfo = null;
      this.isFallbackAdapter = null;
      this.device = null;
      this.queue = null;
      this.state = "error";
      this.onStatus("WebGPU initialization failed: " + (error?.message || String(error)));
      throw error;
    }
  }

  requireDevice() {
    if (!this.device || this.state !== "ready") throw new Error("LWeb GPU device is not ready; use the CPU path.");
  }

  assertIdAvailable(id) {
    if (typeof id !== "string" || !id || id.length > 256) throw new TypeError("resource id must be a non-empty string of at most 256 characters");
    if (this.resources.has(id)) throw new Error("GPU resource id already exists: " + id);
  }

  ensureBudget(sizeBytes) {
    if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 0 ||
        sizeBytes > this.maxBytes - this.allocatedBytes) {
      throw new RangeError("LWeb GPU resource memory cap exceeded");
    }
  }

  track(id, kind, resource, sizeBytes = 0) {
    this.assertIdAvailable(id);
    this.ensureBudget(sizeBytes);
    this.resources.set(id, { kind, resource, sizeBytes });
    this.allocatedBytes += sizeBytes;
    return resource;
  }

  createBuffer({ id, size, usage, mappedAtCreation = false }) {
    this.requireDevice();
    this.assertIdAvailable(id);
    if (!Number.isSafeInteger(size) || size < 4 || size % 4) {
      throw new RangeError("GPU buffer size must be a positive multiple of four");
    }
    if (!Number.isInteger(usage) || usage <= 0) throw new TypeError("GPU buffer usage flags are required");
    if (typeof mappedAtCreation !== "boolean") throw new TypeError("mappedAtCreation must be boolean");
    if (size > this.device.limits.maxBufferSize) throw new RangeError("GPU buffer exceeds device maxBufferSize");
    this.ensureBudget(size);
    const resource = this.device.createBuffer({ size, usage, mappedAtCreation });
    return this.track(id, "buffer", resource, size);
  }

  async uploadVerifiedBytes({ id, bytes, sha256, usage }) {
    this.requireDevice();
    this.assertIdAvailable(id);
    let source;
    if (bytes instanceof ArrayBuffer) source = new Uint8Array(bytes);
    else if (ArrayBuffer.isView(bytes)) source = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    else throw new TypeError("bytes must be an ArrayBuffer or ArrayBuffer view");
    const data = source.slice();
    if (!/^[0-9a-f]{64}$/i.test(sha256 || "")) throw new Error("Trusted SHA-256 digest required before GPU upload");
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) throw new Error("Web Crypto SHA-256 is unavailable; GPU upload refused");
    const digest = new Uint8Array(await subtle.digest("SHA-256", data));
    const hex = [...digest].map(byte => byte.toString(16).padStart(2, "0")).join("");
    if (hex.toLowerCase() !== sha256.toLowerCase()) throw new Error("SHA-256 mismatch; GPU upload refused");
    this.requireDevice();
    const padded = new Uint8Array(Math.max(4, Math.ceil(data.byteLength / 4) * 4));
    padded.set(data);
    const bufferUsage = usage ?? (globalThis.GPUBufferUsage?.STORAGE | globalThis.GPUBufferUsage?.COPY_DST);
    if (!Number.isInteger(bufferUsage) || bufferUsage <= 0) throw new Error("WebGPU buffer usage constants are unavailable or invalid");
    const buffer = this.createBuffer({ id, size: padded.byteLength, usage: bufferUsage });
    try {
      this.queue.writeBuffer(buffer, 0, padded);
    } catch (error) {
      this.destroyResource(id);
      throw error;
    }
    return { buffer, sha256: hex, byteLength: data.byteLength, verified: true };
  }

  createTexture({ id, width, height, layers = 1, format = "rgba8unorm", bytesPerPixel = null, usage }) {
    this.requireDevice();
    this.assertIdAvailable(id);
    if (!Number.isInteger(usage) || usage <= 0) throw new TypeError("GPU texture usage flags are required");
    const estimate = estimateTextureBytes({ width, height, layers, format, bytesPerPixel });
    if (width > this.device.limits.maxTextureDimension2D || height > this.device.limits.maxTextureDimension2D ||
        layers > this.device.limits.maxTextureArrayLayers) {
      throw new RangeError("GPU texture dimensions exceed device limits");
    }
    this.ensureBudget(estimate);
    const resource = this.device.createTexture({
      size: { width, height, depthOrArrayLayers: layers },
      dimension: "2d",
      format,
      usage
    });
    return this.track(id, "texture", resource, estimate);
  }

  createSampler({ id, ...descriptor }) {
    this.requireDevice(); this.assertIdAvailable(id);
    return this.track(id, "sampler", this.device.createSampler(descriptor), 0);
  }
  createShaderModule({ id, code }) {
    this.requireDevice(); this.assertIdAvailable(id);
    if (typeof code !== "string" || code.length === 0) throw new TypeError("WGSL shader code must be a non-empty string");
    return this.track(id, "shader", this.device.createShaderModule({ code }), 0);
  }
  createBindGroupLayout({ id, entries }) {
    this.requireDevice(); this.assertIdAvailable(id);
    if (!Array.isArray(entries)) throw new TypeError("bind group layout entries must be an array");
    return this.track(id, "bind-group-layout", this.device.createBindGroupLayout({ entries }), 0);
  }
  createPipelineLayout({ id, bindGroupLayouts }) {
    this.requireDevice(); this.assertIdAvailable(id);
    if (!Array.isArray(bindGroupLayouts)) throw new TypeError("bindGroupLayouts must be an array");
    return this.track(id, "pipeline-layout", this.device.createPipelineLayout({ bindGroupLayouts }), 0);
  }
  createBindGroup({ id, layout, entries }) {
    this.requireDevice(); this.assertIdAvailable(id);
    if (!Array.isArray(entries)) throw new TypeError("bind group entries must be an array");
    return this.track(id, "bind-group", this.device.createBindGroup({ layout, entries }), 0);
  }
  createComputePipeline({ id, layout, compute }) {
    this.requireDevice(); this.assertIdAvailable(id);
    return this.track(id, "compute-pipeline", this.device.createComputePipeline({ layout, compute }), 0);
  }
  createRenderPipeline({ id, layout, vertex, fragment, primitive }) {
    this.requireDevice(); this.assertIdAvailable(id);
    return this.track(id, "render-pipeline", this.device.createRenderPipeline({ layout, vertex, fragment, primitive }), 0);
  }

  async createComputePipelineAsync({ id, layout, compute }) {
    this.requireDevice(); this.assertIdAvailable(id);
    if (typeof this.device.createComputePipelineAsync !== "function") throw new Error("Asynchronous compute pipeline creation is unavailable");
    const device = this.device;
    const pipeline = await device.createComputePipelineAsync({ layout, compute });
    if (this.device !== device || this.state !== "ready") throw new Error("GPU device changed while creating compute pipeline");
    return this.track(id, "compute-pipeline", pipeline, 0);
  }

  async createRenderPipelineAsync({ id, layout, vertex, fragment, primitive }) {
    this.requireDevice(); this.assertIdAvailable(id);
    if (typeof this.device.createRenderPipelineAsync !== "function") throw new Error("Asynchronous render pipeline creation is unavailable");
    const device = this.device;
    const pipeline = await device.createRenderPipelineAsync({ layout, vertex, fragment, primitive });
    if (this.device !== device || this.state !== "ready") throw new Error("GPU device changed while creating render pipeline");
    return this.track(id, "render-pipeline", pipeline, 0);
  }
  createQuerySet({ id, type = "timestamp", count = 2 }) {
    this.requireDevice(); this.assertIdAvailable(id);
    if (!["timestamp", "occlusion"].includes(type)) throw new TypeError("query set type must be timestamp or occlusion");
    if (!Number.isInteger(count) || count < 1) throw new RangeError("query set count must be a positive integer");
    if (type === "timestamp" && !this.device.features.has("timestamp-query")) {
      throw new Error("timestamp-query is not supported by this GPU adapter");
    }
    return this.track(id, "query-set", this.device.createQuerySet({ type, count }), 0);
  }

  createCommandEncoder(descriptor = {}) {
    this.requireDevice();
    return this.device.createCommandEncoder(descriptor);
  }

  submit(encoder) {
    this.requireDevice();
    if (!encoder || typeof encoder.finish !== "function") throw new TypeError("a valid GPUCommandEncoder is required");
    this.queue.submit([encoder.finish()]);
  }

  async submitAndCheck(encoder) {
    this.requireDevice();
    if (!encoder || typeof encoder.finish !== "function") throw new TypeError("a valid GPUCommandEncoder is required");
    const device = this.device;
    device.pushErrorScope("out-of-memory");
    device.pushErrorScope("validation");
    try {
      this.queue.submit([encoder.finish()]);
    } catch (error) {
      await device.popErrorScope();
      await device.popErrorScope();
      throw error;
    }
    const validationError = await device.popErrorScope();
    const memoryError = await device.popErrorScope();
    if (this.device !== device || this.state !== "ready") throw new Error("GPU device changed during command submission");
    const errors = [validationError, memoryError].filter(Boolean);
    if (errors.length) {
      throw new AggregateError(errors, "WebGPU rejected the submitted command buffer");
    }
    return true;
  }

  destroyResource(id) {
    const entry = this.resources.get(id);
    if (!entry) return false;
    entry.resource.destroy?.();
    this.allocatedBytes -= entry.sizeBytes;
    this.resources.delete(id);
    return true;
  }

  async reinitialize() {
    if (this.state === "destroyed") throw new Error("A destroyed LWebGPUContext cannot be reinitialized");
    if (this._initPromise) throw new Error("Cannot reinitialize while GPU initialization is in progress");
    ++this._generation;
    for (const id of [...this.resources.keys()]) this.destroyResource(id);
    this.device?.destroy();
    this.device = null;
    this.queue = null;
    this.adapter = null;
    this.adapterInfo = null;
    this.isFallbackAdapter = null;
    this.state = "uninitialized";
    return this.init();
  }

  report() {
    const counts = {};
    for (const resource of this.resources.values()) counts[resource.kind] = (counts[resource.kind] || 0) + 1;
    return {
      state: this.state,
      features: this.device ? [...this.device.features] : [],
      adapterInfo: this.adapterInfo,
      isFallbackAdapter: this.isFallbackAdapter,
      registeredProtocolAdapters: [...this.protocolAdapters.keys()],
      resourceCounts: counts,
      allocatedBytes: this.allocatedBytes,
      memoryCapBytes: this.maxBytes,
      protocolFrameLimitBytes: this.maxProtocolFrameBytes
    };
  }

  destroy() {
    if (this.state === "destroyed") return;
    ++this._generation;
    for (const id of [...this.resources.keys()]) this.destroyResource(id);
    this.device?.destroy();
    this.device = null;
    this.queue = null;
    this.adapter = null;
    this.adapterInfo = null;
    this.isFallbackAdapter = null;
    this.protocolAdapters.clear();
    this.state = "destroyed";
  }
}
