import { db } from 'sdk';
import { sql } from 'sdk/db';
import { dayRange, localDate, previousDays } from './time.js';
import { TRACKED } from './catalog.js';

// Totals for one local day + the 7 days ending on it. Used by the Report screen
// (endpoints/dailyReport), the /laporan bot command and the daily summary. 6 queries.
export async function buildDailyReport(date, tz) {
  const [start, end] = dayRange(date, tz);
  const summary = await db.get(sql`
    SELECT count(*) AS count, coalesce(sum(subtotal), 0) AS gross, coalesce(sum(discount), 0) AS discount,
           coalesce(sum(total), 0) AS net
    FROM sales WHERE status = 'completed' AND created_at >= ${start} AND created_at < ${end}`);
  const cancelled = await db.get(sql`
    SELECT count(*) AS count FROM sales WHERE status = 'failed' AND created_at >= ${start} AND created_at < ${end}`);
  const byMethod = await db.all(sql`
    SELECT p.method, count(*) AS count, sum(p.amount) AS amount
    FROM payments p JOIN sales s ON s.id = p.sale_id
    WHERE s.status = 'completed' AND s.created_at >= ${start} AND s.created_at < ${end}
    GROUP BY p.method ORDER BY amount DESC`);
  const topProducts = await db.all(sql`
    SELECT i.product_id AS productId, i.product_name AS name, sum(i.quantity) AS quantity, sum(i.subtotal) AS amount
    FROM sale_items i JOIN sales s ON s.id = i.sale_id
    WHERE s.status = 'completed' AND s.created_at >= ${start} AND s.created_at < ${end}
    GROUP BY i.product_id ORDER BY amount DESC LIMIT 5`);

  const days = previousDays(date, 7);
  const [weekStart] = dayRange(days[0], tz);
  const rows = await db.all(sql`
    SELECT (created_at + ${tz * 60}) / 86400 AS day, sum(total) AS amount, count(*) AS count
    FROM sales WHERE status = 'completed' AND created_at >= ${weekStart} AND created_at < ${end}
    GROUP BY day`);
  const byDay = new Map(rows.map((r) => [localDate(r.day * 86400, 0), r]));
  const week = days.map((d) => ({ date: d, amount: byDay.get(d)?.amount ?? 0, count: byDay.get(d)?.count ?? 0 }));

  return { date, ...summary, cancelled: cancelled.count, byMethod, topProducts, week };
}

// Active, stock-tracked products at or below the alert level (1 query).
export async function lowStockProducts(level, limit = 30) {
  return db.all(sql`
    SELECT id, name, stock, unit FROM products
    WHERE is_active = 1 AND ${TRACKED} AND stock <= ${level}
    ORDER BY stock, name LIMIT ${limit}`);
}
