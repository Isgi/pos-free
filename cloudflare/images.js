// Optional R2 photo storage. Without an IMAGES binding, photos stay in D1 as
// data URLs (no credit card needed). With R2, the Worker uploads the photo and
// stores its path (/img/<sha256>.jpg) instead; browsers cache it for a year.

const DATA_URL = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/;
const EXT = { png: 'png', jpeg: 'jpg', webp: 'webp' };
const TYPE = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };

export const MAX_DATA_URL = 60_000; // same limit as tgcloud/lib/validate.js image()

async function upload(env, dataUrl) {
  const m = DATA_URL.exec(dataUrl);
  if (!m) return dataUrl; // let the endpoint's validator reject it
  const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (b) => b.toString(16).padStart(2, '0')).join('');
  const key = `${digest}.${EXT[m[1]]}`;
  await env.IMAGES.put(key, bytes, { httpMetadata: { contentType: TYPE[EXT[m[1]]] } });
  return `/img/${key}`;
}

// shortcut: replaced photos stay in R2 (content-addressed, small); add a cleanup cron if storage grows.
// Upload only for callers allowed to save this photo, and only small photos, so
// strangers can't fill the bucket. `canWrite(action)` checks the caller's role.
const PHOTO_FIELDS = { saveProduct: ['image', 'catalog.write'], setupStore: ['logo', 'store.update'] };
export async function moveImagesToR2(env, name, input, canWrite) {
  const rule = PHOTO_FIELDS[name];
  if (!env.IMAGES || !input || !rule) return input;
  const [field, action] = rule;
  const value = input[field];
  if (typeof value !== 'string' || !value.startsWith('data:') || value.length > MAX_DATA_URL) return input;
  if (!(await canWrite(action))) return input; // the endpoint refuses the call itself
  return { ...input, [field]: await upload(env, value) };
}

export async function serveImage(env, key) {
  if (!env.IMAGES || !/^[a-f0-9]{64}\.(png|jpg|webp)$/.test(key)) return new Response('Not found', { status: 404 });
  const obj = await env.IMAGES.get(key);
  if (!obj) return new Response('Not found', { status: 404 });
  return new Response(obj.body, {
    headers: {
      'Content-Type': obj.httpMetadata?.contentType ?? 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
