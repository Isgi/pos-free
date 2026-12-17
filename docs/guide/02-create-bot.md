# 2. Create your Telegram bot

A **bot** is a special Telegram account. Your POS app lives "inside" it.

1. In Telegram, search for **@BotFather** (it has a blue check mark) and open it.
2. Send `/newbot`.
3. Type a display name, for example `Warung Bu Sri POS`.
4. Type a username that ends with `bot`, for example `warungbusri_pos_bot`.
   If it's taken, try another one.
5. BotFather replies "Done!". You now have a bot. Write down its username.

BotFather also shows a long **bot token** (`123456:ABC…`). It works like a password for your bot:
- **Telegram Serverless:** not needed.
- **Cloudflare:** needed once — you will type it into your own terminal (never into a chat).

Next: [Choose where the app runs](03-choose-platform.md)
