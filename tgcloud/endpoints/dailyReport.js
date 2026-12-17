import { db } from 'sdk';
import { sql } from 'sdk/db';
import { endpoint, fail } from '../lib/auth.js';
import { text } from '../lib/validate.js';
import { getStore } from '../lib/store.js';
import { dayRange, localDate, previousDays } from '../lib/time.js';
import { now } from '../lib/util.js';

// Totals for one local day (default today) + the last 7 days for the chart.
export default endpoint('report.read', async (input) => {
  const store = await getStore();
  const tz = store?.tzOffset ?? 420;
  const date = text(input, 'date', { max: 10 }) ?? localDate(now(), tz);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw fail('INVALID_INPUT', 'date must be YYYY-MM-DD', { field: 'date' });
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
});
