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

// Why the last silent reconnect failed (shown on the print page so users can report it).
export let reconnectProblem = ''

// A remembered device must be seen advertising before Chrome can connect to it.
async function waitForAdvert(device: BluetoothDevice, ms = 6000) {
  if (typeof device.watchAdvertisements !== 'function') return
  const stop = new AbortController()
  await new Promise<void>((done) => {
    const timer = setTimeout(done, ms)
    device.addEventListener('advertisementreceived', () => { clearTimeout(timer); done() }, { once: true })
    device.watchAdvertisements({ signal: stop.signal }).catch(() => { clearTimeout(timer); done() })
  })
  stop.abort()
}

// Reconnect to a printer the user already allowed: no picker. Returns false if that is not possible.
// advertMs: how long to wait for the printer to show up. A tap keeps its "user gesture" for
// only about 5 s, and the picker needs it, so the tap path waits less (see printLines).
async function reconnect(settings: PrinterSettings, advertMs: number) {
  reconnectProblem = ''
  try {
    let device = connected?.device
    if (!device) {
      if (typeof navigator.bluetooth.getDevices !== 'function') { reconnectProblem = 'getDevices unsupported'; return false }
      // getDevices() lists printers the user allowed before on this site.
      const list = await navigator.bluetooth.getDevices()
      device = list.find((d) => d.id === settings.lastDeviceId)
        ?? list.find((d) => !!settings.lastDeviceName && d.name === settings.lastDeviceName)
        ?? (list.length === 1 ? list[0] : undefined)
      if (!device) { reconnectProblem = `no remembered printer (${list.length} allowed)`; return false }
    }
    try {
      await open(device, settings)
    } catch {
      await waitForAdvert(device, advertMs)
      await open(device, settings)
    }
    return true
  } catch (e) {
    reconnectProblem = e instanceof Error ? `${e.name}: ${e.message}` : String(e)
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

// Resolves false if `p` takes longer than `ms` (p keeps running).
const within = (p: Promise<boolean>, ms: number) => Promise.race([p, pause(ms).then(() => false)])

// GATT operations must not overlap (Chrome docs: parallel writes can fail), so prints queue up.
let queue: Promise<unknown> = Promise.resolve()

// Chrome may not raise the BLE packet size above the default 20 bytes for every phone/printer;
// if a 100-byte write is refused, the rest is sent in 20-byte pieces.
async function send(c: BluetoothRemoteGATTCharacteristic, bytes: Uint8Array) {
  const write = (part: Uint8Array<ArrayBuffer>) => (c.properties.writeWithoutResponse ? c.writeValueWithoutResponse(part) : c.writeValueWithResponse(part))
  let size = 100
  for (let i = 0; i < bytes.length;) {
    const part = chunk(bytes.subarray(i, i + size), size)[0]
    try {
      await write(part)
    } catch (e) {
      if (size === 20 || i > 0) throw e
      size = 20
      continue
    }
    i += size
    await pause(20) // let slow printers keep up
  }
}

// silent = no picker (used without a tap): returns false if the remembered printer can't be reached.
export function printLines(lines: ReceiptLine[], settings: PrinterSettings, silent = false): Promise<boolean> {
  const job = queue.then(async () => {
    if (!connected?.device.gatt?.connected) {
      const ok = silent ? await reconnect(settings, 6000) : await within(reconnect(settings, 2000), 3000)
      if (!ok) {
        if (silent) return false
        await connectPrinter(settings)
      }
    }
    await send(connected!.characteristic, encodeReceipt(lines))
    return true
  })
  queue = job.catch(() => {})
  return job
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
