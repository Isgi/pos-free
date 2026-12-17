import { db } from 'sdk';
import { sql } from 'sdk/db';
import { endpoint } from '../lib/auth.js';
import { can } from '../lib/permissions.js';
import { int } from '../lib/validate.js';

// Completed sales, newest first, 30 per page. Pass the last id as `before` for the next page.
// Cashiers only get their own sales.
export default endpoint('sale.create', async (input, { user, member }) => {
  const from = int(input, 'from', { min: 0 }) ?? 0;
  const to = int(input, 'to', { min: 0 }) ?? Number.MAX_SAFE_INTEGER;
  const before = int(input, 'before', { min: 1 }) ?? Number.MAX_SAFE_INTEGER;
  const mine = can(member, 'sale.readAll') ? sql`1 = 1` : sql`s.cashier_id = ${user.id}`;
  return db.all(sql`
    SELECT s.id, s.receipt_number AS receiptNumber, s.total, s.status, s.created_at AS createdAt,
           s.cashier_id AS cashierId, u.name AS cashierName,
           (SELECT group_concat(method) FROM payments p WHERE p.sale_id = s.id) AS methods
    FROM sales s LEFT JOIN users u ON u.id = s.cashier_id
    WHERE s.status = 'completed' AND s.created_at >= ${from} AND s.created_at < ${to} AND s.id < ${before} AND ${mine}
    ORDER BY s.id DESC LIMIT 30`);
});
