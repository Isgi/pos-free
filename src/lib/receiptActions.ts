// "Print receipt" and "Send to chat" buttons, shared by Success and Sale detail.

import { PAPER_COLUMNS, receiptLines } from '../../tgcloud/lib/receipt.js'
import { api, ApiError } from './api'
import { currentLang } from './i18n'
import { choosePrintPath, loadPrinterSettings, printLines, printPageUrl } from './printer'
import { openLink, requestWriteAccess } from './telegram'
import type { SaleDetail, Store } from './types'

export function linesFor(sale: SaleDetail, store: Store | null, paper = loadPrinterSettings().paper) {
  return receiptLines({ store, sale, items: sale.items, payments: sale.payments, cashierName: sale.cashierName, lang: currentLang(), ascii: true }, PAPER_COLUMNS[paper])
}

export async function sendToChat(saleId: number) {
  try {
    await api.sendReceipt(saleId)
  } catch (e) {
    // The bot needs permission to message this user once.
    if (e instanceof ApiError && e.code === 'CHAT_NOT_ALLOWED' && (await requestWriteAccess())) {
      await api.sendReceipt(saleId)
      return
    }
    throw e
  }
}

// Returns what happened so the screen can show the right message.
export async function printReceipt(sale: SaleDetail, store: Store | null): Promise<'printed' | 'opened' | 'sent'> {
  const settings = loadPrinterSettings()
  const path = choosePrintPath(settings)
  if (path === 'ble') {
    await printLines(linesFor(sale, store, settings.paper), settings)
    return 'printed'
  }
  if (path === 'chrome') {
    openLink(printPageUrl(linesFor(sale, store, settings.paper)))
    return 'opened'
  }
  await sendToChat(sale.id)
  return 'sent'
}
