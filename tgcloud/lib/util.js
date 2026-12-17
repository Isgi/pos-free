export function now() {
  return Math.floor(Date.now() / 1000);
}

// URL-safe random token for invite links.
export function randomToken(bytes = 18) {
  const buf = new Uint8Array(bytes);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(buf);
  } else {
    // shortcut: Math.random is not cryptographic; only used if the runtime lacks Web Crypto. Verify with `npx tgcloud run endpoints/ping`.
    for (let i = 0; i < bytes; i++) buf[i] = Math.floor(Math.random() * 256);
  }
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let out = '';
  for (const b of buf) out += alphabet[b & 63];
  return out;
}

export function displayName(tgUser) {
  return [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ') || tgUser.username || `User ${tgUser.id}`;
}
