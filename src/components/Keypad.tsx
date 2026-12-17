import { Delete } from 'lucide-react'
import type { Dispatch, SetStateAction } from 'react'
import { t } from '@/lib/i18n'

// Design "Calculator Input": 3×4 digits, backspace and ENTER on the right.
export function Keypad({ onChange, onEnter, enterDisabled }: { onChange: Dispatch<SetStateAction<string>>; onEnter(): void; enterDisabled?: boolean }) {
  const press = (k: string) => {
    if (k === 'C') return onChange('')
    onChange((v) => {
      const next = (v + k).replace(/^0+(?=\d)/, '')
      return next.length <= 12 ? next : v
    })
  }
  const key = 'flex h-14 items-center justify-center rounded-sm bg-surface text-[28px] font-light active:bg-field'
  return (
    <div className="grid grid-cols-4 gap-1">
      {['1', '2', '3'].map((k) => <button key={k} className={key} onClick={() => press(k)}>{k}</button>)}
      <button aria-label={t('payment.backspace')} className={`${key} row-span-2 h-auto text-primary`} onClick={() => onChange((v) => v.slice(0, -1))}>
        <Delete className="size-7" />
      </button>
      {['4', '5', '6', '7', '8', '9'].map((k) => <button key={k} className={key} onClick={() => press(k)}>{k}</button>)}
      <button
        className="row-span-2 rounded-sm bg-brand-gradient text-base font-medium text-white disabled:bg-disabled disabled:bg-none"
        onClick={onEnter}
        disabled={enterDisabled}
      >
        {t('payment.enter')}
      </button>
      {['C', '0', '000'].map((k) => <button key={k} className={key} onClick={() => press(k)}>{k}</button>)}
    </div>
  )
}
