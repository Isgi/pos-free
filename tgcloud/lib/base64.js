// Base64 <-> bytes without relying on atob/btoa/Buffer (not guaranteed in every runtime).
// Pure (no SDK import).

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP = new Map([...ABC].map((c, i) => [c, i]));

export function bytesToBase64(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += ABC[(n >> 18) & 63] + ABC[(n >> 12) & 63];
    out += i + 1 < bytes.length ? ABC[(n >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? ABC[n & 63] : '=';
  }
  return out;
}

export function base64ToBytes(b64) {
  const clean = b64.replace(/=+$/, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const n = ((LOOKUP.get(clean[i]) ?? 0) << 18) | ((LOOKUP.get(clean[i + 1]) ?? 0) << 12)
      | ((LOOKUP.get(clean[i + 2]) ?? 0) << 6) | (LOOKUP.get(clean[i + 3]) ?? 0);
    out[o++] = (n >> 16) & 255;
    if (i + 2 < clean.length) out[o++] = (n >> 8) & 255;
    if (i + 3 < clean.length) out[o++] = n & 255;
  }
  return out.slice(0, o);
}

// "data:image/jpeg;base64,..." → { type, bytes } | null
export function parseDataUrl(dataUrl) {
  const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl ?? '');
  return m ? { type: m[1], bytes: base64ToBytes(m[2]) } : null;
}

export function toDataUrl(type, bytes) {
  return `data:${type};base64,${bytesToBase64(bytes)}`;
}
