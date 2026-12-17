// Verifies Telegram Mini App init data on the server (Telegram Serverless does this
// for us; on Cloudflare we must). Algorithm from
// https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
// Returns the parsed init data, or null if it is missing, forged or too old.

const enc = new TextEncoder();

async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(data)));
}

const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyInitData(raw, botToken, { maxAgeSec = 86400, now = Math.floor(Date.now() / 1000) } = {}) {
  if (!raw || !botToken || raw.length > 8192) return null;
  const params = new URLSearchParams(raw);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');
  const checkString = [...params].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = await hmac('WebAppData', botToken);
  if (!safeEqual(hex(await hmac(secret, checkString)), hash)) return null;

  const authDate = Number(params.get('auth_date'));
  if (!Number.isFinite(authDate) || now - authDate > maxAgeSec) return null;

  const data = { auth_date: authDate };
  for (const [k, v] of params) {
    if (k === 'auth_date') continue;
    if (k === 'user' || k === 'receiver' || k === 'chat') {
      try { data[k] = JSON.parse(v); } catch { return null; }
    } else data[k] = v;
  }
  if (!data.user?.id) return null;
  return data;
}

// Test helper: builds signed init data like Telegram does.
export async function signInitData(fields, botToken) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(fields)) params.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
  const checkString = [...params].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  params.set('hash', hex(await hmac(await hmac('WebAppData', botToken), checkString)));
  return params.toString();
}
