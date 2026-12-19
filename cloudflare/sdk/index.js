// `sdk` for Cloudflare Workers: the subset of Telegram Serverless' SDK this project
// uses (db, kv, cache, api, EndpointError, BotApiError), so tgcloud/ runs unchanged.
import { db, sql } from './db.js';
import { getEnv } from './env.js';
import { FREE_LIMITS, fetchUsage } from '../analytics.js';

export { db };

export class EndpointError extends Error {
  constructor(description, parameters = {}) {
    super(description);
    this.description = description;
    this.parameters = parameters;
  }
}

export class BotApiError extends Error {
  constructor(code, description, method, parameters = {}) {
    super(description);
    this.code = code;
    this.description = description;
    this.method = method;
    this.parameters = parameters;
  }
}

// Key-value store in the D1 table kv_store. Workers KV is not atomic, and
// add/incr must be (owner claim, receipt numbers).
const nowSec = () => Math.floor(Date.now() / 1000);
const exp = (opts) => (opts?.ttl ? nowSec() + opts.ttl : null);
const live = sql`(expires_at IS NULL OR expires_at > ${sql.raw('unixepoch()')})`;

export const kv = {
  async get(key) {
    const row = await db.get(sql`SELECT value FROM kv_store WHERE key = ${key} AND ${live}`);
    return row ? JSON.parse(row.value) : null;
  },
  async set(key, value, opts) {
    await db.run(sql`
      INSERT INTO kv_store (key, value, expires_at) VALUES (${key}, ${JSON.stringify(value)}, ${exp(opts)})
      ON CONFLICT (key) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at`);
    return true;
  },
  // Writes only if the key is missing (or expired) → true if written.
  async add(key, value, opts) {
    const res = await db.run(sql`
      INSERT INTO kv_store (key, value, expires_at) VALUES (${key}, ${JSON.stringify(value)}, ${exp(opts)})
      ON CONFLICT (key) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at
      WHERE kv_store.expires_at IS NOT NULL AND kv_store.expires_at <= ${nowSec()}
      RETURNING key`);
    return res.rowsAffected > 0;
  },
  // Atomic counter; ttl applies only when the key is created.
  async incr(key, delta = 1, opts) {
    const res = await db.run(sql`
      INSERT INTO kv_store (key, value, expires_at) VALUES (${key}, ${String(delta)}, ${exp(opts)})
      ON CONFLICT (key) DO UPDATE SET
        value = CASE WHEN kv_store.expires_at IS NOT NULL AND kv_store.expires_at <= ${nowSec()}
                     THEN ${String(delta)} ELSE CAST(CAST(kv_store.value AS INTEGER) + ${delta} AS TEXT) END,
        expires_at = CASE WHEN kv_store.expires_at IS NOT NULL AND kv_store.expires_at <= ${nowSec()}
                          THEN excluded.expires_at ELSE kv_store.expires_at END
      RETURNING value`);
    return Number(res.rows[0].value);
  },
  async delete(key) {
    return (await db.run(sql`DELETE FROM kv_store WHERE key = ${key}`)).rowsAffected > 0;
  },
};
export const cache = kv;

// A file to upload (same shape as Telegram Serverless' InputFile).
export class InputFile {
  constructor(bytes, filename, { type } = {}) {
    this.bytes = bytes;
    this.filename = filename;
    this.type = type ?? 'application/octet-stream';
  }
}

// Top-level InputFile params are sent as multipart/form-data, like the Bot API expects.
function encode(params) {
  if (!Object.values(params).some((v) => v instanceof InputFile)) {
    return { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params) };
  }
  const form = new FormData();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    if (v instanceof InputFile) form.append(k, new Blob([v.bytes], { type: v.type }), v.filename);
    else form.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
  }
  return { body: form };
}

const botUrl = (method) => `https://api.telegram.org/bot${getEnv().BOT_TOKEN}/${method}`;

async function call(method, params = {}) {
  const res = await fetch(botUrl(method), { method: 'POST', ...encode(params) });
  const body = await res.json().catch(() => ({ ok: false, error_code: res.status, description: res.statusText }));
  if (!body.ok) throw new BotApiError(body.error_code, body.description, method, body.parameters);
  return body.result;
}

// Same helper as Telegram Serverless: bytes of a file by file_id (two subrequests).
async function getFileContent(fileId) {
  const file = await call('getFile', { file_id: typeof fileId === 'string' ? fileId : fileId?.file_id });
  const res = await fetch(`https://api.telegram.org/file/bot${getEnv().BOT_TOKEN}/${file.file_path}`);
  if (!res.ok) throw new BotApiError(res.status, 'File download failed', 'getFileContent');
  return new Uint8Array(await res.arrayBuffer());
}

// Telegram Bot API with the bot token kept in the Worker secret BOT_TOKEN.
export const api = new Proxy({}, {
  get: (_, method) => (method === 'getFileContent' ? getFileContent : (params) => call(String(method), params)),
});

export const tasks = {
  async enqueue() { throw new Error('tasks.enqueue is not available on Cloudflare; use a Cron Trigger'); },
};

// Facts only Cloudflare knows (tgcloud/lib/system.js reads them for /sistem; absent on
// Telegram Serverless). Limits are the Workers Free plan's (cloudflare/analytics.js).
export const platform = {
  name: 'cloudflare',
  limits: FREE_LIMITS,
  // Account usage today (GraphQL Analytics API); null without CF_ACCOUNT_ID/CF_API_TOKEN.
  usage: () => fetchUsage(getEnv()),
  hasWebhook: true,
  async dbBytes() {
    const res = await getEnv().DB.prepare('SELECT 1').all();
    return res.meta?.size_after ?? null;
  },
  hasBucket: () => !!getEnv().IMAGES,
  async bucketPing() { await getEnv().IMAGES.list({ limit: 1 }); },
  // shortcut: counts at most 5 pages (5000 photos); fine for one shop.
  async bucketUsage() {
    let objects = 0, bytes = 0, cursor, pages = 0;
    do {
      const page = await getEnv().IMAGES.list({ limit: 1000, cursor });
      for (const o of page.objects) { objects++; bytes += o.size; }
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor && ++pages < 5);
    return { objects, bytes, more: !!cursor };
  },
};
