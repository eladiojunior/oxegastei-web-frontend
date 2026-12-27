import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { formatDate, localDate } from './dates'
import { currency } from './money'
import { ApiError } from './services/api'
import { domainApi, type EntryType } from './services/domain'
import type { Movement } from './services/movements'

export function useNatureNames(token: string, onSessionExpired: () => void) {
  const [data, setData] = useState<Map<string, string>>()
  const [failed, setFailed] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    domainApi.list('naturezas', token, signal).then(items => {
      if (!signal.aborted) setData(new Map(items.map(item => [item.id, item.name])))
    }).catch(error => {
      if (signal.aborted) return
      if (error instanceof ApiError && error.status === 401) onSessionExpired()
      else setFailed(true)
    })
    return () => controller.abort()
  }, [token, onSessionExpired, revision])
  function retry() {
    setFailed(false)
    setRevision(value => value + 1)
  }
  return { data, failed, retry }
}

type Props = {
  entries: Movement[]
  names: ReturnType<typeof useNatureNames>
  month: string
  type: EntryType
  onChange: (type: EntryType) => void
  showBalance: boolean
}

const percentage = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })
const colors = ['#cf6041', '#2777a1', '#dfa12e', '#7962a6', '#288d87', '#a34468']

type Group = { id: string; name: string; cents: number; entries: Movement[] }

function groupByNature(entries: Movement[], names: Map<string, string>) {
  const groups = new Map<string, Group>()
  for (const entry of entries) {
    const id = names.get(entry.natureId)?.trim() ? entry.natureId : ''
    const group: Group = groups.get(id) ?? { id, name: names.get(id) || 'Sem natureza identificada', cents: 0, entries: [] }
    group.cents += Math.round(entry.value * 100)
    group.entries.push(entry)
    groups.set(id, group)
  }
  return Array.from(groups.values())
    .filter(row => row.cents > 0)
    .sort((a, b) => b.cents - a.cents || a.name.localeCompare(b.name, 'pt-BR'))
}

export default function NatureChart({ entries, names, month, type, onChange, showBalance }: Props) {
  const [selected, setSelected] = useState<Group>()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (selected) dialog.current?.showModal()
  }, [selected])
  function closeDetail() {
    dialog.current?.close()
    setSelected(undefined)
  }
  const groups = names.data ? groupByNature(entries, names.data) : []
  const total = groups.reduce((sum, row) => sum + row.cents, 0)
  const rest = groups.length > colors.length ? groups.slice(colors.length - 1) : []
  const slices = rest.length ? [
    ...groups.slice(0, colors.length - 1),
    { id: 'other', name: `Outras (${rest.length})`, cents: rest.reduce((sum, row) => sum + row.cents, 0),
      entries: rest.flatMap(row => row.entries) },
  ] : groups
  const palette = type === 1 ? [...colors] : ['#137c6d', ...colors.slice(1, 4), colors[0], colors[5]]
  if (rest.length) palette[slices.length - 1] = '#829197'
  const amount = (cents: number) => showBalance ? currency.format(cents / 100) : '••••••'
  const today = localDate(new Date())
  function label(row: Group, color?: string) {
    const share = row.cents / total
    return (
      <span className="nature-row">
        {color && <i style={{ backgroundColor: color }} aria-hidden="true" />}
        <span>{row.name}</span>
        <strong>{amount(row.cents)}</strong>
        <span className="nature-share">{share < 0.001 ? '<0,1%' : percentage.format(share)}</span>
      </span>
    )
  }

  function legendButton(row: Group, color?: string) {
    return <button type="button" aria-haspopup="dialog" onClick={() => setSelected(row)}>
      {label(row, color)}
    </button>
  }

  return (
    <section className="panel nature-panel" aria-labelledby="nature-title">
      <div className="panel-header">
        <div>
          <h2 id="nature-title">Por natureza da conta</h2>
          <p>{month}{entries.some(entry => entry.projected) && ' · Inclui valores programados'}</p>
        </div>
        <div className="domain-type-filter" role="group" aria-label="Tipo de lançamento no gráfico">
          <button type="button" aria-pressed={type === 1} onClick={() => onChange(1)}>Despesas</button>
          <button type="button" aria-pressed={type === 2} onClick={() => onChange(2)}>Receitas</button>
        </div>
      </div>
      {!entries.length ? (
        <p className="dashboard-state" role="status">Nenhuma {type === 1 ? 'despesa' : 'receita'} neste mês.</p>
      ) : names.failed ? (
        <div className="dashboard-state">
          <p role="alert">Não foi possível carregar as naturezas da conta.</p>
          <button type="button" className="cancel-button" onClick={names.retry}>Tentar novamente</button>
        </div>
      ) : !names.data ? <p className="dashboard-state" role="status">Carregando naturezas…</p>
        : !total ? <p className="dashboard-state" role="status">Sem valores para distribuir neste mês.</p>
        : (
          <div className="nature-content">
            <div className="nature-ring">
              <svg viewBox="0 0 100 100" fill="none" strokeWidth="14" aria-label="Lançamentos por natureza" role="group">
                {slices.map((row, index) => {
                  const start = slices.slice(0, index).reduce((sum, item) => sum + item.cents, 0)
                  const point = (cents: number) => {
                    const angle = cents / total * 2 * Math.PI
                    return `${50 + 43 * Math.sin(angle)} ${50 - 43 * Math.cos(angle)}`
                  }
                  return (
                    <g key={row.id} stroke={palette[index]} role="button" tabIndex={0} aria-haspopup="dialog"
                      aria-label={`Ver lançamentos de ${row.name}, ${amount(row.cents)}`}
                      onClick={() => setSelected(row)}
                      onKeyDown={event => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          setSelected(row)
                        }
                      }}>
                      <title>{row.name} · {amount(row.cents)}</title>
                      {slices.length === 1 ? <circle cx="50" cy="50" r="43" /> :
                        <path d={`M ${point(start)} A 43 43 0 ${row.cents > total / 2 ? 1 : 0} 1 ${point(start + row.cents)}`} />}
                    </g>
                  )
                })}
              </svg>
              <div role="status">
                <span>{type === 1 ? 'Despesas' : 'Receitas'}</span>
                <strong>{amount(total)}</strong>
              </div>
            </div>
            <ul className="nature-list" key={type} aria-label="Participação no total do mês">
              {slices.map((row, index) => (
                <li key={row.id}>
                  {rest.length && index === slices.length - 1 ? (
                    <details>
                      <summary>{label(row, palette[index])}</summary>
                      <ul>{rest.map(item => <li key={item.id}>{legendButton(item)}</li>)}</ul>
                    </details>
                  ) : legendButton(row, palette[index])}
                </li>
              ))}
            </ul>
          </div>
        )}
      {selected && (
        <dialog className="modal domain-dialog nature-dialog" ref={dialog} aria-labelledby="nature-detail-title"
          onCancel={event => { event.preventDefault(); closeDetail() }}>
          <div className="modal-heading">
            <h2 id="nature-detail-title">{selected.name}</h2>
            <button type="button" className="icon-button" aria-label="Fechar lançamentos" onClick={closeDetail}>
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <p>{type === 1 ? 'Despesas' : 'Receitas'} de {month}</p>
          <div className="nature-total">
            <span>{selected.entries.length} {selected.entries.length === 1 ? 'lançamento' : 'lançamentos'}</span>
            <strong>{amount(selected.cents)}</strong>
          </div>
          <ul tabIndex={0} aria-label="Lançamentos da natureza">
            {[...selected.entries].sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999')).map(entry => {
              const status = entry.projected ? 'Programada' : entry.settled ? (type === 1 ? 'Paga' : 'Recebida')
                : entry.date && entry.date < today ? 'Vencida' : 'Pendente'
              return (
                <li key={entry.id}>
                  <div>
                    <strong>{entry.description || 'Sem descrição'}</strong>
                    {selected.id === 'other' && <span>{names.data?.get(entry.natureId) || 'Sem natureza identificada'}</span>}
                    <span>{entry.date && `${formatDate(entry.date)} · `}{status}</span>
                  </div>
                  <strong>{amount(Math.round(entry.value * 100))}</strong>
                </li>
              )
            })}
          </ul>
        </dialog>
      )}
    </section>
  )
}
