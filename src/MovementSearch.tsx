import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, CalendarDays, ChevronRight, Clock, Search, SlidersHorizontal, X } from 'lucide-react'
import DateField from './DateField'
import { formatDate, localDate, monthDate, parseDate } from './dates'
import { amountFrom, currency, formatAmount } from './money'
import type { MovementTarget } from './MovementsPage'
import { ApiError } from './services/api'
import { searchApi, type SearchFilters, type SearchItem, type SearchPage } from './services/search'
import './search.css'

type Props = {
  token: string
  onSessionExpired: () => void
  go: (target: MovementTarget) => void
}

type Criteria = Pick<SearchFilters, 'tipo' | 'situacao'> & {
  text: string
  from: string
  to: string
  amount: string
}

const empty: Criteria = { text: '', from: '', to: '', amount: '' }

function prepare(criteria: Criteria): SearchFilters | string {
  const { tipo, situacao, from, to } = criteria
  const text = criteria.text.trim()
  const byValue = !criteria.amount.trim() && (/^R\$/i.test(text) || /^[\d.,]+$/.test(text))
  const amount = byValue ? text.replace(/^r\$/i, 'R$') : criteria.amount.trim()
  const termo = byValue ? undefined : text || undefined
  const valor = amount ? amountFrom(amount) : undefined
  const dataInicial = parseDate(from)
  const dataFinal = parseDate(to)
  if (termo && termo.length < 2) return 'Digite pelo menos duas letras para buscar.'
  if (valor !== undefined && !(valor > 0)) return 'Informe um valor maior que zero, como 150,00.'
  if ((from && !dataInicial) || (to && !dataFinal)) return 'Complete as datas no formato dd/mm/aaaa.'
  if (dataInicial && dataFinal && dataInicial > dataFinal) return 'A data inicial deve ser anterior ou igual à final.'
  return { termo, valor, tipo, situacao, dataInicial, dataFinal }
}

export default function MovementSearch(props: Props) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  return <>
    <button ref={trigger} className="icon-button search-button" aria-label="Buscar lançamentos" aria-haspopup="dialog"
      type="button" onClick={() => setOpen(true)}><Search size={19} aria-hidden="true"/></button>
    {open && <SearchDialog {...props} close={() => {
      setOpen(false)
      trigger.current?.focus({ preventScroll: true })
    }} go={target => { setOpen(false); props.go(target) }}/>}
  </>
}

function SearchDialog({ close, ...props }: Props & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [criteria, setCriteria] = useState(empty)
  const [expanded, setExpanded] = useState(false)
  const [reset, setReset] = useState(0)
  const { text, tipo, situacao, from, to, amount } = criteria
  const filters = useMemo(() => prepare(criteria), [criteria])
  const today = new Date()
  const month = localDate(today).slice(0, 7)
  const monthStart = formatDate(month + '-01')
  const monthEnd = formatDate(localDate(monthDate(month, 0, 31)))
  const thisMonth = from === monthStart && to === monthEnd
  const end = formatDate(localDate(today))
  today.setDate(today.getDate() - 29)
  const last30 = formatDate(localDate(today))
  const shortcuts = [
    { label: 'Contas que vencem hoje', Icon: CalendarDays, values: { tipo: 'DESPESA', situacao: 'PENDENTE', from: end, to: end } },
    { label: 'Despesas em atraso', Icon: Clock, values: { tipo: 'DESPESA', situacao: 'VENCIDO' } },
    { label: 'Receitas a receber', Icon: ArrowDownLeft, values: { tipo: 'RECEITA', situacao: 'PENDENTE' } },
    { label: 'Despesas dos últimos 30 dias', Icon: ArrowUpRight, values: { tipo: 'DESPESA', from: last30, to: end } },
  ] as const

  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    input.current?.focus()
    return () => node.close()
  }, [])

  function update(next: Partial<Criteria>) {
    setCriteria(previous => ({ ...previous, ...next }))
  }

  function preset(values: Partial<Criteria>) {
    setCriteria({ ...empty, ...values })
    setReset(n => n + 1)
    input.current?.focus()
  }

  const active = [
    tipo === 'DESPESA' ? 'Despesas' : tipo === 'RECEITA' ? 'Receitas' : '',
    situacao === 'PENDENTE' ? 'Pendentes' : situacao === 'VENCIDO' ? 'Vencidas' : situacao === 'LIQUIDADO' ? 'Liquidadas' : '',
    from && 'De ' + from, to && 'Até ' + to, amount && 'R$ ' + amount,
  ].filter(Boolean)
  const hasQuery = !!(active.length || text.trim())
  return (
    <dialog className="modal domain-dialog domain-page movement-dialog search-dialog" ref={dialog}
      aria-labelledby="search-title" onCancel={event => { event.preventDefault(); close() }}>
      <div className="modal-heading">
        <h2 id="search-title">Buscar lançamentos</h2>
        <button className="icon-button" type="button" aria-label="Fechar busca" onClick={close}><X size={20}/></button>
      </div>
      <label className="domain-search">
        <Search size={18} aria-hidden="true"/>
        <input ref={input} type="search" value={text} maxLength={100} autoComplete="off"
          aria-label="Descrição, natureza ou valor" placeholder="Descrição, natureza ou valor"
          onChange={event => update({ text: event.target.value })}/>
      </label>
      <div className="search-tools">
        <button aria-expanded={expanded} aria-controls="search-fields" onClick={() => setExpanded(!expanded)}>
          <SlidersHorizontal size={16}/> Filtros{active.length ? ' (' + active.length + ')' : ''}
        </button>
        <button aria-pressed={thisMonth} onClick={() => {
          update({ from: thisMonth ? '' : monthStart, to: thisMonth ? '' : monthEnd })
          setReset(n => n + 1)
        }}>Este mês</button>
        {hasQuery && <button onClick={() => preset({})}>Limpar tudo</button>}
      </div>
      {!expanded && active.length > 0 && <p className="search-caption">{active.join(' · ')}</p>}
      <div id="search-fields" hidden={!expanded} key={reset}>
        <div className="domain-fields movement-form-grid">
          <label className="form-field">Tipo
            <select value={tipo ?? ''} onChange={e => {
              const value = e.target.value as Criteria['tipo'] | ''
              update({ tipo: value || undefined, situacao: value === 'RECEITA' && situacao === 'VENCIDO' ? undefined : situacao })
            }}>
              <option value="">Todos</option><option value="DESPESA">Despesas</option><option value="RECEITA">Receitas</option>
            </select>
          </label>
          <label className="form-field">Situação
            <select value={situacao ?? ''} onChange={e => update({ situacao: (e.target.value || undefined) as Criteria['situacao'] })}>
              <option value="">Todas</option><option value="PENDENTE">Pendentes</option>
              <option value="LIQUIDADO">Liquidadas</option>
              {tipo !== 'RECEITA' && <option value="VENCIDO">Vencidas</option>}
            </select>
          </label>
          <DateField label="Data inicial" name="from" date={parseDate(from) ?? ''} required={false} onChange={value => update({ from: value })}/>
          <DateField label="Data final" name="to" date={parseDate(to) ?? ''} required={false} onChange={value => update({ to: value })}/>
          <label className="form-field">Valor exato (R$)
            <input inputMode="decimal" value={amount} placeholder="0,00" onChange={e => update({ amount: e.target.value })}
              onBlur={() => { if (amountFrom(amount) > 0) update({ amount: formatAmount(amountFrom(amount)) }) }}/>
          </label>
          <p className="search-caption">Use a data prevista de recebimento ou vencimento e o valor de cada parcela.</p>
        </div>
      </div>
      {!hasQuery ? <section className="search-presets">
        <h3>Buscas rápidas</h3>
        {shortcuts.map(({ label, Icon, values }) => <button key={label} onClick={() => preset(values)}>
          <Icon size={17} aria-hidden="true"/>{label}<ChevronRight size={16} aria-hidden="true"/>
        </button>)}
      </section> : typeof filters === 'string' ? <p role="status">{filters}</p> :
        <Results key={JSON.stringify(filters)} {...props} filters={filters}/>}
    </dialog>
  )
}

function Results({ filters, token, onSessionExpired, go }: Props & { filters: SearchFilters }) {
  const [page, setPage] = useState(0)
  const [retry, setRetry] = useState(0)
  const [data, setData] = useState<SearchPage>()
  const [error, setError] = useState('')
  const heading = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const timer = window.setTimeout(async () => {
      try {
        const result = await searchApi.movements(token, filters, page, signal)
        if (!signal.aborted) setData(result)
      } catch (cause) {
        if (signal.aborted) return
        if (cause instanceof ApiError && cause.status === 401) onSessionExpired()
        else setError(cause instanceof ApiError ? cause.message : 'Não foi possível buscar os lançamentos.')
      }
    }, retry || page ? 0 : 350)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [token, filters, page, retry, onSessionExpired])

  function changePage(next: number) {
    setError('')
    setPage(next)
    heading.current?.focus()
    heading.current?.scrollIntoView({ block: 'nearest' })
  }

  return <section className="search-results" aria-label="Resultados">
    <div ref={heading} role="status" tabIndex={-1}>
      {error ? null : data?.pagina !== page ? 'Buscando…' :
        !data.totalRegistros ? 'Nenhum lançamento encontrado. Experimente outro valor ou período.' :
        <strong>{data.totalRegistros === 1 ? '1 lançamento' : data.totalRegistros + ' lançamentos'}
          {filters.valor !== undefined && ' de ' + currency.format(filters.valor)}
        </strong>}
    </div>
    {error ? <div><p role="alert">{error}</p>
      <button className="cancel-button" onClick={() => { setError(''); setRetry(n => n + 1) }}>Tentar novamente</button>
    </div> : data?.pagina === page && data.totalRegistros > 0 && <>
      <dl className="search-totals">
        {filters.tipo !== 'RECEITA' && <div><dt>Despesas</dt>
          <dd>{currency.format(data.totais.despesasLancadas)}<small>Pago {currency.format(data.totais.despesasPagas)}</small></dd>
        </div>}
        {filters.tipo !== 'DESPESA' && filters.situacao !== 'VENCIDO' && <div><dt>Receitas</dt>
          <dd>{currency.format(data.totais.receitasLancadas)}<small>Recebido {currency.format(data.totais.receitasRecebidas)}</small></dd>
        </div>}
      </dl>
      <ul>{data.lancamentos.map(item => <li key={item.tipo + item.idLancamento}>
        <ResultRow item={item} go={go}/>
      </li>)}</ul>
    </>}
    {(page > 0 || data?.temProximaPagina) && <nav aria-label="Páginas da busca">
      <button className="cancel-button" disabled={!page} onClick={() => changePage(page - 1)}>Anterior</button>
      <span>Página {page + 1}</span>
      <button className="cancel-button" disabled={data?.pagina !== page || !data.temProximaPagina || !!error}
        onClick={() => changePage(page + 1)}>Próxima</button>
    </nav>}
  </section>
}

function ResultRow({ item, go }: { item: SearchItem; go: Props['go'] }) {
  const expense = item.tipo === 'DESPESA'
  const status = item.liquidado ? (expense ? 'Paga' : 'Recebida') : item.vencido ? 'Vencida' : 'Pendente'
  const date = item.dataReferencia
  return <button className="search-row" disabled={!date} onClick={() => date && go({
    id: item.idLancamento, type: expense ? 1 : 2, period: date.slice(0, 7), source: 'search',
  })}>
    <span><strong>{item.descricao || 'Sem descrição'}</strong>
      <small>{[expense ? 'Despesa' : 'Receita', item.nomeNatureza, date ? formatDate(date) : 'Data indisponível'].filter(Boolean).join(' · ')}</small>
    </span>
    <span><strong>{currency.format(item.valor)}</strong>
      <small data-overdue={item.vencido}>{status}
        {item.valorLiquidado != null && item.valorLiquidado !== item.valor && ' · ' + currency.format(item.valorLiquidado)}</small>
    </span>
  </button>
}
