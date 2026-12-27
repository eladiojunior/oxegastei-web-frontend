import { useId, useRef, useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { formatDate, parseDate } from './dates'

function maskDate(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return formatDate(value)
  if (!/^[\d/]+$/.test(value)) return value
  const digits = value.replace(/\//g, '')
  if (digits.length > 8) return value
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/')
}

export default function DateField({ label, date, name = 'date', required = true, onChange }: {
  label: string; date: string; name?: string; required?: boolean; onChange?: (text: string) => void
}) {
  const id = useId()
  const field = useRef<HTMLInputElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const [editedValue, setValue] = useState<string>()
  const value = editedValue ?? formatDate(date)
  const isoDate = parseDate(value)
  const canOpenCalendar = 'showPicker' in HTMLInputElement.prototype

  function update(next: string) {
    setValue(next)
    onChange?.(next)
    field.current?.setCustomValidity(next && !parseDate(next) ? 'Informe uma data válida no formato dd/mm/aaaa.' : '')
  }

  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      <div className="movement-date">
        <input ref={field} id={id} name={name} type="text" inputMode="numeric" placeholder="dd/mm/aaaa" required={required}
          value={value} onChange={event => {
            const target = event.currentTarget
            const raw = target.value
            const masked = maskDate(raw)
            const beforeCaret = raw.slice(0, target.selectionStart ?? raw.length).replace(/\D/g, '').length
            update(masked)
            if (raw !== masked && !raw.includes('-')) {
              const caret = Math.min(masked.length, beforeCaret + Number(beforeCaret > 2) + Number(beforeCaret > 4))
              requestAnimationFrame(() => {
                if (target === document.activeElement && target.value === masked) target.setSelectionRange(caret, caret)
              })
            }
          }} />
        {canOpenCalendar && (
          <>
            <button className="icon-button" type="button" aria-label={`Abrir calendário de ${label}`} onClick={() => {
              try { picker.current?.showPicker() } catch { field.current?.focus() }
            }}><CalendarDays size={17} aria-hidden="true" /></button>
            <input className="movement-date-picker" ref={picker} type="date" tabIndex={-1} aria-hidden="true"
              value={isoDate ?? ''} onChange={event => update(formatDate(event.currentTarget.value))} />
          </>
        )}
      </div>
    </div>
  )
}
