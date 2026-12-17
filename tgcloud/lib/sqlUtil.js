import { sql } from 'sdk/db';

// Joins sql fragments with ", " (for multi-row VALUES lists).
export function joinSql(parts) {
  return parts.reduce((acc, part, i) => (i === 0 ? part : sql`${acc}, ${part}`), sql``);
}

// `IN (?, ?, …)` list of bound values. Plain SQL on purpose: json_each() is not
// documented on Telegram Serverless. Keep lists short (D1: 100 bound values per query).
export function inList(values) {
  return sql`(${joinSql(values.map((v) => sql`${v}`))})`;
}

// Splits rows so each multi-row INSERT stays under D1's 100 bound values per query.
export function chunkRows(rows, valuesPerRow, maxValues = 100) {
  const size = Math.max(1, Math.floor(maxValues / valuesPerRow));
  const out = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
}
