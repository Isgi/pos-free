import { Bluetooth } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { t } from '@/lib/i18n'
import { bleAvailable, canRememberPrinter, loadPrinterSettings, printJobFromHash, printLines, reconnectProblem } from '@/lib/printer'

// Opened in Chrome (outside Telegram) when Telegram's WebView has no Bluetooth.
// The receipt travels in the URL #hash, which browsers never send to a server.
let autoPrinted = false // React dev mode runs effects twice; print once

export default function PrintPage() {
  const [job] = useState(() => printJobFromHash(location.hash))
  const lines = job?.lines ?? null
  const [status, setStatus] = useState<string | null>(null)
  const [problem, setProblem] = useState('')

  async function print(silent = false) {
    try {
      const settings = { ...loadPrinterSettings(), customService: job!.customService || loadPrinterSettings().customService }
      if (!(await printLines(lines!, settings, silent))) {
        setProblem(reconnectProblem)
        return
      }
      setStatus(t('receipt.printed'))
      if (silent) history.replaceState(null, '', location.pathname) // a reopened tab must not print the same receipt again
    } catch (e) {
      if (e instanceof Error && e.name === 'NotFoundError') return
      setStatus(e instanceof Error && e.message === 'NO_WRITABLE_CHARACTERISTIC' ? t('printer.noCharacteristic') : t('error.generic'))
    }
  }

  // A printer used before prints right away; the button stays for the first time.
  // setState runs only after the await, so the lint warning here is a false alarm.
  useEffect(() => {
    if (autoPrinted || !lines || !canRememberPrinter()) return
    autoPrinted = true
    void print(true)
  }, [])

  return (
    <main className="mx-auto max-w-[480px] p-6">
      <h1 className="mb-4 text-[22px] font-medium text-primary">{t('receipt.print')}</h1>
      {!lines ? <p className="text-danger">{t('print.invalid')}</p> : (
        <>
          <pre className="mb-6 overflow-x-auto rounded-sm bg-surface p-4 text-xs shadow-card">
            {lines.map((l) => (l.align === 'center' ? l.text.padStart(Math.floor((32 + l.text.length) / 2)) : l.text)).join('\n')}
          </pre>
          {bleAvailable()
            ? <Button size="xl" onClick={() => print()}><Bluetooth /> {t('print.connectAndPrint')}</Button>
            : <p className="text-danger">{t('print.useChrome')}</p>}
          {bleAvailable() && !canRememberPrinter() && <p className="mt-4 text-center text-xs text-muted-foreground">{t('printer.noRemember')}</p>}
          {problem && <p className="mt-2 text-center text-xs text-muted-foreground">({problem})</p>}
          {status && <p className="mt-4 text-center">{status}</p>}
          <p className="mt-6 text-center text-xs text-muted-foreground">{t('print.backToTelegram')}</p>
        </>
      )}
    </main>
  )
}
