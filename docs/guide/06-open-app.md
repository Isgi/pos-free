# 6. Open the app and become the owner

## Set the bot's Main Mini App (in BotFather)

This makes invite links for your staff work.

1. In **@BotFather**, send `/mybots`, tap your bot.
2. Tap **Bot Settings** → **Configure Mini App** → **Enable Mini App**
   (newer BotFather versions may call this *Main Mini App*).
3. Paste your app address (Mini App URL) and send it.

Menu names in BotFather change from time to time. If you can't find it, send a screenshot to your
AI assistant and ask where to tap.

## Open it — and become the owner

**Important:** open the app yourself **before** sharing the bot with anyone.
The first person who opens it becomes the **owner** of the store.

1. Open your bot in Telegram and tap **Open** (next to the message box).
2. Fill in your store name and tap **Start selling**.

You're live! Next: [Owner, staff and stock](07-owner-and-staff.md)

## Cloudflare only: connect the bot's messages (do this last)

Now that you are the owner, your assistant runs `npm run cf:telegram -- https://<your address>`.
It connects the bot to the app, so the bot answers messages (`/laporan`, `/stok`) and shows an
**Open** button. Doing it after you became the owner means nobody else could have claimed the store.
