// Bluetooth Low Energy (BLE) thermal printer support via Web Bluetooth.
//
// Where it works:
// - Chrome on Android: yes.
// - Inside Telegram on Android: only if Telegram's WebView exposes navigator.bluetooth
//   (often it does not). Then we open the /print page in Chrome instead (see choosePrintPath).
// - iPhone/iPad: no Web Bluetooth at all → the bot sends the receipt to the chat.

import { chunk, encodeReceipt, type ReceiptLine } from './escpos'
import { isIOS } from './telegram'

// Service UUIDs used by common cheap ESC/POS BLE printers.
export const KNOWN_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000fff0-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
]

// method: 'printer' = Bluetooth printer (Android), 'chat' = the bot sends the receipt to the Telegram chat.
export interface PrinterSettings { method: 'printer' | 'chat'; paper: 58 | 80; customService: string; lastDeviceName: string | null; lastDeviceId?: string }
const DEFAULTS: PrinterSettings = { method: 'printer', paper: 58, customService: '', lastDeviceName: null }

const KEY = 'printer'
export function loadPrinterSettings(): PrinterSettings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return DEFAULTS
  }
}
export function savePrinterSettings(s: PrinterSettings) {
  localStorage.setItem(KEY, JSON.stringify(s))
}

// Can this browser list printers the user allowed before? Without it the picker shows every time.
export const canRememberPrinter = () => bleAvailable() && typeof navigator.bluetooth.getDevices === 'function'

export const bleAvailable = () => typeof navigator !== 'undefined' && !!navigator.bluetooth

export type PrintPath = 'ble' | 'chrome' | 'chat'
// 'ble' = print right here; 'chrome' = open the print page in Chrome (Android); 'chat' = bot message.
export function devicePrintPath(): PrintPath {
  if (bleAvailable()) return 'ble'
  if (!isIOS && /Android/i.test(navigator.userAgent)) return 'chrome'
  return 'chat'
}
// The user's choice wins; a device that can't print always uses the chat.
export function choosePrintPath(settings: Pick<PrinterSettings, 'method'> = loadPrinterSettings(), device = devicePrintPath()): PrintPath {
  return settings.method === 'chat' ? 'chat' : device
}

let connected: { device: BluetoothDevice; characteristic: BluetoothRemoteGATTCharacteristic } | null = null

function serviceList(custom: string) {
  const extra = custom.trim().toLowerCase()
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(extra) ? [...KNOWN_SERVICES, extra] : KNOWN_SERVICES
}

async function findWritable(server: BluetoothRemoteGATTServer, services: string[]) {
  for (const uuid of services) {
    let service: BluetoothRemoteGATTService
    try {
      service = await server.getPrimaryService(uuid)
    } catch {
      continue
    }
    for (const c of await service.getCharacteristics()) {
      if (c.properties.writeWithoutResponse || c.properties.write) return c
    }
  }
  return null
}

async function open(device: BluetoothDevice, settings: PrinterSettings) {
  const server = await device.gatt!.connect()
  const characteristic = await findWritable(server, serviceList(settings.customService))
  if (!characteristic) {
    server.disconnect()
    throw new Error('NO_WRITABLE_CHARACTERISTIC')
  }
  connected = { device, characteristic }
  savePrinterSettings({ ...settings, lastDeviceName: device.name ?? 'Printer', lastDeviceId: device.id })
  return device.name ?? 'Printer'
}

// Reconnect to a printer the user already allowed: no picker. Returns false if that is not possible.
async function reconnect(settings: PrinterSettings) {
  try {
    let device = connected?.device
    if (!device && settings.lastDeviceId) {
      // getDevices() lists printers the user allowed before (Chrome/Android).
      device = (await navigator.bluetooth.getDevices?.())?.find((d) => d.id === settings.lastDeviceId)
    }
    if (!device) return false
    await open(device, settings)
    return true
  } catch {
    return false
  }
}

// Shows the system device picker, so it must be called from a tap (browser rule).
export async function connectPrinter(settings: PrinterSettings) {
  if (!bleAvailable()) throw new Error('BLUETOOTH_UNAVAILABLE')
  const services = serviceList(settings.customService)
  const device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: services })
  return open(device, settings)
}

export function connectedPrinterName() {
  return connected?.device.gatt?.connected ? connected.device.name ?? 'Printer' : null
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

// silent = no picker (used without a tap): returns false if the remembered printer can't be reached.
export async function printLines(lines: ReceiptLine[], settings: PrinterSettings, silent = false) {
  if (!connected?.device.gatt?.connected && !(await reconnect(settings))) {
    if (silent) return false
    await connectPrinter(settings)
  }
  const c = connected!.characteristic
  for (const part of chunk(encodeReceipt(lines))) {
    if (c.properties.writeWithoutResponse) await c.writeValueWithoutResponse(part)
    else await c.writeValueWithResponse(part)
    await pause(20) // let slow printers keep up
  }
  return true
}

// The /print page receives the lines in the URL hash (never sent to any server).
// Chrome has its own storage, so the printer UUID setting travels along.
export function printPageUrl(lines: ReceiptLine[], customService = loadPrinterSettings().customService) {
  const json = JSON.stringify({ lines, customService })
  const b64 = btoa(String.fromCharCode(...new TextEncoder().encode(json)))
  return `${location.origin}/print#${b64}`
}
export function printJobFromHash(hash: string): { lines: ReceiptLine[]; customService: string } | null {
  try {
    const bytes = Uint8Array.from(atob(hash.replace(/^#/, '')), (c) => c.charCodeAt(0))
    const job = JSON.parse(new TextDecoder().decode(bytes))
    if (!Array.isArray(job?.lines)) return null
    return { lines: job.lines, customService: typeof job.customService === 'string' ? job.customService : '' }
  } catch {
    return null
  }
}
