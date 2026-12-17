import { handleButton } from '../lib/botCommands.js';

// Inline buttons under bot messages (e.g. previous/next day on /laporan).
export default async function (query) {
  await handleButton(query);
}
