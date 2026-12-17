# Technical specification

For AI agents (and developers) who continue or fix this app. The person you help is usually
not a programmer: read these first, change little, test, explain in plain words.

| File | Read it when you… |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | start any task: parts, request flow, platforms, main flows |
| [BACKEND.md](BACKEND.md) | touch `tgcloud/` or `cloudflare/`: endpoints, permissions, errors, limits |
| [DATA.md](DATA.md) | read or change the database: tables, columns, rules |
| [FRONTEND.md](FRONTEND.md) | touch `src/`: screens, state, theme, text, printing |
| [DEBUGGING.md](DEBUGGING.md) | something is broken: symptom → cause → fix, and how to see logs |
| [CHANGE-CHECKLIST.md](CHANGE-CHECKLIST.md) | finish any change: what to update and run before deploying |

Also: [../../AGENTS.md](../../AGENTS.md) (rules), [../../design/design-system.md](../../design/design-system.md)
(look), [../tgcloud-sdk.md](../tgcloud-sdk.md) (Telegram Serverless SDK reference).
