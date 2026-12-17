# MokPOS Design System (exported)

Source: Figma community file "MokPOS - Point of sales Figma File (Freebies)" (`kI1TVs8uYcR9ol0PJrmdlt`).
This folder is the single source of truth for the app's look. **You never need to open Figma.**

- `tokens.json` — colors, fonts, radius, spacing, shadows.
- `screens/*.png` — every original screen at 375 px wide (1x).
- `components/*.png` — the component sheets (buttons, cards, icons, inputs).
- `assets/logo-mark.svg` — the MokPOS logo mark.

The tokens are wired into code in `src/styles/theme.css`. To restyle the app, edit that file only.

## 1. Visual language

- Mobile only, 375 px design width. Content is centered and capped at 480 px on wider screens.
- Light grey page (`background #F7F8FA`), white cards, one strong blue (`primary #1A72DD`) for titles, prices and main buttons.
- Text is navy (`#2A3256`). Secondary text is navy at 50% opacity.
- Font: **Rubik** (300/400/500). Line height "normal".
- Soft, very light shadows. No borders on cards; thin `#E5E5E5` dividers between list rows.
- Main buttons use a subtle blue gradient (`primaryGradient`).

## 2. Layout patterns

| Pattern | Spec |
|---|---|
| Header | White, 90 px tall area, `shadow.header`. Left: back chevron (primary) or hamburger. Center: title 22/500 primary. |
| Toolbar under header | 56 px, white, split by vertical dividers: dropdown ("All Product ⌄") + icon buttons (search, barcode, list/grid toggle). |
| Page body | `background`, horizontal padding 24 px. |
| Bottom nav | White, top radius 24, `shadow.bottomNav`, 87 px. 3 icons (grid = cashier, star = favorites, notes = history/report). Active icon = primary, inactive = navy 30% opacity. |
| Sticky bottom action | Full-width (24 px margins) primary button 57 px, radius 5. |
| Cart bar | Primary gradient, radius 5, 60 px: cart icon + "N Items" left, "Total: X" right, white 16/500. Floats above bottom nav. |

## 3. Components

| Component | Figma name | Spec | Variants / states |
|---|---|---|---|
| Primary button | Button Fill / Place Order Button | 57 px, radius 5 (Button Fill: 14), gradient primary, white 16/500 centered | disabled: bg `#BCCDE3`, text white 60% |
| Outline button | Button non fill | 57 px, radius 14, white bg, 1 px primary border, primary text | — |
| Danger outline | (Log out) | as outline but `danger` border & text | — |
| Text danger | Delete Order | trash icon + 14/400 `danger` text | — |
| Chip / tab pill | Button Tab, Take Away Button | 36 px, radius 14, primary bg + white 14/500 when active; grey `#E5E5E5` bg + navy text when inactive | active / inactive |
| Segmented tabs | Cash / Non Cash | Two halves, 22/500 navy; inactive 20% opacity; active has 2 px navy underline | — |
| Product card (grid) | Card 1 | 152×182, white, radius 20, `shadow.card`. Image top 94 px radius 20 with `shadow.image`. Name 14/500 navy, hint 12/400 50%, price 16/500 primary, add button 31×30 radius 8 primary with white "+" | with discount: strike-through old price 12/400 grey; delete mode: red "×" badge on image |
| Product row (list) | List menu | 327×86 white radius 20, image 106 px left radius 20, name/hint/price, add button right | — |
| Simple list row | (Manage Store / Account) | 43 px, 16/400 navy, chevron right, optional right meta 12/400 ("12 Item"), divider below | section header 16/500 navy |
| Transaction card | Transaction List | 327×73 white radius 20: amount 16/500, "time - #receipt" 12/400; right "PAID OFF" chip primary, radius 5, white 12/500 | status variants map to color: completed=primary, void=danger, pending=grey |
| Day group header | History | date 12/400 navy left, day total 12/500 right | — |
| Form field | Field Form | label 16/400 navy above; input 56 px radius 14 `inputFill`, placeholder 12/400 grey | outlined variant: white bg + 1 px navy border, radius 5 |
| Search field | Search Tab | 40 px, white, 1 px `grey` border radius 5, placeholder 12/400, search icon right | — |
| Image picker | Uploud Image Tab | 71 px, 1 px navy border radius 5, grey thumb left, "Choose Photo" navy button right | — |
| Switch | switch_on | 39×20 pill, primary when on | on/off |
| Keypad | Calculator Input | display card (label 16/400, value 24/500 primary 20% when empty); 3×4 white keys radius 5, digits 28/300; backspace key (2 rows) and ENTER key (2 rows, gradient, white 16/500) | — |
| Payment tile | Google Pay, JCB… | 92×59 white tile with logo, inside grey rounded group card titled "E-Wallet"/"Bank" | selected: 2 px primary border |
| Summary card | Summary | white, header row 14/500 + chevron, area chart (primary line, gradient fill), tooltip pill; 2×2 stats (12/400 label, 16/500 value) | — |
| Best-selling card | Product Statistic | rows: name 16/500, % 12/400 in bar color, amount right, "N Sales" 12/400; progress bar 6 px radius pill (primary / chartRed / chartTeal on `track`) | — |
| Payment method card | Payment History | rows: "Method - amount" 16/500, "N Sales"; big % 22/500 colored right | — |
| Profile header | Profile | 80 px circle avatar with shadow, name 22/500, 2 lines 12/400 | — |
| Success card | Succes Screen | full gradient bg (`successBgGradient`), white card radius 14 with illustration, title 22/500 primary, note 12/400, blue info box (method / change, white), email field + "SEND RECEIPT" light button; below: outline-white "PRINT RECEIPT" and white "NEXT ORDER" | — |
| Slide menu | Home - Slide Menu | 264 px drawer, primary gradient, logo + store name 22/500 white, items: icon + 16/400 white; overlay dark 50% | — |
| Onboarding | Hello Screen | logo centered top, illustration, tagline 16/500, dots, primary + outline buttons | — |

Icons: use **Lucide** equivalents — `ChevronLeft`, `ChevronRight`, `ChevronDown`, `Menu`, `Search`, `ScanBarcode`, `List`, `LayoutGrid`, `ShoppingCart`, `Plus`, `Trash2`, `User`, `LifeBuoy`, `SlidersHorizontal`, `Star`, `NotebookPen`, `Wallet`, `Delete` (backspace), `Printer`, `Store`, `BarChart3`, `History`, `Users`, `CheckCircle2`.

## 4. Screen → app page mapping

| PNG | Figma screen | App page (route) | Notes for this app |
|---|---|---|---|
| `01-hello.png` | Hello Screen | `Onboarding` (`/welcome`) | No account/password: replace buttons with "Set up my store" (first owner) or "Waiting for invite" |
| `02…05-login*.png` | Log in / Sign up | not used | Telegram identity replaces login. Kept for reference. |
| `05-signup-owner.png` | Sign Up - Owner | `StoreSetup` form style | Store name, address, phone fields |
| `06-home-cashier-grid.png` | Home - After Login | `Cashier` (`/`) grid mode | Category dropdown, search, grid/list toggle, cart bar |
| `07-home-cashier-list.png` | Home - List Product | `Cashier` list mode | |
| `08-home-favorites.png` | Favorites Tab | not in MVP | |
| `09-home-manual-input.png` | Manual Input | not in MVP | Keypad reused in payment |
| `13-slide-menu.png` | Home - Slide Menu | `Drawer` | Items: Cashier, History, Report, Manage Store, Account. Branch dropdown and Upgrade removed |
| `14-place-order.png` | Place Order | `Cart` (`/cart`) | Qty badge per line, subtotal, delete order; order-type chips not in MVP |
| `15,16,20-place-order-customer*.png` | Place Order - Customer | not in MVP | |
| `10-payment-cash.png` | Method Payment - CASH | `Payment` (`/pay`) Cash tab | Exact amount + keypad |
| `11-payment-non-cash.png` | Method Payment - NON CASH | `Payment` Non-cash tab | Tiles become: Transfer, QRIS (+ optional reference no.) |
| `12-success.png` | Succes Screen | `Success` (`/success/:id`) | "Print receipt" (BLE) + "Send to chat"; email field removed |
| `18-history.png` | History Transaction | `History` (`/history`) | |
| `17-history-filter.png` | History - Filter | `History` date filter | Simple date picker |
| `23-report-tab.png` | Report TAB | `Report` (`/report`) | Daily summary, best-selling, payment methods |
| `19-product-tab.png` | Product TAB (Manage Store) | `ManageStore` (`/manage`) | Rows: Products, Categories, Stock, Staff, Printer |
| `22-product-list.png` | Product List | `Products` (`/manage/products`) | Branch selector removed |
| `24-product-add.png` | Add New Product | `ProductForm` | Fields: name, price, photo, category, cost price, SKU, barcode, unit; type-price & branch removed |
| `21-account-tab.png` | Account TAB | `Account` (`/account`) | Telegram name/username, role, language, app version |
