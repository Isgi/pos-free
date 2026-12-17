// `sdk/db` for Cloudflare D1. Same result shapes as Telegram Serverless:
// run → { rowsAffected, lastInsertRowid, rows }, all → rows, get → row | null.
import { SQL } from './sql.js';
import { getEnv } from './env.js';

export * from './sql.js';

function prepare(s) {
  const { text, params } = s instanceof SQL ? s.toQuery() : { text: s, params: [] };
  const values = params.map((v) => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : v));
  return { text, stmt: getEnv().DB.prepare(text).bind(...values) };
}

export const db = {
  async run(s) {
    const { text, stmt } = prepare(s);
    const res = await stmt.all();
    const rows = res.results ?? [];
    // With RETURNING, the returned rows are the affected rows.
    const rowsAffected = /\breturning\b/i.test(text) ? rows.length : res.meta?.changes ?? 0;
    return { rowsAffected, lastInsertRowid: res.meta?.last_row_id ?? 0, rows };
  },
  async all(s) { return (await prepare(s).stmt.all()).results ?? []; },
  async get(s) { return (await prepare(s).stmt.first()) ?? null; },
};
export default db;
