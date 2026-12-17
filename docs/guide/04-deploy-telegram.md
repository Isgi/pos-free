# 4. Deploy to Telegram Serverless

**Telegram Serverless** runs your app on Telegram's own computers. The database (your products and
sales) is stored there too.

## Turn on Serverless

1. In **@BotFather**, send `/mybots` and tap your bot (or tap **Open** next to the message box
   and pick your bot).
2. Tap **Serverless** and turn it **on**. If you don't see it, Telegram may still need to approve
   it for your bot — use [Cloudflare](05-deploy-cloudflare.md) meanwhile.
3. Tap **CLI Access** → **Access token**. It starts with `app` (like `app123456:xxxx`).

This **access token** is a password. Don't send it in any chat — not even to your AI assistant.

## Connect the project to your bot (you type this)

1. Open a terminal (Mac: *Terminal*; Windows: *PowerShell*).
2. Go to the app folder (your AI assistant tells you the exact line), e.g. `cd ~/my-pos`.
3. Type `npx tgcloud login`, paste the access token and press Enter.
   Nothing may appear while you paste — that's normal.
4. Tell your AI assistant "done".

## Put it online (your assistant runs these)

| Command | What it does |
|---|---|
| `npm install` | Downloads the building blocks (once) |
| `npm test` | Checks that the app works |
| `npm run deploy:telegram` | Builds the app and uploads it to your bot |
| `npx tgcloud migrate --safe` | Creates the database tables. Never deletes data |

You get an address like `https://app123456.tgcloud.ai/` — your **Mini App URL**.

Next: [Open the app and become the owner](06-open-app.md)
