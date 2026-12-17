# 5. Put the app online

Your AI assistant runs these commands for you. What each one does:

| Command | What it does |
|---|---|
| `npm install` | Downloads the building blocks the app needs (once) |
| `npm test` | Checks that the app works correctly |
| `npm run deploy` | Builds the app and uploads it to your bot |
| `npx tgcloud migrate --safe` | Creates the database tables (products, sales, …). Never deletes data |

After `npm run deploy` you get an address like `https://app123456.tgcloud.ai/`.
That is your **Mini App URL**.

## Connect the URL to your bot (in BotFather)

1. In **@BotFather**, send `/mybots`, tap your bot.
2. Tap **Bot Settings** → **Configure Mini App** → **Enable Mini App**
   (newer BotFather versions may call this *Main Mini App*).
3. Paste the Mini App URL and send it.

Menu names in BotFather change from time to time. If you can't find it, send BotFather a
screenshot to your AI assistant and ask where to tap.

## Open it — and become the owner

**Important:** open the app yourself **before** sharing the bot with anyone.
The first person who opens it becomes the **owner** of the store.

1. Open your bot in Telegram and tap **Open** (next to the message box).
2. Fill in your store name and tap **Start selling**.

You're live! Next: [Owner and staff](06-owner-and-staff.md)
