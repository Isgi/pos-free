import { api, kv } from 'sdk';
import { getMember } from './auth.js';
import { can } from './permissions.js';
import { getStore, getBotUsername } from './store.js';
import { buildDailyReport, lowStockProducts } from './report.js';
import { bt, langOf, lowStockMessage, reportKeyboard, reportMessage } from './botText.js';
import { localDate } from './time.js';
import { now } from './util.js';

// Shows the commands in Telegram's menu, once per bot (in English and Indonesian).
async function ensureCommands() {
  if (!(await kv.add('bot:commands:v1', 1))) return;
  let failed = false;
  for (const lang of ['en', 'id']) {
    const t = bt(lang);
    await api.setMyCommands({
      commands: [
        { command: 'laporan', description: t.cmdReport },
        { command: 'stok', description: t.cmdStock },
        { command: 'help', description: t.cmdHelp },
      ],
      ...(lang === 'id' ? { language_code: 'id' } : {}),
    }).catch((e) => { failed = true; console.warn(`setMyCommands failed: ${e.description ?? e.message}`); });
  }
  if (failed) await kv.delete('bot:commands:v1'); // try again on the next message
}

async function staffOnly(from, action) {
  const member = from ? await getMember(from.id) : null;
  return can(member, action);
}

export async function reportReply(date, lang) {
  const store = await getStore();
  const tz = store?.tzOffset ?? 420;
  const today = localDate(now(), tz);
  const day = date && date <= today ? date : today;
  const report = await buildDailyReport(day, tz);
  return {
    text: reportMessage(report, store, lang),
    parse_mode: 'HTML',
    reply_markup: reportKeyboard(day, today, await getBotUsername(api), lang),
  };
}

// handlers/message.js → here. Returns nothing; replies in the chat.
export async function handleCommand(message) {
  const lang = langOf(message.from?.language_code);
  const t = bt(lang);
  const chat_id = message.chat.id;
  const command = (message.text ?? '').trim().split(/\s|@/)[0].toLowerCase();
  await ensureCommands();

  if (command === '/laporan' || command === '/report') {
    if (!(await staffOnly(message.from, 'report.read'))) return api.sendMessage({ chat_id, text: t.notAllowed });
    return api.sendMessage({ chat_id, ...(await reportReply(null, lang)) });
  }
  if (command === '/stok' || command === '/stock') {
    if (!(await staffOnly(message.from, 'stock.adjust'))) return api.sendMessage({ chat_id, text: t.notAllowed });
    const store = await getStore();
    if (store?.stockEnabled === 0) return api.sendMessage({ chat_id, text: t.stockOff });
    if (!(store?.lowStockAt > 0)) return api.sendMessage({ chat_id, text: t.lowOff });
    const low = await lowStockProducts(store.lowStockAt);
    return api.sendMessage({ chat_id, text: lowStockMessage(low, lang), parse_mode: 'HTML' });
  }
  if (command === '/help') return api.sendMessage({ chat_id, text: t.help });
  return api.sendMessage({ chat_id, text: t.hello });
}

// handlers/callback_query.js → here. Buttons under /laporan: "rep:YYYY-MM-DD".
export async function handleButton(query) {
  const lang = langOf(query.from?.language_code);
  const date = /^rep:(\d{4}-\d{2}-\d{2})$/.exec(query.data ?? '')?.[1];
  if (!date || !query.message) return api.answerCallbackQuery({ callback_query_id: query.id });
  if (!(await staffOnly(query.from, 'report.read'))) {
    return api.answerCallbackQuery({ callback_query_id: query.id, text: bt(lang).notAllowed, show_alert: true });
  }
  try {
    await api.editMessageText({ chat_id: query.message.chat.id, message_id: query.message.message_id, ...(await reportReply(date, lang)) })
      .catch((e) => { if (!/not modified/i.test(e.description ?? '')) throw e; });
  } finally {
    // Always stop the button's loading spinner, even when editing failed (old message, outage).
    await api.answerCallbackQuery({ callback_query_id: query.id }).catch(() => {});
  }
}
