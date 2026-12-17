import { MessageCircle, Printer } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useApp } from '@/lib/app'
import { t } from '@/lib/i18n'
import { choosePrintPath } from '@/lib/printer'
import { printReceipt, sendToChat } from '@/lib/receiptActions'
import type { SaleDetail } from '@/lib/types'

export function ReceiptButtons({ sale, onDark }: { sale: SaleDetail; onDark?: boolean }) {
  const { me, toast, showError } = useApp()
  const [busy, setBusy] = useState(false)
  const path = choosePrintPath() // follows the method chosen in Printer settings

  async function run(action: () => Promise<string>) {
    setBusy(true)
    try {
      const result = await action()
      toast(t(`receipt.${result}` as 'receipt.sent'))
    } catch (e) {
      if (e instanceof Error && e.name === 'NotFoundError') return // user closed the printer picker
      if (e instanceof Error && e.message === 'NO_WRITABLE_CHARACTERISTIC') return toast(t('printer.noCharacteristic'), 'error')
      showError(e)
    } finally {
      setBusy(false)
    }
  }

  const outline = onDark ? 'border-white bg-transparent text-white hover:bg-white/10' : ''
  return (
    <>
      {path !== 'chat' && (
        <Button size="xl" variant="brandOutline" className={outline} disabled={busy} onClick={() => run(() => printReceipt(sale, me.store))}>
          <Printer /> {t('receipt.print')}
        </Button>
      )}
      <Button size="xl" variant="brandOutline" className={outline} disabled={busy} onClick={() => run(async () => { await sendToChat(sale.id); return 'sent' })}>
        <MessageCircle /> {t('receipt.sendToChat')}
      </Button>
    </>
  )
}
