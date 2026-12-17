import { api, InputFile, BotApiError } from 'sdk';
import { parseDataUrl, toDataUrl } from './base64.js';

// Product photos can live on Telegram's file servers (free, no size limit for us)
// instead of in the database. The photo is sent to the uploader's chat with the
// bot, its file_id is kept, and the message is deleted right away; the file stays.
// Stored value: "tg:<file_id>". If the bot can't message the user yet, the photo
// stays in the database as a data URL (the caller handles that fallback).

export const TG_PREFIX = 'tg:';

export async function uploadToTelegram(dataUrl, chatId) {
  const parsed = parseDataUrl(dataUrl);
  if (!parsed) return null;
  try {
    const msg = await api.sendPhoto({
      chat_id: chatId,
      photo: new InputFile(parsed.bytes, 'product.jpg', { type: parsed.type }),
      disable_notification: true,
    });
    const sizes = msg.photo ?? [];
    const fileId = sizes[sizes.length - 1]?.file_id;
    await api.deleteMessage({ chat_id: chatId, message_id: msg.message_id }).catch(() => {});
    return fileId ? `${TG_PREFIX}${fileId}` : null;
  } catch (e) {
    // 403: user never started the bot; network/5xx: Telegram unreachable. Either way the
    // caller keeps the photo in the database instead of failing the whole save.
    console.warn(`photo upload to Telegram failed: ${e instanceof BotApiError ? e.description : e.message}`);
    return null;
  }
}

// Turns a stored value into something an <img> can show. Telegram file URLs contain
// the bot token, so the bytes are downloaded here and returned as a data URL.
export async function displayable(value) {
  if (typeof value !== 'string' || !value.startsWith(TG_PREFIX)) return value;
  try {
    const bytes = await api.getFileContent(value.slice(TG_PREFIX.length));
    return toDataUrl('image/jpeg', bytes);
  } catch (e) {
    console.warn(`photo download failed: ${e.description ?? e.message}`);
    return null;
  }
}
