import { Bluetooth, Printer } from 'lucide-react'
import { useState } from 'react'
import { Choice, Field } from '@/components/Field'
import { Card, Header, Page, SectionTitle } from '@/components/Layout'
import { Button } from '@/components/ui/button'
import { useApp } from '@/lib/app'
import { t } from '@/lib/i18n'
import { canRememberPrinter, choosePrintPath, devicePrintPath, connectPrinter, connectedPrinterName, loadPrinterSettings, printLines, printPageUrl, savePrinterSettings, type PrinterSettings as Settings } from '@/lib/printer'
import { openLink } from '@/lib/telegram'
import { PAPER_COLUMNS } from '../../tgcloud/lib/receipt.js'
import type { ReceiptLine } from '@/lib/escpos'

function testLines(width: number, store: string): ReceiptLine[] {
  return [
    { text: store, align: 'center', bold: true },
    { text: '-'.repeat(width), align: 'left', bold: false },
    { text: 'Printer test OK', align: 'left', bold: false },
    { text: `${width} columns`, align: 'left', bold: false },
    { text: '1234567890'.repeat(5).slice(0, width), align: 'left', bold: false },
  ]
}

export default function PrinterSettings() {
  const { me, toast, showError } = useApp()
  const [s, setS] = useState<Settings>(loadPrinterSettings)
  const [name, setName] = useState(connectedPrinterName())
  const device = devicePrintPath()
  const path = choosePrintPath(s, device)
  const update = (patch: Partial<Settings>) => { const next = { ...s, ...patch }; setS(next); savePrinterSettings(next) }

  async function handle(action: () => Promise<void>) {
    try { await action() } catch (e) {
      if (e instanceof Error && e.name === 'NotFoundError') return
      if (e instanceof Error && e.message === 'NO_WRITABLE_CHARACTERISTIC') return toast(t('printer.noCharacteristic'), 'error')
      showError(e)
    }
  }
  const lines = testLines(PAPER_COLUMNS[s.paper], me.store?.name ?? 'POS')

  return (
    <>
      <Header title={t('nav.printer')} />
      <Page>
        {device !== 'chat' && (
          <>
            <SectionTitle>{t('printer.method')}</SectionTitle>
            <Choice<'printer' | 'chat'> value={s.method} onChange={(method) => update({ method })} options={[
              { value: 'printer', label: t('printer.methodPrinter') }, { value: 'chat', label: t('printer.methodChat') },
            ]} />
          </>
        )}
        <Card className="mb-5 p-4 text-sm">
          {path === 'ble' && t('printer.pathBle')}
          {path === 'chrome' && t('printer.pathChrome')}
          {path === 'chat' && (device === 'chat' ? t('printer.pathChat') : t('printer.pathChatChosen'))}
        </Card>
        {path !== 'chat' && (
          <>
            <SectionTitle>{t('printer.paper')}</SectionTitle>
            <Choice value={String(s.paper) as '58' | '80'} onChange={(v) => update({ paper: Number(v) as 58 | 80 })} options={[{ value: '58', label: '58 mm' }, { value: '80', label: '80 mm' }]} />
          </>
        )}
        {path === 'ble' && (
          <>
            <SectionTitle>{t('printer.device')}</SectionTitle>
            <p className="mb-3 text-sm">{name ?? s.lastDeviceName ?? t('printer.none')}</p>
            {!canRememberPrinter() && <p className="mb-3 text-xs text-muted-foreground">{t('printer.noRemember')}</p>}
            <div className="flex flex-col gap-3">
              <Button size="xl" variant="brandOutline" onClick={() => handle(async () => setName(await connectPrinter(s)))}><Bluetooth /> {t('printer.connect')}</Button>
              <Button size="xl" onClick={() => handle(async () => { await printLines(lines, s); setName(connectedPrinterName()); toast(t('receipt.printed')) })}><Printer /> {t('printer.test')}</Button>
            </div>
          </>
        )}
        {path === 'chrome' && <Button size="xl" onClick={() => openLink(printPageUrl(lines, s.customService))}><Printer /> {t('printer.test')}</Button>}
        {path !== 'chat' && (
          <details className="mt-6 text-sm">
              <summary className="cursor-pointer">{t('printer.advanced')}</summary>
              <div className="mt-3">
                <Field label={t('printer.customUuid')} hint={t('printer.customUuidHint')} value={s.customService} onChange={(e) => update({ customService: e.target.value })} placeholder="0000xxxx-0000-1000-8000-00805f9b34fb" />
              </div>
          </details>
        )}
      </Page>
    </>
  )
}
