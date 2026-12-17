import { db } from 'sdk';
import { sql } from 'sdk/db';

// Everything needed to restore the store, as one JSON document.
// Product photos stored inline (data URLs) are left out to keep the file small;
// Telegram/R2 photo references are kept. One query per table.
// shortcut: whole tables in memory; for stores with ~50k+ sales, split by month.
export const BACKUP_TABLES = ['store', 'users', 'members', 'categories', 'products', 'stock_movements', 'sales', 'sale_items', 'payments'];

export async function exportBackup() {
  const tables = {};
  for (const name of BACKUP_TABLES) {
    tables[name] = await db.all(sql`SELECT * FROM ${sql.raw(name)}`);
  }
  for (const p of tables.products) if (typeof p.image === 'string' && p.image.startsWith('data:')) p.image = null;
  return { app: 'pos-free', version: 1, exportedAt: Math.floor(Date.now() / 1000), tables };
}

// UTF-8 bytes (TextEncoder may be missing in some runtimes).
export function utf8(text) {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text);
  const out = [];
  for (const ch of text) {
    let c = ch.codePointAt(0);
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return Uint8Array.from(out);
}
