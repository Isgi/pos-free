# 7. Change colors, logo and name

## Store name, address, logo, receipt text

In the app: menu (☰) → **Manage Store** → **Store settings**. Save. No upload needed.

## Colors and fonts

All colors live in one file: `src/styles/theme.css`. Example — make the app green:

```css
--brand: #16a34a;       /* main color: titles, prices, buttons */
--brand-dark: #15803d;  /* second shade of the button gradient */
```

Easiest way: ask your AI assistant, e.g. *"Make the main color green like #16a34a"*.
It edits `theme.css`, shows you a preview (`npm run dev`), and uploads it (`npm run deploy`).

The original design values are in `design/tokens.json`; the screens are in `design/screens/`.

## Logo file inside the app

Replace `public/logo.svg` with your own square SVG logo (keep the same file name), then deploy.
The bot's profile picture is set in **@BotFather** → `/mybots` → your bot → **Edit Bot** → **Edit Botpic**.
