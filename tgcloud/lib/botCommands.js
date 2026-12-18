import { api, kv } from 'sdk';
import { getMember } from './auth.js';
import { can } from './permissions.js';
import { getStore, getBotUsername } from './store.js';
import { buildDailyReport, lowStockProducts } from './report.js';
import { bt, langOf, lowStockMessage, reportKeyboard, reportMessage } from './botText.js';
import { localDate } from './time.js';
import { now } from './util.js';
import { healthReport, usageReport } from './system.js';

// Shows the commands in Telegram's menu, once per bot (in English and Indonesian).
async function ensureCommands() {
  if (!(await kv.add('bot:commands:v2', 1))) return;
  let failed = false;
  for (const lang of ['en', 'id']) {
    const t = bt(lang);
    await api.setMyCommands({
      commands: [
        { command: 'toko', description: t.cmdStore },
        { command: 'laporan', description: t.cmdReport },
        { command: 'stok', description: t.cmdStock },
        { command: 'sistem', description: t.cmdSystem },
        { command: 'help', description: t.cmdHelp },
      ],
      ...(lang === 'id' ? { language_code: 'id' } : {}),
    }).catch((e) => { failed = true; console.warn(`setMyCommands failed: ${e.description ?? e.message}`); });
  }
  if (failed) await kv.delete('bot:commands:v2'); // try again on the next message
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

async function stockReply(lang) {
  const t = bt(lang);
  const store = await getStore();
  if (store?.stockEnabled === 0) return { text: t.stockOff };
  if (!(store?.lowStockAt > 0)) return { text: t.lowOff };
  return { text: lowStockMessage(await lowStockProducts(store.lowStockAt), lang), parse_mode: 'HTML' };
}

async function storeMenu(lang) {
  const t = bt(lang);
  const bot = await getBotUsername(api);
  const rows = [[{ text: t.btnReport, callback_data: 'biz:report' }, { text: t.btnStock, callback_data: 'biz:stock' }]];
  if (bot) rows.push([{ text: t.openApp, url: `https://t.me/${bot}?startapp=home` }]);
  return { text: t.storeMenu, parse_mode: 'HTML', reply_markup: { inline_keyboard: rows } };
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
    return api.sendMessage({ chat_id, ...(await stockReply(lang)) });
  }
  if (command === '/toko' || command === '/store') {
    if (!(await staffOnly(message.from, 'report.read'))) return api.sendMessage({ chat_id, text: t.notAllowed });
    return api.sendMessage({ chat_id, ...(await storeMenu(lang)) });
  }
  if (['/sistem', '/system', '/cek', '/health'].includes(command)) {
    if (!(await staffOnly(message.from, 'system.read'))) return api.sendMessage({ chat_id, text: t.ownerOnly });
    return api.sendMessage({ chat_id, ...(await healthReport(lang)) });
  }
  if (command === '/pemakaian' || command === '/usage') {
    if (!(await staffOnly(message.from, 'system.read'))) return api.sendMessage({ chat_id, text: t.ownerOnly });
    return api.sendMessage({ chat_id, ...(await usageReport(lang)) });
  }
  if (command === '/help') return api.sendMessage({ chat_id, text: t.help });
  return api.sendMessage({ chat_id, text: t.hello });
}

// handlers/callback_query.js → here. Buttons:
//   "rep:YYYY-MM-DD" (day under a report), "biz:report" / "biz:stock" (/toko menu),
//   "sys:health" / "sys:usage" (/sistem, owner only).
const BUTTON_RULE = { rep: 'report.read', biz: 'report.read', sys: 'system.read' };

export async function handleButton(query) {
  const lang = langOf(query.from?.language_code);
  const t = bt(lang);
  const data = query.data ?? '';
  const [kind, arg] = data.split(':');
  const valid = (kind === 'rep' && /^\d{4}-\d{2}-\d{2}$/.test(arg ?? '')) || (kind === 'biz' && ['report', 'stock'].includes(arg)) || (kind === 'sys' && ['health', 'usage'].includes(arg));
  if (!valid || !query.message) return api.answerCallbackQuery({ callback_query_id: query.id });
  if (!(await staffOnly(query.from, BUTTON_RULE[kind]))) {
    return api.answerCallbackQuery({ callback_query_id: query.id, text: kind === 'sys' ? t.ownerOnly : t.notAllowed, show_alert: true });
  }
  const chat_id = query.message.chat.id;
  const edit = async (reply) => api.editMessageText({ chat_id, message_id: query.message.message_id, ...reply })
    .catch((e) => { if (!/not modified/i.test(e.description ?? '')) throw e; });
  try {
    if (kind === 'rep') await edit(await reportReply(arg, lang));
    else if (kind === 'sys') await edit(arg === 'health' ? await healthReport(lang) : await usageReport(lang));
    // The /toko menu stays, so each tap sends a new message.
    else if (arg === 'report') await api.sendMessage({ chat_id, ...(await reportReply(null, lang)) });
    else {
      if (!(await staffOnly(query.from, 'stock.adjust'))) throw Object.assign(new Error('not allowed'), { quiet: true });
      await api.sendMessage({ chat_id, ...(await stockReply(lang)) });
    }
  } catch (e) {
    if (!e.quiet) throw e;
  } finally {
    // Always stop the button's loading spinner, even when editing failed (old message, outage).
    await api.answerCallbackQuery({ callback_query_id: query.id }).catch(() => {});
  }
}
