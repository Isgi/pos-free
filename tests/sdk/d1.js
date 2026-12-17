// Test-only Cloudflare D1 stand-in backed by node:sqlite (same API subset the adapter uses).
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';

const plain = (r) => (r ? { ...r } : null);

export class FakeD1 {
  constructor() { this.conn = new DatabaseSync(':memory:'); }
  exec(text) { this.conn.exec(text); }
  prepare(text) {
    const conn = this.conn;
    let params = [];
    const stmt = {
      bind(...values) {
        if (values.length > 100) throw new Error(`D1_ERROR: too many SQL variables (${values.length} > 100)`);
        params = values;
        return stmt;
      },
      async all() {
        const s = conn.prepare(text);
        if (/^\s*(select|with)\b/i.test(text) || /\breturning\b/i.test(text)) {
          const results = s.all(...params).map(plain);
          return { results, success: true, meta: { changes: results.length, last_row_id: 0 } };
        }
        const r = s.run(...params);
        return { results: [], success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
      },
      async first() { return plain(conn.prepare(text).get(...params)); },
    };
    return stmt;
  }
}

const dir = new URL('../../cloudflare/migrations/', import.meta.url);
export function migrationFiles() {
  return readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
}
export function applyMigrations(d1) {
  for (const f of migrationFiles()) d1.exec(readFileSync(new URL(f, dir), 'utf8'));
  return d1;
}
