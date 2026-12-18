import { ChevronLeft, ChevronRight } from 'lucide-react'
import { monthDate, shiftMonth } from './dates'

const monthFormat = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })

export default function MonthPicker({ period, onChange, label }: {
  period: string
  onChange: (period: string) => void
  label: string
}) {
  return (
    <div className="movement-period" role="group" aria-label={label}>
      <button type="button" className="icon-button" aria-label="Mês anterior" onClick={() => onChange(shiftMonth(period, -1))}><ChevronLeft size={19} aria-hidden="true" /></button>
      <span aria-live="polite">{monthFormat.format(monthDate(period))}</span>
      <button type="button" className="icon-button" aria-label="Próximo mês" onClick={() => onChange(shiftMonth(period, 1))}><ChevronRight size={19} aria-hidden="true" /></button>
    </div>
  )
}
