import { sql } from 'sdk/db';

// Joins sql fragments with ", " (for multi-row VALUES lists).
export function joinSql(parts) {
  return parts.reduce((acc, part, i) => (i === 0 ? part : sql`${acc}, ${part}`), sql``);
}
