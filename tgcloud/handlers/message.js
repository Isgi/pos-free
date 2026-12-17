import { api } from 'sdk';

// Any message to the bot: reply with a button that opens the POS Mini App.
// The button uses the Mini App URL set in @BotFather (Main Mini App).
export default async function (message) {
  if (message.chat.type !== 'private') return;
  const lang = message.from?.language_code?.startsWith('id') ? 'id' : 'en';
  const text = lang === 'id'
    ? 'Halo! Ketuk tombol "Open" / "Buka" di bawah untuk membuka aplikasi kasir.'
    : 'Hi! Tap the "Open" button below to open the cashier app.';
  await api.sendMessage({ chat_id: message.chat.id, text });
}
