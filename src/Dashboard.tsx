import { useEffect, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Eye, EyeOff, Plus } from 'lucide-react'
import { formatDate, localDate, monthDate, shiftMonth } from './dates'
import MonthPicker from './MonthPicker'
import NatureChart, { useNatureNames } from './NatureChart'
import { currency } from './money'
import { ApiError } from './services/api'
import type { EntryType } from './services/domain'
import { movementsApi, type Movement } from './services/movements'
import './dashboard.css'

type MonthlyEntries = { income: Movement[]; expenses: Movement[] }
type FixedEntries = { income: Movement[]; expenses: Movement[] }
type MonthlyTotals = { period: string; income: number; expenses: number }
type LoadState<T> = { data?: T; error?: string }

type DashboardProps = {
  name: string
  token: string
  period: string
  showBalance: boolean
  onToggleBalance: () => void
  onPeriodChange: (period: string) => void
  onOpenMovements: (create?: EntryType) => void
  onSessionExpired: () => void
}

const shortMonth = new Intl.DateTimeFormat('pt-BR', { month: 'short' })
const longMonth = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })

async function loadMonth(period: string, token: string, signal: AbortSignal): Promise<MonthlyEntries> {
  const [income, expenses] = await Promise.all([
    movementsApi.list(2, 'mensais', period, token, signal),
    movementsApi.list(1, 'mensais', period, token, signal),
  ])
  return { income, expenses }
}

async function loadFixedEntries(period: string, token: string, signal: AbortSignal): Promise<FixedEntries> {
  const [income, expenses] = await Promise.all([
    movementsApi.list(2, 'fixas', period, token, signal),
    movementsApi.list(1, 'fixas', period, token, signal),
  ])
  return { income, expenses }
}

function addFixedProjections(entries: Movement[], fixedEntries: Movement[], period: string) {
  const alreadyCreated = new Set(entries.map(entry => entry.fixedId).filter((id): id is string => !!id))
  const projections = fixedEntries.filter(entry => !alreadyCreated.has(entry.id)).map(entry => ({
    ...entry,
    id: `programada:${entry.id}`,
    date: localDate(monthDate(period, 0, entry.day ?? 1)),
    settled: false,
    projected: true,
  }))
  return [...entries, ...projections]
}

function addFixedSchedules(entries: MonthlyEntries, fixedEntries: FixedEntries, period: string): MonthlyEntries {
  return {
    income: addFixedProjections(entries.income, fixedEntries.income, period),
    expenses: addFixedProjections(entries.expenses, fixedEntries.expenses, period),
  }
}

function total(entries: Movement[], value = (entry: Movement) => entry.value) {
  return entries.reduce((cents, entry) => cents + Math.round(value(entry) * 100), 0) / 100
}

function summarize(entries: Movement[]) {
  const recorded = entries.filter(entry => !entry.projected)
  return {
    scheduled: total(entries),
    settled: total(recorded.filter(entry => entry.settled), entry => entry.settledValue ?? entry.value),
    pending: total(recorded.filter(entry => !entry.settled)),
    projected: total(entries.filter(entry => entry.projected)),
  }
}

export default function Dashboard({ name, period, onPeriodChange, ...props }: DashboardProps) {
  const [natureType, setNatureType] = useState<EntryType>(1)
  const names = useNatureNames(props.token, props.onSessionExpired)
  const futurePeriod = period > localDate(new Date()).slice(0, 7)
  return (
    <div className="page-wrap dashboard-page">
      <header className="welcome-row dashboard-header">
        <div>
          <h1>Olá, {name.trim().split(/\s+/)[0]}</h1>
          <p className="subtitle">{futurePeriod
            ? 'Veja os lançamentos e recorrências programadas para o mês selecionado.'
            : 'Compare o mês selecionado com dois meses anteriores e três seguintes.'}</p>
        </div>
        <MonthPicker period={period} onChange={onPeriodChange} label="Mês da visão geral" />
      </header>
      <DashboardMonth key={period} period={period} {...props} names={names} natureType={natureType} onNatureTypeChange={setNatureType} />
      <footer className="footer-note"><span>Oxe, Gastei! · Seu dinheiro com mais clareza</span></footer>
    </div>
  )
}

function DashboardMonth({ period, token, showBalance, onToggleBalance, onOpenMovements, onSessionExpired, names, natureType, onNatureTypeChange }: Omit<DashboardProps, 'name' | 'onPeriodChange'> & {
  names: ReturnType<typeof useNatureNames>
  natureType: EntryType
  onNatureTypeChange: (type: EntryType) => void
}) {
  const currentPeriod = localDate(new Date()).slice(0, 7)
  const futurePeriod = period > currentPeriod
  const timelineIncludesFuture = shiftMonth(period, 3) > currentPeriod
  const [month, setMonth] = useState<LoadState<MonthlyEntries>>({})
  const [history, setHistory] = useState<LoadState<MonthlyTotals[]>>({})
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    function showError(error: unknown, setError: (message: string) => void, fallback: string) {
      if (signal.aborted) return
      if (error instanceof ApiError && error.status === 401) onSessionExpired()
      else setError(error instanceof ApiError ? error.message : fallback)
    }

    async function load() {
      let fixedEntries: FixedEntries | undefined
      const timeline = Array.from({ length: 6 }, (_, index) => shiftMonth(period, index - 2))
      const otherMonths = timeline.filter(timelinePeriod => timelinePeriod !== period)
      const needsFixedEntries = timeline.some(timelinePeriod => timelinePeriod > currentPeriod)
      try {
        const [monthlyEntries, schedules] = await Promise.all([
          loadMonth(period, token, signal),
          needsFixedEntries ? loadFixedEntries(period, token, signal) : Promise.resolve(undefined),
        ])
        if (signal.aborted) return
        fixedEntries = schedules
        const entries = schedules && period > currentPeriod
          ? addFixedSchedules(monthlyEntries, schedules, period)
          : monthlyEntries
        setMonth({ data: entries })
      } catch (error) {
        showError(error, message => setMonth({ error: message }), 'Não foi possível carregar os lançamentos do mês.')
        return
      }

      try {
        const data = await Promise.all(otherMonths.map(async timelinePeriod => {
          const monthlyEntries = await loadMonth(timelinePeriod, token, signal)
          const entries = fixedEntries && timelinePeriod > currentPeriod
            ? addFixedSchedules(monthlyEntries, fixedEntries, timelinePeriod)
            : monthlyEntries
          return { period: timelinePeriod, income: total(entries.income), expenses: total(entries.expenses) }
        }))
        if (!signal.aborted) setHistory({ data })
      } catch (error) {
        showError(error, message => setHistory({ error: message }), 'Não foi possível carregar o histórico mensal.')
      }
    }

    void load()
    return () => controller.abort()
  }, [period, token, onSessionExpired, revision, currentPeriod])

  function reload() {
    setMonth({})
    setHistory({})
    setRevision(value => value + 1)
  }

  const income = month.data && summarize(month.data.income)
  const expenses = month.data && summarize(month.data.expenses)
  const recent = month.data && [
    ...month.data.income.map(entry => ({ ...entry, type: 2 as const })),
    ...month.data.expenses.map(entry => ({ ...entry, type: 1 as const })),
  ].sort((a, b) => {
    if (a.projected !== b.projected) return a.projected ? -1 : 1
    if (a.projected) return (a.date ?? '').localeCompare(b.date ?? '') || a.id.localeCompare(b.id)
    return (b.recordedAt ?? b.date ?? '').localeCompare(a.recordedAt ?? a.date ?? '') || b.id.localeCompare(a.id)
  }).slice(0, 4)

  return (
    <>
      {income && expenses && month.data ? (
        <>
          <section className="overview-grid" aria-label="Resumo financeiro">
            <article className="balance-card">
              <div className="balance-top">
                <span>Resultado do mês</span>
                <button className="visibility-toggle" type="button" onClick={onToggleBalance} aria-label={showBalance ? 'Ocultar resultado' : 'Mostrar resultado'}>
                  {showBalance ? <Eye size={17} /> : <EyeOff size={17} />}
                </button>
              </div>
              <div className="balance-value">{showBalance ? currency.format((Math.round(income.scheduled * 100) - Math.round(expenses.scheduled * 100)) / 100) : '••••••••'}</div>
              <div className="balance-foot">{futurePeriod ? 'Inclui lançamentos e valores recorrentes programados' : 'Receitas menos despesas lançadas'}</div>
              <div className="balance-decoration" /><div className="balance-decoration decoration-two" />
            </article>
            <article className="summary-card">
              <div className="summary-icon income-icon"><ArrowDownLeft size={19} aria-hidden="true" /></div>
              <h2 className="summary-label">Receitas do mês</h2>
              <strong>{currency.format(income.scheduled)}</strong>
              <p className="dashboard-summary-detail">{currency.format(income.settled)} recebido
                {income.projected > 0 && ` · ${currency.format(income.projected)} programado`}</p>
            </article>
            <article className="summary-card">
              <div className="summary-icon expense-icon"><ArrowUpRight size={19} aria-hidden="true" /></div>
              <h2 className="summary-label">Despesas do mês</h2>
              <strong>{currency.format(expenses.scheduled)}</strong>
              <p className="dashboard-summary-detail">{currency.format(expenses.settled)} pago
                {expenses.projected > 0 && ` · ${currency.format(expenses.projected)} programado`}</p>
            </article>
          </section>
          <div className="content-grid">
            <section className="panel cashflow-panel" aria-labelledby="dashboard-history-title">
              <div className="panel-header"><div><h2 id="dashboard-history-title">Receitas e despesas</h2><p>{timelineIncludesFuture
                ? 'Dois meses anteriores, mês selecionado e três seguintes; os meses futuros incluem recorrências programadas.'
                : 'Totais lançados nos seis meses exibidos.'}</p></div></div>
              {history.error ? (
                <div className="dashboard-state"><p role="alert">{history.error}</p><button type="button" className="cancel-button" onClick={reload}>Tentar novamente</button></div>
              ) : history.data ? (
                <HistoryChart
                  rows={[...history.data, { period, income: income.scheduled, expenses: expenses.scheduled }].sort((a, b) => a.period.localeCompare(b.period))}
                  initialPeriod={period}
                />
              ) : <p className="dashboard-state" role="status">Carregando histórico…</p>}
            </section>
            <section className="panel dashboard-pending" aria-labelledby="dashboard-pending-title">
              <div className="panel-header"><div><h2 id="dashboard-pending-title">{futurePeriod ? 'Pendências e programação' : 'Pendências do mês'}</h2><p>{futurePeriod
                ? 'Pendências já lançadas e valores recorrentes previstos.'
                : 'Lançamentos que ainda aguardam liquidação.'}</p></div></div>
              <dl>
                <div><dt>A receber</dt><dd>{currency.format(income.pending)}</dd></div>
                <div><dt>A pagar</dt><dd>{currency.format(expenses.pending)}</dd></div>
                {futurePeriod && <>
                  <div><dt>Receitas programadas</dt><dd>{currency.format(income.projected)}</dd></div>
                  <div><dt>Despesas programadas</dt><dd>{currency.format(expenses.projected)}</dd></div>
                </>}
              </dl>
            </section>
          </div>
          <NatureChart names={names} type={natureType} onChange={onNatureTypeChange}
            entries={natureType === 1 ? month.data.expenses : month.data.income}
            month={longMonth.format(monthDate(period))} showBalance={showBalance} />
        </>
      ) : (
        <section className="panel dashboard-load" aria-label="Resumo financeiro">
          {month.error ? (
            <div className="dashboard-state"><p role="alert">{month.error}</p><button type="button" className="cancel-button" onClick={reload}>Tentar novamente</button></div>
          ) : <p className="dashboard-state" role="status">Carregando resumo do mês…</p>}
        </section>
      )}

      <section className="panel transactions-panel movement-shortcuts" aria-labelledby="dashboard-recent-title">
        <div className="panel-header transaction-header"><div><h2 id="dashboard-recent-title">{futurePeriod ? 'Lançamentos e programações do mês' : 'Últimos lançamentos do mês'}</h2></div></div>
        <div className="movement-shortcut-actions">
          <button className="primary-button" type="button" onClick={() => onOpenMovements(1)}><Plus size={17} aria-hidden="true" /> Nova despesa</button>
          <button className="primary-button" type="button" onClick={() => onOpenMovements(2)}><Plus size={17} aria-hidden="true" /> Nova receita</button>
        </div>
        {recent?.length === 0 && <p className="dashboard-state">{futurePeriod
          ? 'Nenhum lançamento ou valor fixo programado para este mês.'
          : 'Nenhum lançamento para este mês.'}</p>}
        {!!recent?.length && (
          <ul className="dashboard-recent">
            {recent.map(entry => (
              <li className="dashboard-entry" key={`${entry.type}-${entry.id}`}>
                <span className={`transaction-icon ${entry.type === 2 ? 'transaction-income' : 'transaction-expense'}`} aria-hidden="true">
                  {entry.type === 2 ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                </span>
                <div>
                  <strong>{entry.description}</strong>
                  <span>{entry.type === 2 ? 'Receita' : 'Despesa'} · {entry.projected ? 'Programada' : entry.settled ? (entry.type === 2 ? 'Recebida' : 'Paga') : 'Pendente'}
                    {entry.date && ` · ${formatDate(entry.date)}`}
                  </span>
                </div>
                <strong className={`transaction-amount ${entry.type === 2 ? 'in' : 'out'}`}>
                  {currency.format(entry.type === 2 ? entry.value : -entry.value)}
                </strong>
              </li>
            ))}
          </ul>
        )}
        <button className="all-transactions" type="button" onClick={() => onOpenMovements()}>Ver todos os lançamentos <ArrowUpRight size={15} aria-hidden="true" /></button>
      </section>
    </>
  )
}

function HistoryChart({ rows, initialPeriod }: { rows: MonthlyTotals[]; initialPeriod: string }) {
  const [selectedPeriod, setSelectedPeriod] = useState(initialPeriod)
  const selected = rows.find(row => row.period === selectedPeriod)
  const peak = Math.max(0, ...rows.flatMap(row => [row.income, row.expenses]))

  return (
    <>
      {!peak && <p className="dashboard-state">Nenhum lançamento no período.</p>}
      <div className="chart-legend" aria-hidden="true"><span><i /> Receitas</span><span><i className="legend-expense" /> Despesas</span></div>
      <ul className="dashboard-chart" aria-label="Totais por mês">
        {rows.map(row => {
          const date = monthDate(row.period)
          const label = `${longMonth.format(date)}. Receitas ${currency.format(row.income)}. Despesas ${currency.format(row.expenses)}.`
          return (
            <li key={row.period}>
              <button type="button" title={label} aria-label={label} aria-pressed={row.period === selectedPeriod} onClick={() => setSelectedPeriod(row.period)}>
                <span className="dashboard-bars" aria-hidden="true">
                  <span className="dashboard-income-bar" style={{ height: `${peak ? row.income / peak * 100 : 0}%` }} />
                  <span className="dashboard-expense-bar" style={{ height: `${peak ? row.expenses / peak * 100 : 0}%` }} />
                </span>
                <span aria-hidden="true">{shortMonth.format(date).replace('.', '')}</span>
              </button>
            </li>
          )
        })}
      </ul>
      {selected && <p className="dashboard-chart-selection" role="status">
        <strong>{longMonth.format(monthDate(selected.period))}</strong>
        <span>Receitas {currency.format(selected.income)}</span>
        <span>Despesas {currency.format(selected.expenses)}</span>
      </p>}
    </>
  )
}
