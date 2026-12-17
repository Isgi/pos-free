// `sdk` for Cloudflare Workers: the subset of Telegram Serverless' SDK this project
// uses (db, kv, cache, api, EndpointError, BotApiError), so tgcloud/ runs unchanged.
import { db, sql } from './db.js';
import { getEnv } from './env.js';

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

// Telegram Bot API with the bot token kept in the Worker secret BOT_TOKEN.
export const api = new Proxy({}, {
  get: (_, method) => async (params = {}) => {
    const res = await fetch(`https://api.telegram.org/bot${getEnv().BOT_TOKEN}/${String(method)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const body = await res.json().catch(() => ({ ok: false, error_code: res.status, description: res.statusText }));
    if (!body.ok) throw new BotApiError(body.error_code, body.description, String(method), body.parameters);
    return body.result;
  },
});

export const tasks = {
  async enqueue() { throw new Error('tasks.enqueue is not available on Cloudflare; use a Cron Trigger'); },
};
