import { useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

// Design: label above, 56px filled input with 14px radius.
export function Field({ label, hint, id, children, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; children?: ReactNode }) {
  const inputId = id ?? `f-${label.replace(/\W+/g, '-').toLowerCase()}`
  return (
    <div className="mb-4">
      <Label htmlFor={inputId} className="mb-2 block text-base font-normal">{label}</Label>
      <div className="relative">
        <Input id={inputId} className="h-14 rounded-lg border-0 bg-field px-6 text-base placeholder:text-sm" {...props} />
        {children}
      </div>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

// Rupiah input that keeps a whole number; shows thousands separators.
export function MoneyField({ label, value, onChange, ...rest }: { label: string; value: number | null; onChange(v: number | null): void; required?: boolean; placeholder?: string }) {
  return (
    <Field
      label={label}
      inputMode="numeric"
      value={value === null ? '' : value.toLocaleString('id-ID')}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '')
        onChange(digits ? Math.min(Number(digits), 1e12) : null)
      }}
      {...rest}
    />
  )
}

export function Choice<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange(v: T): void }) {
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`h-9 rounded-lg px-4 text-sm font-medium ${o.value === value ? 'bg-brand-gradient text-white shadow-card' : 'bg-line text-ink'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

// Number input that lets you type "0", "0,5" or "2." on the way to a decimal.
// Keeps its own text; reports the parsed number (null when empty/invalid) on every change.
export function DecimalField({ label, value, onChange, hint, ...rest }: { label: string; value: number | null; onChange(v: number | null): void; hint?: string; placeholder?: string }) {
  const [text, setText] = useState(value === null ? '' : String(value))
  return (
    <Field
      label={label}
      hint={hint}
      inputMode="decimal"
      value={text}
      onChange={(e) => {
        const cleaned = e.target.value.replace(',', '.').replace(/[^0-9.]/g, '').replace(/^(\d*\.\d*)\..*$/, '$1')
        setText(cleaned)
        const n = Number(cleaned)
        onChange(cleaned === '' || Number.isNaN(n) ? null : Math.min(n, 1e7))
      }}
      {...rest}
    />
  )
}
