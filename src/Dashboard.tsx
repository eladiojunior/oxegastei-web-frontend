import { useEffect, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Eye, EyeOff, Plus } from 'lucide-react'
import { formatDate, monthDate, shiftMonth } from './dates'
import MonthPicker from './MonthPicker'
import { currency } from './money'
import { ApiError } from './services/api'
import type { EntryType } from './services/domain'
import { movementsApi, type Movement } from './services/movements'
import './dashboard.css'

type MonthlyEntries = { income: Movement[]; expenses: Movement[] }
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

function total(entries: Movement[], value = (entry: Movement) => entry.value) {
  return entries.reduce((cents, entry) => cents + Math.round(value(entry) * 100), 0) / 100
}

function summarize(entries: Movement[]) {
  return {
    scheduled: total(entries),
    settled: total(entries.filter(entry => entry.settled), entry => entry.settledValue ?? entry.value),
    pending: total(entries.filter(entry => !entry.settled)),
  }
}

export default function Dashboard({ name, period, onPeriodChange, ...props }: DashboardProps) {
  return (
    <div className="page-wrap dashboard-page">
      <header className="welcome-row dashboard-header">
        <div>
          <h1>Olá, {name.trim().split(/\s+/)[0]}</h1>
          <p className="subtitle">Acompanhe as receitas e despesas lançadas para o mês.</p>
        </div>
        <MonthPicker period={period} onChange={onPeriodChange} label="Mês da visão geral" />
      </header>
      <DashboardMonth key={period} period={period} {...props} />
      <footer className="footer-note"><span>Oxe, Gastei! · Seu dinheiro com mais clareza</span></footer>
    </div>
  )
}

function DashboardMonth({ period, token, showBalance, onToggleBalance, onOpenMovements, onSessionExpired }: Omit<DashboardProps, 'name' | 'onPeriodChange'>) {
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
      try {
        const entries = await loadMonth(period, token, signal)
        if (signal.aborted) return
        setMonth({ data: entries })
      } catch (error) {
        showError(error, message => setMonth({ error: message }), 'Não foi possível carregar os lançamentos do mês.')
        return
      }

      try {
        const months = Array.from({ length: 5 }, (_, index) => shiftMonth(period, index - 5))
        const data = await Promise.all(months.map(async pastPeriod => {
          const entries = await loadMonth(pastPeriod, token, signal)
          return { period: pastPeriod, income: total(entries.income), expenses: total(entries.expenses) }
        }))
        if (!signal.aborted) setHistory({ data })
      } catch (error) {
        showError(error, message => setHistory({ error: message }), 'Não foi possível carregar o histórico mensal.')
      }
    }

    void load()
    return () => controller.abort()
  }, [period, token, onSessionExpired, revision])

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
  ].sort((a, b) => (b.recordedAt ?? b.date ?? '').localeCompare(a.recordedAt ?? a.date ?? '')
    || b.id.localeCompare(a.id)).slice(0, 4)

  return (
    <>
      {income && expenses ? (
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
              <div className="balance-foot">Receitas menos despesas lançadas</div>
              <div className="balance-decoration" /><div className="balance-decoration decoration-two" />
            </article>
            <article className="summary-card">
              <div className="summary-icon income-icon"><ArrowDownLeft size={19} aria-hidden="true" /></div>
              <h2 className="summary-label">Receitas do mês</h2>
              <strong>{currency.format(income.scheduled)}</strong>
              <p className="dashboard-summary-detail">{currency.format(income.settled)} recebido</p>
            </article>
            <article className="summary-card">
              <div className="summary-icon expense-icon"><ArrowUpRight size={19} aria-hidden="true" /></div>
              <h2 className="summary-label">Despesas do mês</h2>
              <strong>{currency.format(expenses.scheduled)}</strong>
              <p className="dashboard-summary-detail">{currency.format(expenses.settled)} pago</p>
            </article>
          </section>
          <div className="content-grid">
            <section className="panel cashflow-panel" aria-labelledby="dashboard-history-title">
              <div className="panel-header"><div><h2 id="dashboard-history-title">Receitas e despesas</h2><p>Totais lançados nos seis meses até o mês selecionado.</p></div></div>
              {history.error ? (
                <div className="dashboard-state"><p role="alert">{history.error}</p><button type="button" className="cancel-button" onClick={reload}>Tentar novamente</button></div>
              ) : history.data ? (
                <HistoryChart rows={[...history.data, { period, income: income.scheduled, expenses: expenses.scheduled }]} />
              ) : <p className="dashboard-state" role="status">Carregando histórico…</p>}
            </section>
            <section className="panel dashboard-pending" aria-labelledby="dashboard-pending-title">
              <div className="panel-header"><div><h2 id="dashboard-pending-title">Pendências do mês</h2><p>Lançamentos que ainda aguardam liquidação.</p></div></div>
              <dl>
                <div><dt>A receber</dt><dd>{currency.format(income.pending)}</dd></div>
                <div><dt>A pagar</dt><dd>{currency.format(expenses.pending)}</dd></div>
              </dl>
            </section>
          </div>
        </>
      ) : (
        <section className="panel dashboard-load" aria-label="Resumo financeiro">
          {month.error ? (
            <div className="dashboard-state"><p role="alert">{month.error}</p><button type="button" className="cancel-button" onClick={reload}>Tentar novamente</button></div>
          ) : <p className="dashboard-state" role="status">Carregando resumo do mês…</p>}
        </section>
      )}

      <section className="panel transactions-panel movement-shortcuts" aria-labelledby="dashboard-recent-title">
        <div className="panel-header transaction-header"><div><h2 id="dashboard-recent-title">Últimos lançamentos do mês</h2></div></div>
        <div className="movement-shortcut-actions">
          <button className="primary-button" type="button" onClick={() => onOpenMovements(1)}><Plus size={17} aria-hidden="true" /> Nova despesa</button>
          <button className="primary-button" type="button" onClick={() => onOpenMovements(2)}><Plus size={17} aria-hidden="true" /> Nova receita</button>
        </div>
        {recent?.length === 0 && <p className="dashboard-state">Nenhum lançamento para este mês.</p>}
        {!!recent?.length && (
          <ul className="dashboard-recent">
            {recent.map(entry => (
              <li className="dashboard-entry" key={`${entry.type}-${entry.id}`}>
                <span className={`transaction-icon ${entry.type === 2 ? 'transaction-income' : 'transaction-expense'}`} aria-hidden="true">
                  {entry.type === 2 ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                </span>
                <div>
                  <strong>{entry.description}</strong>
                  <span>{entry.type === 2 ? 'Receita' : 'Despesa'} · {entry.settled ? (entry.type === 2 ? 'Recebida' : 'Paga') : 'Pendente'}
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

function HistoryChart({ rows }: { rows: MonthlyTotals[] }) {
  const [selectedPeriod, setSelectedPeriod] = useState(rows.at(-1)?.period)
  const selected = rows.find(row => row.period === selectedPeriod)
  const peak = Math.max(0, ...rows.flatMap(row => [row.income, row.expenses]))
  if (!peak) return <p className="dashboard-state">Nenhum lançamento no período.</p>

  return (
    <>
      <div className="chart-legend" aria-hidden="true"><span><i /> Receitas</span><span><i className="legend-expense" /> Despesas</span></div>
      <ul className="dashboard-chart" aria-label="Totais por mês">
        {rows.map(row => {
          const date = monthDate(row.period)
          const label = `${longMonth.format(date)}. Receitas ${currency.format(row.income)}. Despesas ${currency.format(row.expenses)}.`
          return (
            <li key={row.period}>
              <button type="button" title={label} aria-label={label} aria-pressed={row.period === selectedPeriod} onClick={() => setSelectedPeriod(row.period)}>
                <span className="dashboard-bars" aria-hidden="true">
                  <span className="dashboard-income-bar" style={{ height: `${row.income / peak * 100}%` }} />
                  <span className="dashboard-expense-bar" style={{ height: `${row.expenses / peak * 100}%` }} />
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
