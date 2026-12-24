export const JSON_FRAME = 0x4a;
export const BINARY_FRAME = 0x42;
export const DEFAULT_MAX_JSON_BYTES = 1024 * 1024;

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

export function channelName(channelId) {
  if (typeof channelId !== "string" || channelId.length === 0) {
    throw new TypeError("channelId must be a non-empty string");
  }
  const safe = channelId.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 40);
  if (!safe) throw new TypeError("channelId contains no usable characters");
  return `lweb-${safe}`;
}

export function encodeJsonFrame(value) {
  const body = encoder.encode(JSON.stringify(value));
  const frame = new Uint8Array(body.byteLength + 1);
  frame[0] = JSON_FRAME;
  frame.set(body, 1);
  return frame;
}

export function encodeBinaryFrame(payload) {
  const body = payload instanceof Uint8Array ? payload : new Uint8Array(payload);
  const frame = new Uint8Array(body.byteLength + 1);
  frame[0] = BINARY_FRAME;
  frame.set(body, 1);
  return frame;
}

export function decodeFrame(input, { maxJsonBytes = DEFAULT_MAX_JSON_BYTES } = {}) {
  const frame = input instanceof Uint8Array
    ? input
    : input instanceof ArrayBuffer
      ? new Uint8Array(input)
      : ArrayBuffer.isView(input)
        ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
        : null;

  if (!frame || frame.byteLength < 1) {
    throw new TypeError("frame must be a non-empty byte buffer");
  }

  const kind = frame[0];
  const payload = frame.subarray(1);

  if (kind === JSON_FRAME) {
    if (payload.byteLength > maxJsonBytes) {
      throw new RangeError("JSON frame exceeds configured size limit");
    }
    return { kind: "json", value: JSON.parse(decoder.decode(payload)) };
  }

  if (kind === BINARY_FRAME) {
    return { kind: "binary", value: payload.slice() };
  }

  throw new TypeError(`unknown LWeb Mesh frame prefix: 0x${kind.toString(16).padStart(2, "0")}`);
}
