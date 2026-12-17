// Texts the bot sends (chat messages), in English and Indonesian. Pure (no SDK import).
// The Mini App's texts are in src/locales/; these are only for bot messages.

import { formatMoney, formatQty } from './money.js';

const T = {
  en: {
    hello: 'Hi! Tap "Open" below the message box to open the cashier app.',
    help: 'Commands:\n/laporan – today\'s sales report\n/stok – products running low\n\nTap "Open" to use the cashier app.',
    notAllowed: 'Only the owner or an admin of this store can use this command.',
    openApp: 'Open the app',
    prev: '◀ Previous day', next: 'Next day ▶', today: 'Today',
    report: 'Sales report', sales: 'Transactions', gross: 'Gross', discount: 'Discount', net: 'Net sales',
    top: 'Best sellers', methods: 'Payments', noSales: 'No sales on this day.', cancelled: 'Cancelled checkouts',
    lowTitle: 'Running low', lowNone: 'All products have enough stock 👍', lowAlert: '⚠️ Stock running low',
    stockOff: 'Stock counting is switched off for this store (Manage Store → Store settings).',
    lowOff: 'Low-stock alerts are off. Turn them on in the app: Manage Store → Store settings.',
    summary: '📊 Daily summary', backup: '🗄 Daily backup of your store data (products, sales, staff). Keep this file. Photos saved inside the database are not included.',
    backupTooLarge: '⚠️ Your store data is too big to send as a backup file through Telegram (limit 50 MB). Export it with the developer tools or ask your assistant for help.',
    method: { cash: 'Cash', transfer: 'Transfer', qris: 'QRIS' },
    cmdReport: 'Today\'s sales report', cmdStock: 'Products running low', cmdHelp: 'Help',
  },
  id: {
    hello: 'Halo! Ketuk "Open" / "Buka" di bawah kotak pesan untuk membuka aplikasi kasir.',
    help: 'Perintah:\n/laporan – laporan penjualan hari ini\n/stok – produk yang stoknya menipis\n\nKetuk "Open" untuk membuka aplikasi kasir.',
    notAllowed: 'Perintah ini hanya untuk pemilik atau admin toko.',
    openApp: 'Buka aplikasi',
    prev: '◀ Hari sebelumnya', next: 'Hari berikutnya ▶', today: 'Hari ini',
    report: 'Laporan penjualan', sales: 'Transaksi', gross: 'Kotor', discount: 'Diskon', net: 'Penjualan bersih',
    top: 'Terlaris', methods: 'Pembayaran', noSales: 'Belum ada penjualan di hari ini.', cancelled: 'Pembayaran dibatalkan',
    lowTitle: 'Stok menipis', lowNone: 'Semua produk stoknya cukup 👍', lowAlert: '⚠️ Stok menipis',
    stockOff: 'Hitung stok sedang dimatikan untuk toko ini (Kelola Toko → Pengaturan toko).',
    lowOff: 'Peringatan stok mati. Nyalakan di aplikasi: Kelola Toko → Pengaturan toko.',
    summary: '📊 Ringkasan harian', backup: '🗄 Backup harian data toko Anda (produk, penjualan, karyawan). Simpan file ini. Foto yang tersimpan di dalam database tidak ikut.',
    backupTooLarge: '⚠️ Data toko Anda terlalu besar untuk dikirim sebagai file backup lewat Telegram (batas 50 MB). Minta bantuan asisten AI Anda untuk mengekspornya.',
    method: { cash: 'Tunai', transfer: 'Transfer', qris: 'QRIS' },
    cmdReport: 'Laporan penjualan hari ini', cmdStock: 'Produk yang stoknya menipis', cmdHelp: 'Bantuan',
  },
};

export const langOf = (code) => (code?.toLowerCase().startsWith('id') || code?.toLowerCase().startsWith('in') ? 'id' : 'en');
export const bt = (lang) => T[lang] ?? T.en;

const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

// HTML message for a day report (parse_mode: 'HTML').
export function reportMessage(report, store, lang, title = bt(lang).report) {
  const t = bt(lang);
  const money = (n) => formatMoney(n, store?.currency ?? 'IDR');
  const lines = [`<b>${esc(title)}</b> · ${esc(store?.name ?? '')}`, `📅 ${report.date}`, ''];
  if (!report.count) {
    lines.push(t.noSales);
  } else {
    lines.push(`${t.net}: <b>${money(report.net)}</b>`, `${t.sales}: ${report.count}`);
    if (report.discount) lines.push(`${t.gross}: ${money(report.gross)} · ${t.discount}: ${money(report.discount)}`);
    lines.push('', `<b>${t.methods}</b>`);
    for (const m of report.byMethod) lines.push(`• ${t.method[m.method] ?? m.method}: ${money(m.amount)} (${m.count})`);
    lines.push('', `<b>${t.top}</b>`);
    report.topProducts.forEach((p, i) => lines.push(`${i + 1}. ${esc(p.name)} – ${formatQty(p.quantity)} · ${money(p.amount)}`));
  }
  if (report.cancelled) lines.push('', `${t.cancelled}: ${report.cancelled}`);
  return lines.join('\n');
}

export function lowStockMessage(products, lang, title = bt(lang).lowTitle) {
  const t = bt(lang);
  if (!products.length) return t.lowNone;
  return [`<b>${esc(title)}</b>`, '', ...products.map((p) => `• ${esc(p.name)}: <b>${formatQty(p.stock)}</b> ${esc(p.unit ?? '')}`)].join('\n');
}

// Inline keyboard under a report: previous / next day, and a button that opens the Mini App.
export function reportKeyboard(date, today, bot, lang) {
  const t = bt(lang);
  const shift = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);
  const nav = [{ text: t.prev, callback_data: `rep:${shift(date, -1)}` }];
  if (date < today) nav.push({ text: t.next, callback_data: `rep:${shift(date, 1)}` });
  const rows = [nav];
  if (bot) rows.push([{ text: t.openApp, url: `https://t.me/${bot}?startapp=report` }]);
  return { inline_keyboard: rows };
}
