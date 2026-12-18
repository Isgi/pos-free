# Change checklist

Tick what applies before you say "done".

**Any change**
- [ ] `npm test` passes (unit, back-end through the Cloudflare adapter, Worker, contracts).
- [ ] `npm run build` passes (TypeScript + Vite).
- [ ] Deployed to the user's platform: `npm run deploy:telegram` or `npm run deploy:cloudflare`.
- [ ] Told the user in plain words what changed and to reopen the Mini App.

**New or changed endpoint**
- [ ] Wrapped in `endpoint('<action>', …)`; new action added to `tgcloud/lib/permissions.js`.
- [ ] Input validated with `tgcloud/lib/validate.js`; prices/ids never trusted from the client.
- [ ] Listed in `cloudflare/endpoints.js` and `src/lib/api.ts` (+ type in `src/lib/types.ts`).
- [ ] Demo version in `src/lib/mock.ts` so `npm run dev` keeps working.
- [ ] New error codes have `error.<CODE>` in `src/locales/en.json` and `id.json`.
- [ ] ≤ 50 queries and ≤ 100 bound values per query; only `sdk` features from `BACKEND.md`.
- [ ] A test in `tests/backend.test.js`; row in `docs/spec/BACKEND.md`.

**Schema change** — see `DATA.md`: `schema.js` + new `cloudflare/migrations/000N_*.sql` +
`npx tgcloud migrate --safe` / `npm run cf:db`; row in `docs/spec/DATA.md`.

**New screen or UI** — tokens from `theme.css`, shadcn/ui components, texts in both locales,
matching PNG in `design/screens/`, row in `docs/spec/FRONTEND.md`.

**User-visible behaviour** — update `docs/guide/` (plain language) and, if the setup flow changes,
`skills/pos-free/SKILL.md`.

**Anything an existing user must act on** (migration, new secret, webhook re-run) — add a line to
`CHANGELOG.md` starting with **Action:**; `scripts/update-template.mjs` users read it when updating.
