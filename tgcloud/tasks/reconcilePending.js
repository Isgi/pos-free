import { rollbackStalePending } from '../lib/sales.js';

// Runs every 10 minutes (tgcloud.jsonc → schedules). A sale stuck in "pending"
// means a checkout crashed half-way: give its stock back and mark it failed.
export default async function () {
  const count = await rollbackStalePending();
  if (count) console.warn(`Rolled back ${count} unfinished sale(s)`);
}
