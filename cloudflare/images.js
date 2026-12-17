// Optional R2 photo storage. Without an IMAGES binding, photos stay in D1 as
// data URLs (no credit card needed). With R2, the Worker uploads the photo and
// stores its path (/img/<sha256>.jpg) instead; browsers cache it for a year.

const DATA_URL = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/;
const EXT = { png: 'png', jpeg: 'jpg', webp: 'webp' };
const TYPE = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };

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
export async function moveImagesToR2(env, name, input) {
  if (!env.IMAGES || !input) return input;
  const field = name === 'saveProduct' ? 'image' : name === 'setupStore' ? 'logo' : null;
  if (!field || typeof input[field] !== 'string' || !input[field].startsWith('data:')) return input;
  return { ...input, [field]: await upload(env, input[field]) };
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
