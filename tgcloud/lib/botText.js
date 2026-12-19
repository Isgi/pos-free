// Texts the bot sends (chat messages), in English and Indonesian. Pure (no SDK import).
// The Mini App's texts are in src/locales/; these are only for bot messages.

import { formatMoney, formatQty } from './money.js';

const T = {
  en: {
    hello: 'Hi! Tap "Open" below the message box to open the cashier app.',
    help: 'Store data:\n/toko – menu with buttons\n/laporan – today\'s sales report\n/stok – products running low\n\nApp (owner only):\n/sistem – health check and usage (database, storage, backup)\n\nTap "Open" to use the cashier app.',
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
    cmdStore: 'Store data (buttons)', cmdSystem: 'App health and usage (owner)',
    storeMenu: '<b>Store data</b>\nChoose:', btnReport: '📊 Today\'s report', btnStock: '📦 Running low',
    ownerOnly: 'Only the store owner can use this command.',
    sysHealthBtn: '🩺 Health', sysUsageBtn: '📈 Usage', sysHealth: '🩺 App health', sysUsage: '📈 App usage',
    sysPlatform: 'Platform', sysDatabase: 'Database', sysStore: 'Store', sysStoreMissing: 'not set up yet',
    sysBotApi: 'Telegram bot', sysWebhook: 'Bot messages (webhook)', sysWebhookMissing: 'not set; run npm run cf:telegram -- <url>',
    sysWebhookPending: (n) => `${n} waiting`, sysR2: 'R2 photo storage', sysTgFiles: 'Photos on Telegram', sysNotUsed: 'not used yet',
    sysJobs: 'Background jobs', sysLastRun: (a) => `last run ${a}`, sysNever: 'never yet', sysPending: 'Unfinished checkouts',
    sysBackup: 'Daily backup', sysOff: 'off', sysCheckedAt: (d) => `Checked ${d}`,
    agoMin: (n) => `${n} min ago`, agoHour: (n) => `${n} h ago`, agoDay: (n) => `${n} days ago`,
    sysSize: 'Size', sysRows: 'Rows', sysRowList: (r) => `${r.products} products, ${r.categories} categories, ${r.sales} sales, ${r.saleItems} sale lines, ${r.movements} stock changes, ${r.members} staff`,
    sysPhotos: 'Product photos', sysPhotosDb: 'Inside the database', sysFiles: 'files', sysNotConnected: 'not connected',
    sysLastBackup: 'Last backup',
    thousands: ',', limTitle: 'Free plan limits', limScope: '(whole Cloudflare account; per day from 00:00 UTC, R2 per month)',
    limNoToken: 'not connected. Ask your AI assistant to "connect Cloudflare usage" (needs a read-only token).',
    limRequests: 'Requests today', limCpu: 'CPU per request (slowest 1%)', limRowsRead: 'Database rows read today', limRowsWritten: 'Database rows written today',
    limR2A: 'R2 uploads/lists this month', limR2B: 'R2 reads this month', limErrors: 'Failed requests today',
    limAlert: '⚠️ Close to the Cloudflare free limit', limAlertHint: 'At 100% the app stops working until the limit resets. Send /sistem to see details, or ask your AI assistant.',
  },
  id: {
    hello: 'Halo! Ketuk "Open" / "Buka" di bawah kotak pesan untuk membuka aplikasi kasir.',
    help: 'Data toko:\n/toko – menu dengan tombol\n/laporan – laporan penjualan hari ini\n/stok – produk yang stoknya menipis\n\nAplikasi (khusus pemilik):\n/sistem – cek kesehatan dan pemakaian (database, penyimpanan, backup)\n\nKetuk "Open" untuk membuka aplikasi kasir.',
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
    cmdStore: 'Data toko (tombol)', cmdSystem: 'Kesehatan dan pemakaian aplikasi (pemilik)',
    storeMenu: '<b>Data toko</b>\nPilih:', btnReport: '📊 Laporan hari ini', btnStock: '📦 Stok menipis',
    ownerOnly: 'Perintah ini hanya untuk pemilik toko.',
    sysHealthBtn: '🩺 Kesehatan', sysUsageBtn: '📈 Pemakaian', sysHealth: '🩺 Kesehatan aplikasi', sysUsage: '📈 Pemakaian aplikasi',
    sysPlatform: 'Platform', sysDatabase: 'Database', sysStore: 'Toko', sysStoreMissing: 'belum diatur',
    sysBotApi: 'Bot Telegram', sysWebhook: 'Pesan bot (webhook)', sysWebhookMissing: 'belum dipasang; jalankan npm run cf:telegram -- <url>',
    sysWebhookPending: (n) => `${n} antre`, sysR2: 'Penyimpanan foto R2', sysTgFiles: 'Foto di Telegram', sysNotUsed: 'belum dipakai',
    sysJobs: 'Tugas latar belakang', sysLastRun: (a) => `terakhir ${a}`, sysNever: 'belum pernah', sysPending: 'Pembayaran menggantung',
    sysBackup: 'Backup harian', sysOff: 'mati', sysCheckedAt: (d) => `Dicek ${d}`,
    agoMin: (n) => `${n} menit lalu`, agoHour: (n) => `${n} jam lalu`, agoDay: (n) => `${n} hari lalu`,
    sysSize: 'Ukuran', sysRows: 'Jumlah data', sysRowList: (r) => `${r.products} produk, ${r.categories} kategori, ${r.sales} penjualan, ${r.saleItems} baris penjualan, ${r.movements} perubahan stok, ${r.members} karyawan`,
    sysPhotos: 'Foto produk', sysPhotosDb: 'Di dalam database', sysFiles: 'file', sysNotConnected: 'tidak tersambung',
    sysLastBackup: 'Backup terakhir',
    thousands: '.', limTitle: 'Batas paket gratis', limScope: '(seluruh akun Cloudflare; per hari mulai 00:00 UTC = 07:00 WIB, R2 per bulan)',
    limNoToken: 'belum tersambung. Minta asisten AI Anda "sambungkan pemakaian Cloudflare" (perlu token baca-saja).',
    limRequests: 'Request hari ini', limCpu: 'CPU per request (1% terlambat)', limRowsRead: 'Baris database dibaca hari ini', limRowsWritten: 'Baris database ditulis hari ini',
    limR2A: 'Upload/daftar R2 bulan ini', limR2B: 'Baca R2 bulan ini', limErrors: 'Request gagal hari ini',
    limAlert: '⚠️ Mendekati batas gratis Cloudflare', limAlertHint: 'Di 100% aplikasi berhenti bekerja sampai batasnya direset. Kirim /sistem untuk detail, atau tanya asisten AI Anda.',
  },
};

export const langOf = (code) => (code?.toLowerCase().startsWith('id') || code?.toLowerCase().startsWith('in') ? 'id' : 'en');
export const bt = (lang) => T[lang] ?? T.en;

export const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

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
