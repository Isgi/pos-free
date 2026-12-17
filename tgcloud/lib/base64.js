// Base64 <-> bytes without relying on atob/btoa/Buffer (not guaranteed in every runtime).
// Pure (no SDK import).

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP = new Map([...ABC].map((c, i) => [c, i]));

// Plain-JS versions (also the reference for tests). ~3 ms per 45 KB photo, too slow
// for Cloudflare Free's 10 ms CPU budget when many photos are returned at once.
export function bytesToBase64Slow(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += ABC[(n >> 18) & 63] + ABC[(n >> 12) & 63];
    out += i + 1 < bytes.length ? ABC[(n >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? ABC[n & 63] : '=';
  }
  return out;
}

export function base64ToBytesSlow(b64) {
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

// Native btoa/atob when the runtime has them (Workers, browsers, Node), else the JS versions.
export function bytesToBase64(bytes) {
  if (typeof btoa !== 'function') return bytesToBase64Slow(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export function base64ToBytes(b64) {
  if (typeof atob !== 'function') return base64ToBytesSlow(b64);
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}
