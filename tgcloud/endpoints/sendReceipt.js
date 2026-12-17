import { api, BotApiError } from 'sdk';
import { endpoint, fail } from '../lib/auth.js';
import { can } from '../lib/permissions.js';
import { getSaleDetail } from '../lib/sales.js';
import { getStore } from '../lib/store.js';
import { receiptLines, receiptText } from '../lib/receipt.js';
import { int } from '../lib/validate.js';
import { langOf } from '../lib/botText.js';

// Sends the receipt to the caller's private chat with the bot
// (used on iPhone and wherever Bluetooth printing isn't available).
export default endpoint('receipt.send', async (input, { user, member }) => {
  const id = int(input, 'id', { required: true, min: 1 });
  const sale = await getSaleDetail(id);
  if (!sale || (sale.cashierId !== user.id && !can(member, 'sale.readAll'))) throw fail('NOT_FOUND', 'Sale not found');
  const store = await getStore();
  const text = receiptText(receiptLines({ store, sale, items: sale.items, payments: sale.payments, cashierName: sale.cashierName, lang: langOf(user.lang) }, 32), 32);
  const escaped = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  try {
    await api.sendMessage({ chat_id: user.id, text: `<pre>${escaped}</pre>`, parse_mode: 'HTML' });
  } catch (e) {
    // 403: the user hasn't allowed the bot to message them yet.
    // 403 = blocked; 400 only when the chat can't be reached. Other 400s are not the user's fault.
    if (e instanceof BotApiError && (e.code === 403 || (e.code === 400 && /chat not found|can't initiate|PEER_ID_INVALID|user is deactivated/i.test(e.description ?? '')))) {
      throw fail('CHAT_NOT_ALLOWED', 'Allow the bot to send you messages, then try again');
    }
    // Telegram down, rate limited (429), or the bot token is wrong (401): a clear message
    // for the cashier instead of a generic server error; the details go to the logs.
    console.error(`sendReceipt: Telegram refused: ${e.code ?? ''} ${e.description ?? e.message}`);
    throw fail('TELEGRAM_UNAVAILABLE', 'Telegram could not deliver the message right now. Try again in a moment.');
  }
  return { sent: true };
});
