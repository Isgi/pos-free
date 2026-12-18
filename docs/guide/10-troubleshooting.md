# 10. Problems and updates

| Problem | What to do |
|---|---|
| `node: command not found` | Install Node.js ([step 1](01-prerequisites.md)), then reopen the terminal |
| `npx tgcloud login` says the token is invalid | Copy the **access token** again from BotFather → Serverless → CLI Access (it starts with `app`, not the bot token) |
| No **Serverless** in BotFather | Telegram hasn't approved it for your bot yet. Use [Cloudflare](05-deploy-cloudflare.md) |
| Cloudflare: "Open this app from Telegram" or nothing loads | The bot token is missing or wrong. Run `npx wrangler secret put BOT_TOKEN` again with the right token, then ask your assistant to run `npm run cf:telegram -- <your address>` |
| Cloudflare: the bot doesn't answer messages | Ask your assistant to run `npm run cf:telegram -- <your address>` again |
| The bot doesn't show an **Open** button | Set the Mini App URL in BotFather ([step 6](06-open-app.md)) |
| "No access yet" when *you* open it | Someone else opened the app first and became owner. Note the **Telegram ID** shown on that screen and ask your AI assistant to make you the owner (Telegram: `npx tgcloud run tasks/setOwner '{ userId: <your id> }'`; Cloudflare: a one-time database change, see the skill's *Staff* section) |
| A staff member sees "invite link already used or expired" | Make a new invite link |
| "Allow the bot to send you messages" | Open the bot chat, press **Start**, try again |
| No daily summary, backup or stock alert | Open the bot chat and press **Start**; check ☰ → Manage Store → Store settings → *Messages from the bot* |
| Lost data, have a backup file | Send the backup file to your AI assistant's folder and ask it to restore (Cloudflare) |
| Changes don't appear in Telegram | Deploy again (`npm run deploy:telegram` or `npm run deploy:cloudflare`), then close and reopen the Mini App |
| `push` says the cloud has changed (Telegram) | Someone deployed from another computer. Run `npx tgcloud pull` first |

## Your data

Products, sales and staff are stored in the database of where you deployed (Telegram Serverless
or Cloudflare D1). They are **not** in this folder and **not** on GitHub. Redeploying never deletes them.
Moving between platforms does not move the data.

## Getting updates of this template

Ask your AI assistant: *"Update my POS from github.com/Isgi/pos-free"*. It compares the
new version with yours file by file, keeps your own changes (theme, logo, features), shows you
what changed, runs the tests, and deploys. Copies of the files it touches are kept in
`.pos-free-backup/`. Your shop data is online and is not touched by a code update.

## Optional: keep a backup of your code on GitHub

Ask your AI assistant to create a **private** GitHub repository for your folder.
Your tokens and secrets stay out of it automatically.
