# 9. Problems and updates

| Problem | What to do |
|---|---|
| `node: command not found` | Install Node.js ([step 1](01-prerequisites.md)), then reopen the terminal |
| `npx tgcloud login` says the token is invalid | Copy the **access token** again from BotFather → Serverless → CLI Access (it starts with `app`, not the bot token) |
| The bot doesn't show an **Open** button | Set the Mini App URL in BotFather ([step 5](05-deploy.md)) |
| "No access yet" when *you* open it | Someone else opened the app first and became owner. Note the **Telegram ID** shown on that screen and ask your AI assistant to make you the owner (it runs `npx tgcloud run tasks/setOwner '{ userId: <your id> }'`) |
| A staff member sees "invite link already used or expired" | Make a new invite link |
| "Allow the bot to send you messages" | Open the bot chat, press **Start**, try again |
| Changes don't appear in Telegram | Run `npm run deploy` again, then close and reopen the Mini App |
| `push` says the cloud has changed | Someone deployed from another computer. Run `npx tgcloud pull` first |

## Your data

Products, sales and staff are stored in your bot's database on Telegram Serverless.
They are **not** in this folder and **not** on GitHub. Redeploying never deletes them.

## Getting updates of this template

Ask your AI assistant: *"Update my POS from github.com/Isgi/pos-telegram"*. It compares the
new version with yours, keeps your theme and settings, runs the tests, and deploys.

## Optional: keep a backup of your code on GitHub

Ask your AI assistant to create a **private** GitHub repository for your folder.
Your access token stays out of it automatically.
