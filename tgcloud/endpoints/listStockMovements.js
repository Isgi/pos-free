import { db } from 'sdk';
import { sql } from 'sdk/db';
import { endpoint } from '../lib/auth.js';
import { int } from '../lib/validate.js';

export default endpoint('stock.adjust', async (input) => {
  const productId = int(input, 'productId', { required: true, min: 1 });
  const before = int(input, 'before', { min: 1 }) ?? Number.MAX_SAFE_INTEGER;
  return db.all(sql`
    SELECT m.id, m.type, m.quantity, m.reference_type AS referenceType, m.reference_id AS referenceId,
           m.note, m.created_at AS createdAt, u.name AS userName
    FROM stock_movements m LEFT JOIN users u ON u.id = m.user_id
    WHERE m.product_id = ${productId} AND m.id < ${before}
    ORDER BY m.id DESC LIMIT 50`);
});
