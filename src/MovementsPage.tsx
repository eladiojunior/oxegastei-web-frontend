import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Plus, X } from 'lucide-react'
import { formatDate, localDate, monthDate, parseDate } from './dates'
import DateField from './DateField'
import MonthPicker from './MonthPicker'
import MoneyInput from './MoneyInput'
import { amountFrom, currency } from './money'
import { ApiError } from './services/api'
import { domainApi, type DomainItem, type EntryType } from './services/domain'
import { movementsApi, type Frequency, type Movement, type Reversal } from './services/movements'

type Choice = { id: string; name: string }
type References = { natures: DomainItem[]; forms: DomainItem[] }
type LoadState<T> = { data?: T; error?: string }
type InstallmentAmountMode = 'total' | 'per-installment'
type Action =
  | { kind: 'save'; frequency: Frequency; entry?: Movement; template?: Movement }
  | { kind: 'remove' | 'settle' | 'reverse' | 'history'; frequency: Frequency; entry: Movement }

type SessionProps = { token: string; onSessionExpired: () => void }

function handleError(cause: unknown, onSessionExpired: () => void, fallback: string) {
  if (cause instanceof ApiError && cause.status === 401) {
    onSessionExpired()
    return ''
  }
  return cause instanceof ApiError ? cause.message : fallback
}

export type MovementTarget = { id: string; type: EntryType; period: string; source?: 'search' | 'notification' }

export default function MovementsPage({ token, onSessionExpired, startCreating, initialPeriod, target, onChanged }: SessionProps & {
  target?: MovementTarget
  onChanged: (id?: string) => void
  startCreating: EntryType | null
  initialPeriod: string
}) {
  const [type, setType] = useState<EntryType>(target?.type ?? startCreating ?? 1)
  const highlighted = useRef<HTMLLIElement>(null)
  const [frequency, setFrequency] = useState<Frequency>('mensais')
  const [overdueOnly, setOverdueOnly] = useState(false)
  const [period, setPeriod] = useState(initialPeriod)
  const [list, setList] = useState<LoadState<Movement[]>>({})
  const [references, setReferences] = useState<LoadState<References>>({})
  const [revision, setRevision] = useState(0)
  const [referenceRevision, setReferenceRevision] = useState(0)
  const [feedback, setFeedback] = useState<{ message: string; warning: boolean }>()
  const [action, setAction] = useState<Action | null>(startCreating ? { kind: 'save', frequency: 'mensais' } : null)
  const kind = type === 1 ? 'despesa' : 'receita'
  const monthly = frequency === 'mensais'
  const listPeriod = monthly ? period : ''
  const highlightId = target?.type === type && target.period === listPeriod && !revision ? target.id : undefined

  useEffect(() => {
    if (!highlightId || !list.data) return
    highlighted.current?.focus({ preventScroll: true })
    highlighted.current?.scrollIntoView({ block: 'center' })
  }, [highlightId, list.data])

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      domainApi.list('naturezas', token, controller.signal),
      domainApi.list('formas', token, controller.signal),
    ]).then(([natures, forms]) => {
      if (!controller.signal.aborted) setReferences({ data: { natures, forms } })
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return
      setReferences({ error: handleError(cause, onSessionExpired, 'Não foi possível carregar as naturezas e formas de lançamento.') })
    })
    return () => controller.abort()
  }, [token, onSessionExpired, referenceRevision])

  useEffect(() => {
    const controller = new AbortController()
    movementsApi.list(type, frequency, listPeriod, token, controller.signal).then(rows => {
      if (controller.signal.aborted) return
      rows.sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || (a.day ?? 0) - (b.day ?? 0)
        || a.description.localeCompare(b.description, 'pt-BR'))
      setList({ data: rows })
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return
      setList({ error: handleError(cause, onSessionExpired, 'Não foi possível carregar os lançamentos.') })
    })
    return () => controller.abort()
  }, [type, frequency, listPeriod, token, onSessionExpired, revision])

  function changeView(update: () => void) {
    update()
    setList({})
    setFeedback(undefined)
  }

  function open(nextAction: Action) {
    setAction(nextAction)
    setFeedback(undefined)
  }

  function onSaved(message: string, savedDate?: string, warning = false) {
    onChanged(action?.entry?.id)
    setAction(null)
    setFeedback({ message, warning })
    setList({})
    setRevision(value => value + 1)
    if (savedDate) {
      setFrequency('mensais')
      setPeriod(savedDate.slice(0, 7))
    }
  }

  const today = localDate(new Date())
  const isOverdue = (entry: Movement) => !entry.settled && !!entry.date && entry.date < today
  const overdueEntries = monthly ? list.data?.filter(isOverdue) : undefined
  const visibleEntries = monthly && overdueOnly ? overdueEntries : list.data
  const initialDate = action?.kind === 'save' && action.template
    ? localDate(monthDate(period, 0, action.template.day))
    : today.startsWith(period) ? today : `${period}-01`

  return (
    <div className="page-wrap domain-page movements-page">
      <header className="domain-header">
        <div><h1>Lançamentos</h1><p>Acompanhe suas receitas e despesas.</p></div>
        <button className="primary-button" type="button" onClick={() => open({ kind: 'save', frequency })}>
          <Plus size={18} aria-hidden="true" /> Nova {kind}
        </button>
      </header>
      <div className={`domain-feedback ${feedback?.warning ? 'movement-warning' : ''}`} role="status">{feedback?.message}</div>

      <section className="panel" aria-label="Lista de lançamentos">
        <div className="domain-toolbar movements-toolbar">
          <div className="domain-type-filter" role="group" aria-label="Tipo de lançamento">
            <button type="button" aria-pressed={type === 1} onClick={() => type !== 1 && changeView(() => setType(1))}>Despesas</button>
            <button type="button" aria-pressed={type === 2} onClick={() => type !== 2 && changeView(() => setType(2))}>Receitas</button>
          </div>
          <div className="domain-type-filter" role="group" aria-label="Frequência">
            <button type="button" aria-pressed={monthly} onClick={() => !monthly && changeView(() => setFrequency('mensais'))}>Mensais</button>
            <button type="button" aria-pressed={!monthly} onClick={() => monthly && changeView(() => {
              setFrequency('fixas')
              setOverdueOnly(false)
            })}>Fixas</button>
          </div>
          {monthly && (
            <div className="domain-type-filter" role="group" aria-label="Situação dos lançamentos">
              <button type="button" aria-pressed={!overdueOnly} onClick={() => setOverdueOnly(false)}>Todos</button>
              <button type="button" aria-pressed={overdueOnly} onClick={() => setOverdueOnly(true)}>
                Vencidos{overdueEntries && ` (${overdueEntries.length})`}
              </button>
            </div>
          )}
          {monthly && <MonthPicker period={period} label="Mês dos lançamentos" onChange={next => changeView(() => setPeriod(next))} />}
        </div>

        {list.error ? (
          <div className="domain-list-state">
            <p role="alert">{list.error}</p>
            <button type="button" className="cancel-button" onClick={() => changeView(() => setRevision(value => value + 1))}>Tentar novamente</button>
          </div>
        ) : !visibleEntries ? <p className="domain-list-state" role="status">Carregando lançamentos…</p>
          : visibleEntries.length === 0 ? (
            <p className="domain-list-state" role="status">
              {monthly ? `Nenhuma ${kind}${overdueOnly ? ' vencida' : ''} neste mês.` : `Nenhuma ${kind} fixa cadastrada.`}
            </p>
          )
            : (
              <ul className="domain-list">
                {visibleEntries.map(entry => {
                  const overdue = isOverdue(entry)
                  const nature = references.data?.natures.find(item => item.id === entry.natureId)
                  const form = references.data?.forms.find(item => item.id === entry.formId)
                  const details = [
                    entry.date ? formatDate(entry.date) : entry.day && `Dia ${entry.day}`,
                    nature?.name,
                    form?.name,
                  ].filter(Boolean).join(' · ')
                  return (
                    <li className="domain-row movement-row" key={entry.id} tabIndex={-1}
                      ref={entry.id === highlightId ? highlighted : undefined} data-highlight={entry.id === highlightId}>
                      <div className="domain-item">
                        {entry.id === highlightId && <p>{target?.source === 'search' ? 'Resultado da busca' : 'Da notificação'}</p>}
                        <strong>{entry.description}</strong>
                        {details && <p>{details}</p>}
                        {entry.note && <p>{entry.note}</p>}
                        <div className="domain-tags">
                          <span className={`domain-tag ${type === 1 ? 'domain-tag-expense' : 'domain-tag-income'}`}>{currency.format(entry.value)}</span>
                          {monthly && <span className={`domain-tag ${entry.settled ? 'domain-tag-income' : overdue ? 'domain-tag-overdue' : ''}`}>
                            {entry.settled ? (type === 1 ? 'Paga' : 'Recebida') : overdue ? 'Vencida' : 'Pendente'}
                          </span>}
                        </div>
                        {entry.settled && (entry.settledValue != null || entry.settledDate) && (
                          <p>{type === 1 ? 'Pagamento' : 'Recebimento'}
                            {entry.settledDate && <> em <time dateTime={entry.settledDate}>{formatDate(entry.settledDate)}</time></>}
                            {entry.settledValue != null && ` · ${currency.format(entry.settledValue)}`}
                          </p>
                        )}
                      </div>
                      <div className="domain-row-actions movement-actions" role="group" aria-label={`Ações de ${entry.description}`}>
                        {!monthly && <button className="cancel-button" type="button" onClick={() => open({ kind: 'save', frequency: 'mensais', template: entry })}>Lançar no mês</button>}
                        {monthly && (
                          <button className="cancel-button" type="button" onClick={() => open({ kind: entry.settled ? 'reverse' : 'settle', frequency, entry })}>
                            {entry.settled ? 'Estornar' : type === 1 ? 'Registrar pagamento' : 'Registrar recebimento'}
                          </button>
                        )}
                        {!entry.settled && (
                          <>
                            <button className="cancel-button" type="button" onClick={() => open({ kind: 'save', frequency, entry })}>Editar</button>
                            <button className="cancel-button domain-remove" type="button" onClick={() => open({ kind: 'remove', frequency, entry })}>Excluir</button>
                          </>
                        )}
                        {monthly && <button className="cancel-button" type="button" onClick={() => open({ kind: 'history', frequency, entry })}>Histórico de estornos</button>}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
      </section>

      {action && <MovementDialog {...{ token, onSessionExpired, action, type, references, initialDate, onSaved }} onClose={() => setAction(null)}
        retryReferences={() => { setReferences({}); setReferenceRevision(value => value + 1) }} />}
    </div>
  )
}

function AmountField({ label, name, value, onChange }: { label: string; name: string; value?: number; onChange?: (amount: number) => void }) {
  return <label className="form-field">{label}<MoneyInput name={name} required amount={value} onAmountChange={onChange} /></label>
}

function ChoiceField({ label, name, options, value, required = false }: {
  label: string; name: string; options: Choice[]; value?: string | null; required?: boolean
}) {
  const id = useId()
  const [selected, setSelected] = useState(value ?? '')
  const hasCurrent = selected && !options.some(option => option.id === selected)
  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} name={name} required={required} value={selected} onChange={event => setSelected(event.target.value)}>
        <option value="">{required ? 'Selecione' : 'Sem vínculo'}</option>
        {hasCurrent && <option value={selected}>Vínculo atual (indisponível na lista)</option>}
        {options.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
      </select>
    </div>
  )
}

function YesNoField({ label, name, checked, onChange }: {
  label: string; name: string; checked: boolean; onChange: (value: boolean) => void
}) {
  return (
    <fieldset className="movement-flag">
      <legend>{label}</legend>
      <label><input type="radio" name={name} checked={!checked} onChange={() => onChange(false)} /> Não</label>
      <label><input type="radio" name={name} checked={checked} onChange={() => onChange(true)} /> Sim</label>
    </fieldset>
  )
}

function InstallmentPreview({ amount, count, mode }: { amount: number; count: number; mode: InstallmentAmountMode }) {
  const cents = Math.round(amount * 100)
  if (!Number.isInteger(count) || count < 2 || !Number.isFinite(cents) || cents < 1) return null
  if (mode === 'per-installment') {
    const totalCents = cents * count
    if (!Number.isSafeInteger(totalCents)) return null
    return (
      <p className="movement-form-hint">
        Total da compra: <strong>{currency.format(totalCents / 100)}</strong> · {count} parcelas de {currency.format(cents / 100)}
      </p>
    )
  }
  if (cents < count) return null
  const installment = Math.floor(cents / count)
  const remainder = cents % count
  return (
    <p className="movement-form-hint">
      Parcelas: {remainder
        ? <>{count - 1} × {currency.format(installment / 100)} e última de {currency.format((installment + remainder) / 100)}</>
        : <>{count} × {currency.format(installment / 100)}</>}
    </p>
  )
}

function MovementDialog({ action, type, references, initialDate, token, onSessionExpired, onClose, onSaved, retryReferences }: SessionProps & {
  action: Action; type: EntryType; references: LoadState<References>; initialDate: string
  onClose: () => void; onSaved: (feedback: string, savedDate?: string, warning?: boolean) => void; retryReferences: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [isInstallment, setInstallment] = useState(false)
  const [installmentAmountMode, setInstallmentAmountMode] = useState<InstallmentAmountMode>('total')
  const [settleNow, setSettleNow] = useState(false)
  const [links, setLinks] = useState<LoadState<Choice[]>>({})
  const [history, setHistory] = useState<LoadState<Reversal[]>>({})
  const [lookupRevision, setLookupRevision] = useState(0)
  const expense = type === 1
  const kind = expense ? 'despesa' : 'receita'
  const monthly = action.frequency === 'mensais'
  const entry = action.entry
  const [plannedDate, setPlannedDate] = useState(entry?.date ?? initialDate)
  const settlementLabel = expense ? 'Data de pagamento' : 'Data de recebimento'
  const source = action.kind === 'save' ? entry ?? action.template : entry
  const [previewAmount, setPreviewAmount] = useState(source?.value ?? NaN)
  const [installmentCount, setInstallmentCount] = useState('2')
  const needsReferences = action.kind === 'save' || action.kind === 'settle'
  const needsForm = monthly || expense
  const needsLinks = expense && monthly && needsReferences
  const historyId = action.kind === 'history' ? action.entry.id : undefined
  const natureOptions = references.data?.natures.filter(item => item.type === type && item.status === 1) ?? []
  const formOptions = references.data?.forms.filter(item => item.type === type && item.status === 1) ?? []
  const refsReady = !!references.data
  const missingNature = action.kind === 'save' && !entry?.natureId && natureOptions.length === 0
  const missingForm = needsReferences && needsForm && formOptions.length === 0 && (action.kind === 'settle' || !entry?.formId)
  const initialNature = entry?.natureId ?? natureOptions.find(nature => nature.id === source?.natureId)?.id
  const initialForm = action.kind === 'save' && entry ? entry.formId : formOptions.find(form => form.id === source?.formId)?.id
  const amountLabel = isInstallment
    ? expense
      ? installmentAmountMode === 'per-installment' ? 'Valor de cada parcela (R$)' : 'Valor total da compra (R$)'
      : 'Valor total da receita (R$)'
    : 'Valor (R$)'
  let submitLabel = action.kind === 'save' ? 'Salvar' : 'Confirmar'
  if (settleNow) {
    submitLabel = isInstallment ? 'Salvar e liquidar 1ª parcela' : expense ? 'Salvar como paga' : 'Salvar como recebida'
  }
  const titles = {
    save: `${entry ? 'Editar' : 'Nova'} ${kind} ${monthly ? 'mensal' : 'fixa'}`,
    remove: `Excluir ${kind}?`,
    settle: expense ? 'Registrar pagamento' : 'Registrar recebimento',
    reverse: expense ? 'Estornar pagamento?' : 'Estornar recebimento?',
    history: 'Histórico de estornos',
  }

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    if (needsLinks) {
      movementsApi.links(token, controller.signal).then(data => {
        if (!controller.signal.aborted) setLinks({ data })
      }).catch((cause: unknown) => {
        if (!controller.signal.aborted) setLinks({ error: handleError(cause, onSessionExpired, 'Não foi possível carregar contas e cartões.') })
      })
    }
    if (historyId) {
      movementsApi.history(type, token, historyId, controller.signal).then(data => {
        if (!controller.signal.aborted) setHistory({ data })
      }).catch((cause: unknown) => {
        if (!controller.signal.aborted) setHistory({ error: handleError(cause, onSessionExpired, 'Não foi possível carregar o histórico.') })
      })
    }
    return () => controller.abort()
  }, [needsLinks, token, onSessionExpired, historyId, type, lookupRevision])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || action.kind === 'history') return
    const data = new FormData(event.currentTarget)
    const formId = String(data.get('form') ?? '')
    const linkId = data.has('link') ? String(data.get('link')) || null : entry?.linkId ?? null
    const submittedAmount = amountFrom(data.get('amount'))
    setError('')
    setPending(true)
    try {
      function readSettlementDate() {
        const date = parseDate(String(data.get('settlementDate') ?? ''))
        if (!date) throw new Error(`${settlementLabel} inválida. Use o formato dd/mm/aaaa.`)
        return date
      }
      if (action.kind === 'save') {
        const settlementDate = settleNow ? readSettlementDate() : undefined
        const description = String(data.get('description') ?? '').trim()
        const date = monthly ? parseDate(String(data.get('date') ?? '')) : undefined
        if (monthly && !date) throw new Error('Informe uma data válida no formato dd/mm/aaaa.')
        const day = monthly ? undefined : Number(data.get('day'))
        const installments = isInstallment ? Number(data.get('installments')) : 1
        const amountMode = expense && isInstallment ? installmentAmountMode : 'total'
        if (!description) throw new Error('Informe a descrição.')
        if (!(submittedAmount > 0)) throw new Error('Informe um valor maior que zero com até duas casas decimais.')
        if (isInstallment && (!Number.isInteger(installments) || installments < 2)) throw new Error('Informe pelo menos duas parcelas.')
        const submittedCents = Math.round(submittedAmount * 100)
        const amountCents = amountMode === 'per-installment' ? submittedCents * installments : submittedCents
        if (!Number.isSafeInteger(amountCents)) throw new Error('O valor total da compra está acima do limite permitido.')
        if (isInstallment && amountMode === 'total' && installments > amountCents) {
          throw new Error('Cada parcela precisa ter pelo menos um centavo.')
        }
        const amount = amountCents / 100
        if (settleNow && !formOptions.some(form => form.id === formId)) throw new Error('Selecione uma forma de lançamento ativa para liquidar.')
        const values = {
          description, value: amount, date, day, formId: formId || undefined,
          natureId: String(data.get('nature') ?? entry?.natureId ?? ''), note: String(data.get('note') ?? '').trim(),
          linkId, fixedId: action.template?.id,
        }
        let savedId = entry?.id
        let savedAmount = amount
        if (date && !entry) {
          try {
            const result = await movementsApi.createMonthly(type, token, { ...values, date, installments })
            if (result.created !== installments) {
              if (result.failure instanceof ApiError && result.failure.status === 401) {
                onSessionExpired()
                return
              }
              onSaved(`Cadastro incompleto. A API confirmou ${result.created} de ${installments} parcelas. Confira os lançamentos antes de cadastrar as restantes.`, date, true)
              return
            }
            savedId = result.firstId
            savedAmount = result.firstValue
          } catch (cause) {
            if (!(cause instanceof ApiError) || cause.status >= 500) {
              onSaved('Não foi possível confirmar o cadastro. Confira os lançamentos antes de tentar novamente.', date, true)
              return
            }
            throw cause
          }
        } else {
          await movementsApi.save(type, action.frequency, token, values, entry)
        }
        if (settlementDate) {
          try {
            if (!savedId) throw new Error('Lançamento sem identificador.')
            await movementsApi.settle(type, token, savedId, { date: settlementDate, formId, linkId, amount: savedAmount, discount: 0, interest: 0 })
          } catch (cause) {
            if (cause instanceof ApiError && cause.status === 401) {
              onSessionExpired()
              return
            }
            onSaved('Cadastro salvo. Não foi possível confirmar a liquidação. Confira a situação na lista de lançamentos.', date, true)
            return
          }
          onSaved(installments > 1 ? 'Parcelas cadastradas. A primeira foi liquidada.' : expense ? 'Despesa salva como paga.' : 'Receita salva como recebida.', date)
          return
        }
        onSaved(entry ? 'Alterações salvas.' : 'Lançamento cadastrado.', date)
      } else if (action.kind === 'settle') {
        const amount = submittedAmount
        const discount = expense ? amountFrom(data.get('discount')) : 0
        const interest = expense ? amountFrom(data.get('interest')) : 0
        if (expense && (!Number.isFinite(discount) || !Number.isFinite(interest))) {
          throw new Error('Informe valores válidos para desconto e multa ou juros.')
        }
        if (expense ? Math.round(discount * 100) > Math.round(action.entry.value * 100) + Math.round(interest * 100) : !(amount > 0)) {
          throw new Error(expense ? 'O desconto supera o valor do pagamento.' : 'Informe um valor recebido maior que zero.')
        }
        await movementsApi.settle(type, token, action.entry.id, { date: readSettlementDate(), formId, linkId, amount, discount, interest })
        onSaved(expense ? 'Pagamento registrado.' : 'Recebimento registrado.')
      } else if (action.kind === 'reverse') {
        await movementsApi.reverse(type, token, action.entry.id)
        onSaved('Estorno registrado. O lançamento voltou a ficar pendente.')
      } else {
        await movementsApi.remove(type, action.frequency, token, action.entry.id)
        onSaved(monthly ? 'Lançamento excluído.' : 'Cadastro fixo removido da lista.')
      }
    } catch (cause) {
      const fallback = cause instanceof Error && !(cause instanceof TypeError) ? cause.message : 'Não foi possível concluir a operação.'
      setError(handleError(cause, onSessionExpired, fallback))
      setPending(false)
    }
  }

  return (
    <dialog className={`modal domain-dialog movement-dialog ${action.kind === 'save' ? 'movement-editor' : ''}`} ref={dialog} aria-labelledby="movement-dialog-title"
      onCancel={event => { event.preventDefault(); if (!pending) onClose() }}>
      <div className="modal-heading">
        <h2 id="movement-dialog-title">{titles[action.kind]}</h2>
        <button className="icon-button" type="button" aria-label="Fechar" onClick={onClose} disabled={pending}><X size={20} /></button>
      </div>
      {action.kind === 'history' ? (
        <>
          <p className="modal-description">{action.entry.description}</p>
          {history.error ? <p role="alert">{history.error} <button className="cancel-button" type="button" onClick={() => { setHistory({}); setLookupRevision(value => value + 1) }}>Tentar novamente</button></p>
            : !history.data ? <p role="status">Carregando histórico…</p>
              : history.data.length === 0 ? <p>Nenhum estorno registrado.</p> : (
                <ul className="movement-history">
                  {[...history.data].reverse().map((record, index) => (
                    <li key={`${record.dataHoraEstorno}-${index}`}>
                      <strong>{currency.format(record.valorTotalLiquidacao)}</strong>
                      <p>Estorno em <time dateTime={record.dataHoraEstorno}>{record.dataHoraEstorno}</time></p>
                      {record.dataLiquidacao && <p>{expense ? 'Pagamento' : 'Recebimento'} em <time dateTime={record.dataLiquidacao}>{formatDate(record.dataLiquidacao)}</time></p>}
                      {record.dataHoraLiquidacao && <p>Registro da liquidação em <time dateTime={record.dataHoraLiquidacao}>{record.dataHoraLiquidacao}</time></p>}
                      {expense && <p>Desconto {currency.format(record.valorDescontoLiquidacao ?? 0)} · Multa/juros {currency.format(record.valorMultaJurosLiquidacao ?? 0)}</p>}
                    </li>
                  ))}
                </ul>
              )}
        </>
      ) : (
        <form onSubmit={submit} aria-busy={pending}>
          <div className="movement-dialog-body">
            {action.kind === 'remove' && <p className="modal-description">Confirma a exclusão de <strong>{entry?.description}</strong>?
              {!monthly && ' Os lançamentos mensais vinculados serão preservados.'}</p>}
            {action.kind === 'reverse' && <p className="modal-description"><strong>{entry?.description}</strong> voltará a ficar pendente. A liquidação ficará no histórico de estornos.</p>}
            {needsReferences && !refsReady && (references.error ? (
              <div className="modal-description"><p role="alert">{references.error}</p><button className="cancel-button" type="button" onClick={retryReferences}>Tentar novamente</button></div>
            ) : <p className="modal-description" role="status">Carregando cadastros…</p>)}
            {needsReferences && refsReady && (
              <fieldset className="domain-fields movement-fields" disabled={pending}>
                {(missingNature || missingForm) && <p className="auth-error domain-form-error" role="alert">
                  Cadastre {missingNature && missingForm ? 'uma natureza e uma forma de lançamento' : missingNature ? 'uma natureza' : 'uma forma de lançamento'} para {kind} no menu Cadastros.
                </p>}
                {action.kind === 'save' && (
                  <>
                    <label className="form-field">Descrição<input name="description" required defaultValue={source?.description} /></label>
                    <div className="movement-form-grid">
                      <AmountField label={amountLabel} name="amount" value={source?.value}
                          onChange={setPreviewAmount} />
                      {monthly ? <DateField label={expense ? 'Vencimento' : 'Recebimento previsto'} date={entry?.date ?? initialDate}
                          onChange={text => setPlannedDate(parseDate(text) ?? '')} />
                        : <label className="form-field">{expense ? 'Dia de vencimento' : 'Dia de recebimento'}
                          <input type="number" name="day" min="1" max="31" defaultValue={entry?.day} required /></label>}
                    </div>
                    <div className="movement-form-grid">
                      {expense || !monthly || !entry
                        ? <ChoiceField label="Natureza da conta" name="nature" value={initialNature} options={natureOptions} required />
                        : <p className="movement-form-hint">Natureza da conta: {natureOptions.find(nature => nature.id === entry.natureId)?.name ?? 'Natureza vinculada'}</p>}
                      {needsForm && <ChoiceField label="Forma de lançamento" name="form" value={initialForm} options={formOptions} required />}
                    </div>
                  </>
                )}
                {action.kind === 'settle' && (
                  <p className="modal-description">
                    <strong>{action.entry.description}</strong> · {currency.format(action.entry.value)}
                    {action.entry.date && <><br />{expense ? 'Vencimento' : 'Recebimento previsto'} em {formatDate(action.entry.date)}</>}
                  </p>
                )}
                {action.kind === 'settle' && <ChoiceField label="Forma de lançamento" name="form" value={initialForm} options={formOptions} required />}
                {action.kind === 'save' && monthly && (
                  <div className="movement-payment">
                    <YesNoField label={expense ? 'Já foi paga?' : 'Já foi recebida?'} name="settleNow" checked={settleNow} onChange={setSettleNow} />
                    {!entry && <YesNoField label="Parcelado?" name="isInstallment" checked={isInstallment} onChange={setInstallment} />}
                    {isInstallment && (
                      <div className="movement-installments">
                        {expense && <fieldset className="movement-installment-mode">
                          <legend>Como informar o valor?</legend>
                          <div className="movement-installment-options">
                            <label><input type="radio" name="installmentAmountMode" value="total" checked={installmentAmountMode === 'total'}
                              onChange={() => setInstallmentAmountMode('total')} /> Total da compra</label>
                            <label><input type="radio" name="installmentAmountMode" value="per-installment" checked={installmentAmountMode === 'per-installment'}
                              onChange={() => setInstallmentAmountMode('per-installment')} /> Valor da parcela</label>
                          </div>
                        </fieldset>}
                        <label className="form-field">Quantidade de parcelas<input type="number" name="installments" min="2" max="2147483647"
                          value={installmentCount} onChange={event => setInstallmentCount(event.target.value)} required /></label>
                        <InstallmentPreview amount={previewAmount} count={Number(installmentCount)} mode={expense ? installmentAmountMode : 'total'} />
                        {settleNow && <p className="movement-form-hint">A data de liquidação vale só para a primeira parcela. As demais ficam pendentes.</p>}
                      </div>
                    )}
                  </div>
                )}
                {(action.kind === 'settle' || settleNow) && (
                  <DateField label={settlementLabel} name="settlementDate" date={plannedDate} />
                )}
                {needsLinks && (
                  <details className="movement-optional" open={action.kind === 'settle' || !!(entry?.linkId || entry?.note) || undefined}>
                    <summary>Detalhes opcionais</summary>
                    <ChoiceField label="Conta ou cartão" name="link" value={entry?.linkId} options={links.data ?? []} />
                    {links.error && <p className="modal-description" role="alert">{links.error} <button className="cancel-button" type="button" onClick={() => { setLinks({}); setLookupRevision(value => value + 1) }}>Recarregar vínculos</button></p>}
                    {action.kind === 'save' && <label className="form-field">Observação<textarea name="note" rows={2} defaultValue={entry?.note} /></label>}
                  </details>
                )}
                {action.kind === 'settle' && (expense ? (
                  <div className="movement-form-grid">
                    <AmountField label="Desconto (R$)" name="discount" value={0} />
                    <AmountField label="Multa ou juros (R$)" name="interest" value={0} />
                  </div>
                ) : <AmountField label="Valor recebido (R$)" name="amount" value={action.entry.value} />)}
              </fieldset>
            )}
          </div>
          {error && <p className="auth-error domain-form-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <button className="cancel-button" type="button" onClick={onClose} disabled={pending}>Cancelar</button>
            <button className={`primary-button ${action.kind === 'remove' ? 'domain-danger' : ''}`} type="submit"
              disabled={pending || needsReferences && (!refsReady || missingNature || missingForm)}>
              {pending ? 'Aguarde…' : submitLabel}
            </button>
          </div>
        </form>
      )}
    </dialog>
  )
}
