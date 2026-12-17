import { db } from 'sdk';
import { sql } from 'sdk/db';
import { endpoint, fail } from '../lib/auth.js';
import { text, int } from '../lib/validate.js';
import { now } from '../lib/util.js';

export default endpoint('catalog.write', async (input) => {
  const id = int(input, 'id', { min: 1 });
  const name = text(input, 'name', { required: true, max: 60 });
  const sort = int(input, 'sort', { min: 0, max: 10000 }) ?? 0;
  if (id) {
    const res = await db.run(sql`UPDATE categories SET name = ${name}, sort = ${sort} WHERE id = ${id} AND is_active = 1`);
    if (!res.rowsAffected) throw fail('NOT_FOUND', 'Category not found');
    return { id, name, sort };
  }
  const res = await db.run(sql`
    INSERT INTO categories (name, sort, created_at) VALUES (${name}, ${sort}, ${now()}) RETURNING id`);
  return { id: res.rows[0].id, name, sort };
});
