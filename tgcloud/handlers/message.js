import { handleCommand } from '../lib/botCommands.js';

// Private messages to the bot: /laporan, /stok, /help; anything else gets a hint
// to tap "Open". Logic lives in lib/botCommands.js (shared with Cloudflare).
export default async function (message) {
  if (message.chat?.type !== 'private') return;
  await handleCommand(message);
}
