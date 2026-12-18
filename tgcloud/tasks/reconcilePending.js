import { rollbackStalePending } from '../lib/sales.js';
import { heartbeat } from '../lib/system.js';

// Runs every 10 minutes (tgcloud.jsonc → schedules). A sale stuck in "pending"
// means a checkout crashed half-way: give its stock back and mark it failed.
export default async function () {
  await heartbeat('reconcilePending'); // /sistem shows when jobs last ran
  const count = await rollbackStalePending();
  if (count) console.warn(`Rolled back ${count} unfinished sale(s)`);
}
