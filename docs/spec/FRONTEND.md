# Front-end

Vite + React 19 + TypeScript, Tailwind CSS 4, **shadcn/ui** (`src/components/ui/`, Radix based),
Lucide icons, `telegram-web-app.js` (loaded in `index.html`). No router library: a screen stack in
`src/lib/app.tsx` (`go`, `back`, `replace`); Telegram's native Back button pops it.

## Screens

| Screen (`Screen.name`) | File | Calls | Design PNG (`design/screens/`) |
|---|---|---|---|
| boot | `src/App.tsx` | `me`, `redeemInvite` | — |
| setup / no access | `src/pages/Welcome.tsx`, `StoreForm.tsx` | `setupStore` | `01-hello`, `05-signup-owner` |
| `cashier` | `Cashier.tsx` (+ `components/ProductCard.tsx`, `Nav.tsx`) | catalog cache | `06`, `07`, `13-slide-menu` |
| `cart` | `Cart.tsx` | — | `14-place-order` |
| `payment` | `Payment.tsx` (+ `components/Keypad.tsx`) | `checkout` | `10`, `11` |
| `success` | `Success.tsx`, `ReceiptButtons.tsx` | `getSale`, `sendReceipt` | `12-success` |
| `history` / `sale` | `History.tsx` / `SaleDetail.tsx` | `listSales` / `getSale` | `17`, `18` |
| `report` | `Report.tsx` | `dailyReport` | `23-report-tab` |
| `manage` | `Manage.tsx` | catalog cache | `19-product-tab` |
| `products` / `product` | `Products.tsx` / `ProductForm.tsx` | `saveProduct`, `deleteProduct`, `adjustStock`, `listStockMovements` | `22`, `24` |
| `categories` | `Categories.tsx` | `saveCategory`, `deleteCategory` | — |
| `staff` | `Staff.tsx` | `listMembers`, `createInvite`, `updateMember` | — |
| `printer` | `PrinterSettings.tsx` | — | — |
| `store` | `StoreSettings.tsx` → `StoreForm.tsx` (incl. *Messages from the bot*; time zone taken from the owner's phone at first setup, no picker) | `setupStore` | — |
| `account` | `Account.tsx` | — | `21-account-tab` |
| `/print` (outside Telegram, Chrome) | `PrintPage.tsx` | — | — |

Menus are hidden by role with `useApp().can(action)` — cosmetic only; the server decides.

## Key modules (`src/lib/`)

| File | Job |
|---|---|
| `api.ts` | typed `api.<endpoint>()`; picks Serverless / HTTP / demo; `ApiError { code, parameters, refused }`; `needsNewSaleKey()` |
| `mock.ts` | in-memory demo back-end for `npm run dev` only (never in a real build) |
| `types.ts` | response shapes — keep in sync with SQL aliases in `tgcloud/` |
| `app.tsx` | `AppProvider`: `me`, screen stack, `can()`, `money()`, `dateTime()`, toasts, `errorMessage()` |
| `catalog.ts` | shared catalog cache (localStorage + background refresh, 30 s); `refreshCatalog(true)` after writes |
| `productImages.ts` | photo cache in IndexedDB keyed by `imageVersion`; `useProductImage`, `primeImage` |
| `cart.ts` | cart store + math (uses `tgcloud/lib/money.js`); `syncCart()` refreshes prices/stock from every catalog load |
| `i18n.ts` | `t(key, vars)`, `useLang()`; language from Telegram `language_code`, saved choice wins; fallback English |
| `telegram.ts` | `window.Telegram.WebApp` wrapper: back button, haptics, links, write access, confirm |
| `printer.ts`, `escpos.ts`, `receiptActions.ts` | BLE printing, ESC/POS bytes, print/chat choice (`method` setting) |
| `image.ts` | resize photos to ≤ 320 px / ≤ 58 KB JPEG before upload |
| `components/HomeScreen.tsx` | *Add to home screen* banner (cashier, dismissible) and row (Account); hidden when unsupported |
| `useLoad.ts` | `{ data, error, loading, reload }` for one-off loads |

## Rules

- **Text:** every visible string is a key in `src/locales/en.json` **and** `id.json` (a test checks the
  keys match). Error messages are `error.<CODE>`.
- **Look:** use theme tokens from `src/styles/theme.css` via Tailwind (`bg-brand-gradient`,
  `text-primary`, `bg-surface`, `bg-page`, `bg-field`, `border-line`, `text-danger`, `shadow-card`,
  `rounded-xl`…). No hex colors in components. Use shadcn/ui components (`Button` variants
  `default`/`brandOutline`/`dangerOutline`, size `xl`; `Select`, `Switch`, `Tabs`, `Sheet`, `Input`)
  before writing new ones. Match `design/screens/*.png`.
- **Money/time/quantity formatting:** `useApp().money()`, `dateTime()`, `formatQty()` — never
  `toFixed` or ad-hoc formatting.
- **After a write:** `refreshCatalog(true)` if products/stock/categories changed.
- **Mobile first:** 375 px design width, content max 480 px, safe-area padding at the bottom.

## Preview

`npm run dev` → http://localhost:5173 with demo data (`src/lib/mock.ts`: a few past sales so the report and chart are real sums). Use a mobile viewport.
Preview another role: `http://localhost:5173/?role=cashier` (or `admin`) — menus and permissions follow `tgcloud/lib/permissions.js`.
To test against a real back-end, deploy and open the bot in Telegram (Telegram Desktop:
right-click the Mini App → *Inspect* if debugging is enabled in Telegram's experimental settings).
