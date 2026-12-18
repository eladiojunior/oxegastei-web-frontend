import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Plus, Search, X } from 'lucide-react'
import { amountFrom, currency } from './money'
import MoneyInput from './MoneyInput'
import { ApiError } from './services/api'
import { bankingApi, cardStatuses, type Account, type Card, type CardStatus } from './services/banking'
import './banking.css'

type Resource = 'accounts' | 'cards'
type BankingItem = Account | Card
type LoadState<T> = { data?: T; error?: string }
type Action = { kind: 'save'; item?: BankingItem } | { kind: 'remove' | 'status'; item: BankingItem }
type BankingProps = { resource: Resource; token: string; onSessionExpired: () => void }

const copy = {
  accounts: { title: 'Contas correntes', newLabel: 'Nova conta', editLabel: 'Editar conta', empty: 'Nenhuma conta corrente cadastrada.' },
  cards: { title: 'Cartões', newLabel: 'Novo cartão', editLabel: 'Editar cartão', empty: 'Nenhum cartão cadastrado.' },
}

function isCard(item?: BankingItem): item is Card {
  return !!item && 'idCartaoCredito' in item
}

function itemLabel(item: BankingItem) {
  return isCard(item) ? item.nomeCartaoCredito : item.nomeBanco
}

function accountLabel(account: Account) {
  return `${account.nomeBanco} · Agência ${account.numeroAgencia} · Conta ${account.numeroContaCorrente}`
}

function lastDigits(number?: string | null) {
  const digits = number?.replace(/\D/g, '') ?? ''
  return digits.length >= 4 ? digits.slice(-4) : ''
}

function normalize(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

function errorMessage(cause: unknown, onSessionExpired: () => void, fallback: string) {
  if (cause instanceof ApiError && cause.status === 401) {
    onSessionExpired()
    return ''
  }
  return cause instanceof ApiError ? cause.message : fallback
}

export default function BankingPage({ resource, token, onSessionExpired }: BankingProps) {
  const [list, setList] = useState<LoadState<BankingItem[]>>({})
  const [accounts, setAccounts] = useState<LoadState<Account[]>>({})
  const [listRevision, setListRevision] = useState(0)
  const [accountRevision, setAccountRevision] = useState(0)
  const [query, setQuery] = useState('')
  const [action, setAction] = useState<Action | null>(null)
  const [feedback, setFeedback] = useState('')
  const text = copy[resource]

  useEffect(() => {
    const controller = new AbortController()
    const load = resource === 'accounts' ? bankingApi.listAccounts : bankingApi.listCards
    load(token, controller.signal).then(data => {
      if (!controller.signal.aborted) setList({ data: [...data].sort((a, b) => itemLabel(a).localeCompare(itemLabel(b), 'pt-BR')) })
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setList({ error: errorMessage(cause, onSessionExpired, 'Não foi possível carregar os cadastros.') })
    })
    return () => controller.abort()
  }, [resource, token, listRevision, onSessionExpired])

  useEffect(() => {
    if (resource !== 'cards') return
    const controller = new AbortController()
    bankingApi.listAccounts(token, controller.signal).then(data => {
      if (!controller.signal.aborted) setAccounts({ data: [...data].sort((a, b) => accountLabel(a).localeCompare(accountLabel(b), 'pt-BR')) })
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setAccounts({ error: errorMessage(cause, onSessionExpired, 'Não foi possível carregar as contas correntes.') })
    })
    return () => controller.abort()
  }, [resource, token, accountRevision, onSessionExpired])

  function reload() {
    setList({})
    setListRevision(value => value + 1)
  }

  function open(next: Action) {
    setFeedback('')
    setAction(next)
  }

  function onSaved(message: string) {
    setAction(null)
    setFeedback(message)
    reload()
  }

  const term = normalize(query)
  const filtered = list.data?.filter(item => {
    const searchable = isCard(item) ? `${item.nomeCartaoCredito} ${item.nomeProprietarioCartaoCredito} ${lastDigits(item.numeroCartaoCredito)}`
      : `${accountLabel(item)} ${item.nomeTitularConta}`
    return normalize(searchable).includes(term)
  })

  return (
    <div className="page-wrap domain-page banking-page">
      <header className="domain-header">
        <h1>{text.title}</h1>
        <button className="primary-button" type="button" onClick={() => open({ kind: 'save' })}>
          <Plus size={18} aria-hidden="true" /> {text.newLabel}
        </button>
      </header>
      <div className="domain-feedback" role="status">{feedback}</div>
      <section className="panel" aria-label={text.title}>
        <div className="domain-toolbar">
          <label className="domain-search">
            <Search size={18} aria-hidden="true" />
            <input type="search" aria-label="Buscar cadastro" placeholder="Buscar cadastro" value={query} onChange={event => setQuery(event.target.value)} />
          </label>
        </div>
        {list.error ? (
          <div className="domain-list-state">
            <p role="alert">{list.error}</p>
            <button className="cancel-button" type="button" onClick={reload}>Tentar novamente</button>
          </div>
        ) : !filtered ? <p className="domain-list-state" role="status">Carregando cadastros…</p>
          : filtered.length === 0 ? <p className="domain-list-state" role="status">{term ? 'Nenhum cadastro corresponde à busca.' : text.empty}</p>
            : (
              <ul className="domain-list">
                {filtered.map(item => (
                  <li className="domain-row" key={isCard(item) ? item.idCartaoCredito : item.idContaCorrente}>
                    <BankingDetails item={item} accounts={accounts.data} />
                    <div className="domain-row-actions banking-actions" role="group" aria-label={`Ações de ${itemLabel(item)}`}>
                      <button className="cancel-button" type="button" onClick={() => open({ kind: 'save', item })}>Editar</button>
                      <button className="cancel-button" type="button" onClick={() => open({ kind: 'status', item })}>
                        {isCard(item) ? 'Alterar situação' : item.isContaCorrenteAtiva ? 'Desativar' : 'Ativar'}
                      </button>
                      <button className="cancel-button domain-remove" type="button" onClick={() => open({ kind: 'remove', item })}>Excluir</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
      </section>
      {action && <BankingDialog {...{ action, resource, accounts, token, onSessionExpired, onSaved }}
        onClose={() => setAction(null)} reloadAccounts={() => { setAccounts({}); setAccountRevision(value => value + 1) }} />}
    </div>
  )
}

function BankingDetails({ item, accounts }: { item: BankingItem; accounts?: Account[] }) {
  if (isCard(item)) {
    const final = lastDigits(item.numeroCartaoCredito)
    const linked = accounts?.find(account => account.idContaCorrente === item.idContaCorrente)
    const types = [item.hasCartaoCredito && 'Crédito', item.hasCartaoDebito && 'Débito', item.hasCartaoPrePago && 'Pré-pago'].filter(Boolean)
    return (
      <div className="domain-item">
        <strong>{item.nomeCartaoCredito}</strong>
        <p>{item.nomeProprietarioCartaoCredito}{final && ` · Final ${final}`}</p>
        <p>{linked ? accountLabel(linked) : item.idContaCorrente ? 'Conta vinculada' : 'Sem conta vinculada'}</p>
        <p>Limite {currency.format(item.valorLimiteCartaoCredito ?? 0)}{item.diaVencimentoCartaoCredito ? ` · Vence dia ${item.diaVencimentoCartaoCredito}` : ''}</p>
        <div className="domain-tags">
          <span className={`domain-tag ${item.situacaoCartaoCredito === 1 ? 'domain-tag-income' : ''}`}>{cardStatuses[item.situacaoCartaoCredito] ?? 'Situação indisponível'}</span>
          {types.map(type => <span className="domain-tag" key={String(type)}>{type}</span>)}
        </div>
      </div>
    )
  }

  return (
    <div className="domain-item">
      <strong>{item.nomeBanco}</strong>
      <p>Agência {item.numeroAgencia} · Conta {item.numeroContaCorrente}</p>
      <p>{item.nomeTitularConta} · Limite {currency.format(item.valorLimiteConta ?? 0)}</p>
      <div className="domain-tags">
        <span className={`domain-tag ${item.isContaCorrenteAtiva ? 'domain-tag-income' : ''}`}>{item.isContaCorrenteAtiva ? 'Ativa' : 'Inativa'}</span>
      </div>
    </div>
  )
}

function field(data: FormData, name: string) {
  return String(data.get(name) ?? '').trim()
}

function LimitField({ value }: { value?: number }) {
  const existingLimit = value != null && value > 0
  return (
    <div className="form-field">
      <label htmlFor="banking-limit">Limite (R$)</label>
      <MoneyInput id="banking-limit" name="limit" required={existingLimit} amount={value}
        aria-describedby={existingLimit ? 'banking-limit-note' : undefined} />
      {existingLimit && <small id="banking-limit-note">O limite cadastrado pode ser alterado para outro valor maior que zero.</small>}
    </div>
  )
}

function AccountFields({ account }: { account?: Account }) {
  return (
    <>
      <label className="form-field">Banco<input name="name" required defaultValue={account?.nomeBanco} /></label>
      <label className="form-field">Código do banco
        <input name="bankCode" type="number" min={account?.numeroBanco ? 1 : 0} max="2147483647" required={!!account?.numeroBanco} defaultValue={account?.numeroBanco || ''} />
      </label>
      <div className="banking-form-grid">
        <label className="form-field">Agência<input name="branch" required defaultValue={account?.numeroAgencia} /></label>
        <label className="form-field">Número da conta<input name="accountNumber" required defaultValue={account?.numeroContaCorrente} /></label>
      </div>
      <label className="form-field">Titular<input name="holder" required defaultValue={account?.nomeTitularConta} /></label>
      <LimitField value={account?.valorLimiteConta} />
    </>
  )
}

function CardFields({ card, accounts, reloadAccounts }: { card?: Card; accounts: LoadState<Account[]>; reloadAccounts: () => void }) {
  const linked = accounts.data?.find(account => account.idContaCorrente === card?.idContaCorrente)
  const final = lastDigits(card?.numeroCartaoCredito)
  return (
    <>
      <label className="form-field">Nome do cartão<input name="name" required defaultValue={card?.nomeCartaoCredito} /></label>
      <label className="form-field">Titular<input name="holder" required defaultValue={card?.nomeProprietarioCartaoCredito} /></label>
      <div className="form-field">
        <label htmlFor="banking-card-number">Número do cartão (opcional)</label>
        <input id="banking-card-number" name="cardNumber" inputMode="numeric" autoComplete="off" aria-describedby={final ? 'banking-card-number-note' : undefined} />
        {final && <small id="banking-card-number-note">Final atual {final}. Deixe em branco para manter o número cadastrado.</small>}
      </div>
      <div className="banking-form-grid">
        <label className="form-field">Validade (MM/AAAA)
          <input name="expiry" inputMode="numeric" placeholder="MM/AAAA" required defaultValue={card?.dataValidadeCartaoCredito}
            onChange={event => {
              const digits = event.target.value.replace(/\D/g, '').slice(0, 6)
              event.target.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits
            }} />
        </label>
        <label className="form-field">Dia de vencimento
          <input name="dueDay" type="number" min="1" max="31" required={!!card?.diaVencimentoCartaoCredito} defaultValue={card?.diaVencimentoCartaoCredito || ''} />
        </label>
      </div>
      <LimitField value={card?.valorLimiteCartaoCredito} />
      <fieldset className="banking-card-types">
        <legend>Funções do cartão</legend>
        <label><input name="credit" type="checkbox" defaultChecked={card?.hasCartaoCredito} /> Crédito</label>
        <label><input name="debit" type="checkbox" defaultChecked={card?.hasCartaoDebito} /> Débito</label>
        <label><input name="prepaid" type="checkbox" defaultChecked={card?.hasCartaoPrePago} /> Pré-pago</label>
      </fieldset>
      {card ? (
        <p className="modal-description">{linked ? `Conta vinculada · ${accountLabel(linked)}` : card.idContaCorrente ? 'Conta vinculada' : 'Sem conta vinculada'}</p>
      ) : (
        <>
          <div className="form-field">
            <label htmlFor="banking-linked-account">Conta corrente (opcional)</label>
            <select id="banking-linked-account" name="accountId">
              <option value="">Sem conta vinculada</option>
              {accounts.data?.map(account => <option key={account.idContaCorrente} value={account.idContaCorrente}>
                {accountLabel(account)}{account.isContaCorrenteAtiva ? '' : ' (inativa)'}
              </option>)}
            </select>
          </div>
          {accounts.error
            ? <div className="modal-description"><p role="alert">{accounts.error}</p><button className="cancel-button" type="button" onClick={reloadAccounts}>Recarregar contas</button></div>
            : !accounts.data && <p className="modal-description" role="status">Carregando contas para vínculo…</p>}
        </>
      )}
    </>
  )
}

function BankingDialog({ action, resource, accounts, token, onSessionExpired, onSaved, onClose, reloadAccounts }: BankingProps & {
  action: Action; accounts: LoadState<Account[]>; onSaved: (message: string) => void; onClose: () => void; reloadAccounts: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const { item } = action
  const card = isCard(item) ? item : undefined
  const account = item && !isCard(item) ? item : undefined
  const activate = account && !account.isContaCorrenteAtiva
  const title = action.kind === 'save' ? item ? copy[resource].editLabel : copy[resource].newLabel
    : action.kind === 'remove' ? `Excluir ${card ? 'cartão' : 'conta'}?`
      : card ? 'Alterar situação do cartão' : activate ? 'Ativar conta?' : 'Desativar conta?'

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const data = new FormData(event.currentTarget)
    setPending(true)
    setError('')
    try {
      if (action.kind === 'remove') {
        if (isCard(action.item)) await bankingApi.removeCard(token, action.item.idCartaoCredito)
        else await bankingApi.removeAccount(token, action.item.idContaCorrente)
        onSaved(isCard(action.item) ? 'Cartão excluído.' : 'Conta excluída.')
      } else if (action.kind === 'status') {
        if (isCard(action.item)) {
          const status = Number(field(data, 'status')) as CardStatus
          await bankingApi.setCardStatus(token, action.item.idCartaoCredito, status)
          onSaved('Situação do cartão atualizada.')
        } else {
          const active = !action.item.isContaCorrenteAtiva
          await bankingApi.setAccountActive(token, action.item.idContaCorrente, active)
          onSaved(active ? 'Conta ativada.' : 'Conta desativada.')
        }
      } else {
        const name = field(data, 'name')
        const holder = field(data, 'holder')
        const limit = field(data, 'limit') ? amountFrom(data.get('limit')) : 0
        if (!name || !holder) throw new Error('Preencha o nome e o titular.')
        if (!Number.isFinite(limit)) throw new Error('Informe um limite válido com até duas casas decimais.')
        const previousLimit = account?.valorLimiteConta ?? card?.valorLimiteCartaoCredito ?? 0
        if (previousLimit > 0 && limit === 0) throw new Error('Para alterar o limite cadastrado, informe um valor maior que zero.')

        if (resource === 'accounts') {
          const branch = field(data, 'branch')
          const number = field(data, 'accountNumber')
          if (!branch || !number) throw new Error('Preencha a agência e o número da conta.')
          await bankingApi.saveAccount(token, {
            numeroBanco: Number(field(data, 'bankCode')), nomeBanco: name, numeroAgencia: branch,
            numeroContaCorrente: number, nomeTitularConta: holder, valorLimiteConta: limit,
          }, account?.idContaCorrente)
        } else {
          const expiry = field(data, 'expiry')
          const cardNumber = field(data, 'cardNumber')
          if (!/^(0[1-9]|1[0-2])\/[0-9]{4}$/.test(expiry)) throw new Error('Informe a validade no formato MM/AAAA.')
          if (cardNumber && !/^[0-9][0-9 -]*$/.test(cardNumber)) throw new Error('Informe um número de cartão válido.')
          await bankingApi.saveCard(token, {
            idContaCorrente: card ? undefined : field(data, 'accountId') || null,
            numeroCartaoCredito: cardNumber.replace(/\D/g, '') || undefined,
            nomeCartaoCredito: name, nomeProprietarioCartaoCredito: holder, dataValidadeCartaoCredito: expiry,
            valorLimiteCartaoCredito: limit, diaVencimentoCartaoCredito: Number(field(data, 'dueDay')),
            hasCartaoCredito: data.has('credit'), hasCartaoDebito: data.has('debit'), hasCartaoPrePago: data.has('prepaid'),
          }, card?.idCartaoCredito)
        }
        onSaved(item ? 'Alterações salvas.' : resource === 'cards' ? 'Cartão cadastrado.' : 'Conta cadastrada.')
      }
    } catch (cause) {
      const fallback = cause instanceof Error && !(cause instanceof TypeError) ? cause.message : 'Não foi possível concluir a operação.'
      setError(errorMessage(cause, onSessionExpired, fallback))
      setPending(false)
    }
  }

  return (
    <dialog className="modal domain-dialog" ref={dialog} aria-labelledby="banking-dialog-title"
      onCancel={event => { event.preventDefault(); if (!pending) onClose() }}>
      <div className="modal-heading">
        <h2 id="banking-dialog-title">{title}</h2>
        <button className="icon-button" type="button" aria-label="Fechar" onClick={onClose} disabled={pending}><X size={20} /></button>
      </div>
      <form onSubmit={submit} aria-busy={pending}>
        {action.kind === 'save' ? (
          <fieldset className="domain-fields" disabled={pending}>
            {resource === 'accounts' ? <AccountFields account={account} /> : <CardFields {...{ card, accounts, reloadAccounts }} />}
          </fieldset>
        ) : (
          <>
            <p className="modal-description"><strong>{item && itemLabel(item)}</strong>
              {account && action.kind === 'remove' && ' só pode ser excluída depois que os cartões vinculados forem removidos.'}
            </p>
            {card && action.kind === 'status' && (
              <div className="domain-fields form-field">
                <label htmlFor="banking-card-status">Situação no app</label>
                <select id="banking-card-status" name="status" disabled={pending} defaultValue={card.situacaoCartaoCredito}>
                  {Object.entries(cardStatuses).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
                </select>
              </div>
            )}
          </>
        )}
        {error && <p className="auth-error domain-form-error" role="alert">{error}</p>}
        <div className="modal-actions">
          <button className="cancel-button" type="button" onClick={onClose} disabled={pending}>Cancelar</button>
          <button className={`primary-button ${action.kind === 'remove' ? 'domain-danger' : ''}`} type="submit" disabled={pending}>
            {pending ? 'Aguarde…' : action.kind === 'save' ? 'Salvar' : 'Confirmar'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
