import { api, db } from 'sdk';
import { sql } from 'sdk/db';
import { ownerIds } from './store.js';
import { bt, langOf, lowStockMessage } from './botText.js';

// Sends an HTML message to every active owner. Never throws: a notification must
// not break the sale or job that triggered it (the owner may not have started the bot).
// Returns { sent, retry }: retry = nobody got it because of a temporary problem
// (not 400/403, which mean "owner has not started the bot / blocked it").
export async function notifyOwners(makeText, extra = {}) {
  let sent = 0;
  let transient = false;
  let owners = [];
  try {
    owners = await ownerIds();
  } catch (e) {
    console.warn(`notify: could not read owners: ${e.description ?? e.message}`);
    return { sent: 0, retry: true };
  }
  for (const id of owners) {
    try {
      const user = await db.get(sql`SELECT lang FROM users WHERE id = ${id}`);
      await api.sendMessage({ chat_id: id, text: makeText(langOf(user?.lang)), parse_mode: 'HTML', ...extra });
      sent++;
    } catch (e) {
      if (![400, 403].includes(e.code)) transient = true;
      console.warn(`notify owner ${id} failed: ${e.description ?? e.message}`);
    }
  }
  return { sent, retry: sent === 0 && transient };
}

// Products whose stock just went from above the alert level to at/below it.
export function crossedLowStock(lines, level) {
  if (!(level > 0)) return [];
  return lines
    .filter((l) => l.product.trackStock && l.product.stock > level && l.product.stock - l.quantity <= level)
    .map((l) => ({ name: l.product.name, stock: Math.round((l.product.stock - l.quantity) * 1000) / 1000, unit: l.product.unit }));
}

// Called after a sale is saved: whatever goes wrong here must not turn a completed
// sale into an error screen (the cashier would ring it up again).
export async function alertLowStock(lines, store) {
  try {
    const low = crossedLowStock(lines, store?.lowStockAt);
    if (low.length) await notifyOwners((lang) => lowStockMessage(low, lang, bt(lang).lowAlert));
  } catch (e) {
    console.warn(`low-stock alert failed: ${e.description ?? e.message}`);
  }
}
