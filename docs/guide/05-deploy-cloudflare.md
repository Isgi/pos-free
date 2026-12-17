# 5. Deploy to Cloudflare

**Cloudflare** runs your app for free on its network. One "Worker" serves the app and its API;
**D1** is the database. Your address will be `https://<name>.<your-name>.workers.dev`.

## 1. Create a Cloudflare account

Sign up at [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up) and confirm your email.
No credit card needed.

## 2. Let your computer use the account

Your AI assistant runs `npx wrangler login`. A browser page opens — tap **Allow**.
(`wrangler` is Cloudflare's upload tool.)

## 3. Put it online (your assistant runs these)

| Command | What it does |
|---|---|
| `npm install` | Downloads the building blocks (once) |
| `npm test` | Checks that the app works |
| `npm run deploy:cloudflare` | Builds the app, creates the database and uploads everything |
| `npm run cf:db` | Creates the database tables. Never deletes data |

**Name your app first.** In `wrangler.toml` your assistant changes `name` and `database_name` from
`pos-free` to your own name (e.g. `warungbusri`). Each shop in the same Cloudflare account needs its own.

The first time, Cloudflare may ask you to choose your **workers.dev name** (e.g. `warungbusri`).
It becomes part of your address. If your assistant says so, open
[Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages) and pick one.

## 4. Give the app your bot token (you type this)

The app needs your **bot token** (from [step 2](02-create-bot.md)) to send receipts and check
who is using it. It is stored encrypted in Cloudflare, not on your computer and not in a chat.

1. Open a terminal and go to the app folder (your assistant tells you the line), e.g. `cd ~/my-pos`.
2. Type `npx wrangler secret put BOT_TOKEN`, paste the bot token, press Enter.
3. Tell your AI assistant "done".

## 5. Connect the bot — later

Don't do this yet. First set up the Mini App in BotFather and open the app yourself
([next page](06-open-app.md)). Connecting the bot comes last there.

**If the database was not created:** `npx wrangler d1 create <your name>`, copy the printed
`database_id` into `wrangler.toml` under `[[d1_databases]]`, then deploy again.

## Optional: bigger product photos with R2

By default photos are kept small in the database. **R2** stores them as files and loads faster.
It's free up to 10 GB, but Cloudflare asks for a payment method to turn it on.
Ask your assistant: *"Turn on R2 for photos"*.

## Free limits

100,000 requests per day (plenty for a shop), 500 MB database, up to 40 different products per
sale, and 5 scheduled jobs per Cloudflare account (this app uses 1).

Next: [Open the app and become the owner](06-open-app.md)
