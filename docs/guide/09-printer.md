# 9. Receipt printer

The app prints to **Bluetooth Low Energy (BLE)** thermal printers that understand **ESC/POS**
(most cheap 58 mm and 80 mm receipt printers). Old "Bluetooth Classic" printers are not supported.

| Phone | What happens when you tap **Print receipt** |
|---|---|
| Android, Telegram supports Bluetooth | Prints directly |
| Android, Telegram doesn't support Bluetooth (common) | Opens a print page in **Chrome**. First time: tap *Connect printer & print* and pick the printer. After that it prints by itself (needs the Chrome flag below) |
| iPhone / iPad | Apple doesn't allow this. The receipt is **sent to your Telegram chat** instead |

You can always tap **Send receipt to chat** and forward it to the customer.

**No printer on Android?** Menu (☰) → **Printer** → *Send receipts by* → **Telegram chat**.
The *Print receipt* button is then hidden and receipts go to your chat.

## First time on Android

1. Turn on the printer and the phone's Bluetooth (and Location, if Android asks).
2. In the app: menu (☰) → **Printer**. Choose paper width **58 mm** or **80 mm**.
3. Tap **Connect printer**, choose your printer from the list.
4. Tap **Print a test page**.

The app remembers the printer. Next time it reconnects by itself when you print (the printer must be on). If the browser does not allow that, you are asked to pick the printer again. The app then shows a hint: in Chrome open `chrome://flags`, turn on **Web Bluetooth new permissions backend**, restart Chrome, and pick the printer once more.

## Printer not found or prints nothing

- Check the printer says **BLE** or **Bluetooth 4.0+**, not only "Bluetooth".
- Under **Printer → Advanced**, enter the printer's *service UUID* (ask the seller or check the
  manual). It looks like `0000ff00-0000-1000-8000-00805f9b34fb`.
- Unpair the printer in Android Bluetooth settings, then connect again from the app.
