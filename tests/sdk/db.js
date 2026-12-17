// Test-only stand-in for the platform's `sdk/db`, backed by node:sqlite.
// It covers only what this project uses: the schema DSL and raw `sql` queries.
import { DatabaseSync } from 'node:sqlite';

class SQL {
  constructor(parts) { this.parts = parts; }
  toQuery() {
    let text = '';
    const params = [];
    for (const p of this.parts) {
      if (p instanceof SQL) { const q = p.toQuery(); text += q.text; params.push(...q.params); }
      else if (p.raw !== undefined) text += p.raw;
      else { text += '?'; params.push(p.value === undefined ? null : p.value); }
    }
    return { text, params };
  }
}

export function sql(strings, ...values) {
  const parts = [];
  strings.forEach((s, i) => {
    parts.push({ raw: s });
    if (i < values.length) parts.push(values[i] instanceof SQL ? values[i] : { value: values[i] });
  });
  return new SQL(parts);
}
sql.raw = (s) => new SQL([{ raw: s }]);

function column(type) {
  return (name, opts) => {
    const c = { type, name, mods: [] };
    c.primaryKey = (o = {}) => { c.mods.push(o.autoIncrement ? 'PRIMARY KEY AUTOINCREMENT' : 'PRIMARY KEY'); return c; };
    c.notNull = () => { c.mods.push('NOT NULL'); return c; };
    c.unique = () => { c.mods.push('UNIQUE'); return c; };
    c.default = (v) => { c.mods.push(`DEFAULT ${typeof v === 'string' ? `'${v}'` : v}`); return c; };
    c.references = () => { throw new Error('foreign keys are not supported'); };
    void opts;
    return c;
  };
}
export const integer = column('INTEGER');
export const text = column('TEXT');
export const real = column('REAL');
const idx = (unique) => (name) => ({ on: (...cols) => ({ index: true, unique, name, cols: cols.map((c) => c.name) }) });
export const index = idx(false);
export const uniqueIndex = idx(true);

export function table(name, cols, extras) {
  for (const [key, c] of Object.entries(cols)) c.name ??= key;
  return { __table: true, name, cols, extras: extras ? Object.values(extras(cols)) : [] };
}

export function ddl(schema) {
  const out = [];
  for (const t of Object.values(schema).filter((x) => x?.__table)) {
    const cols = Object.values(t.cols).map((c) => [c.name, c.type, ...c.mods].join(' '));
    out.push(`CREATE TABLE ${t.name} (${cols.join(', ')});`);
    for (const i of t.extras) out.push(`CREATE ${i.unique ? 'UNIQUE ' : ''}INDEX ${i.name} ON ${t.name} (${i.cols.join(', ')});`);
  }
  return out.join('\n');
}

let conn = new DatabaseSync(':memory:');
export function resetDb(schema) {
  conn = new DatabaseSync(':memory:');
  conn.exec(ddl(schema));
}
const plain = (r) => (r ? { ...r } : null);
const q = (s) => (s instanceof SQL ? s.toQuery() : { text: s, params: [] });

export const db = {
  async run(s) {
    const { text, params } = q(s);
    const stmt = conn.prepare(text);
    if (/\breturning\b/i.test(text)) {
      const rows = stmt.all(...params).map(plain);
      return { rowsAffected: rows.length, lastInsertRowid: 0, rows };
    }
    const r = stmt.run(...params);
    return { rowsAffected: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid), rows: [] };
  },
  async all(s) { const { text, params } = q(s); return conn.prepare(text).all(...params).map(plain); },
  async get(s) { const { text, params } = q(s); return plain(conn.prepare(text).get(...params)); },
};
export default db;
