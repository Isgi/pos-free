# 1. What you need

| You need | Why | How to get it |
|---|---|---|
| A Telegram account | The app runs inside Telegram | Install Telegram on your phone |
| A computer (Windows or Mac) | To put the app online once | — |
| **Node.js** version **22.19 or newer** (the "LTS" download is fine) | The tool that uploads the app | Download the "LTS" version from [nodejs.org](https://nodejs.org) and install it like any program |
| A coding AI assistant | It runs the steps for you | For example Claude Code, Codex, Cursor or Kiro |
| *(Cloudflare only)* A Cloudflare account | Free hosting | [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up) |

**Check Node.js is installed:** open a terminal (Mac: app *Terminal*; Windows: app *PowerShell*),
type `node -v` and press Enter. You should see `v22.19.0` or higher (for example `v24.1.0`).
If you see "command not found", or a lower number like `v18.…` or `v20.…`, install the latest
LTS from [nodejs.org](https://nodejs.org) and close/reopen the terminal.

> A **terminal** is a window where you type commands instead of clicking. You only need it to
> type one secret yourself; your AI assistant handles the rest.

Next: [Create your Telegram bot](02-create-bot.md)
