import { endpoint } from '../lib/auth.js';
import { text } from '../lib/validate.js';
import { getStore } from '../lib/store.js';
import { buildDailyReport } from '../lib/report.js';
import { localDate } from '../lib/time.js';
import { now } from '../lib/util.js';

// Totals for one local day (default today) + the last 7 days for the chart.
export default endpoint('report.read', async (input) => {
  const store = await getStore();
  const tz = store?.tzOffset ?? 420;
  const date = text(input, 'date', { max: 10 }) ?? localDate(now(), tz);
  return buildDailyReport(date, tz); // impossible dates → INVALID_INPUT (ValidationError)
});
