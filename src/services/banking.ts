import { request } from './api'

export type AccountValues = {
  numeroBanco?: number
  nomeBanco: string
  numeroAgencia: string
  numeroContaCorrente: string
  nomeTitularConta: string
  valorLimiteConta: number
}

export type Account = AccountValues & {
  idContaCorrente: string
  isContaCorrenteAtiva: boolean
}

export const cardStatuses = { 1: 'Ativo', 2: 'Bloqueado', 3: 'Cancelado' } as const
export type CardStatus = keyof typeof cardStatuses

export type CardValues = {
  idContaCorrente?: string | null
  numeroCartaoCredito?: string | null
  nomeCartaoCredito: string
  dataValidadeCartaoCredito: string
  valorLimiteCartaoCredito: number
  hasCartaoCredito: boolean
  hasCartaoPrePago: boolean
  hasCartaoDebito: boolean
  diaVencimentoCartaoCredito?: number
  nomeProprietarioCartaoCredito: string
}

export type Card = CardValues & {
  idCartaoCredito: string
  situacaoCartaoCredito: CardStatus
}

const accountsPath = '/contas-correntes'
const cardsPath = '/cartoes'

function itemPath(collection: string, id: string) {
  return `${collection}/${encodeURIComponent(id)}`
}

export const bankingApi = {
  listAccounts: (token: string, signal: AbortSignal) => request<Account[]>(accountsPath, { token, signal }),
  listCards: (token: string, signal: AbortSignal) => request<Card[]>(cardsPath, { token, signal }),

  saveAccount(token: string, body: AccountValues, id?: string) {
    return request<Account>(id ? itemPath(accountsPath, id) : accountsPath, { token, body, method: id ? 'PUT' : 'POST' })
  },
  saveCard(token: string, body: CardValues, id?: string) {
    return request<Card>(id ? itemPath(cardsPath, id) : cardsPath, { token, body, method: id ? 'PUT' : 'POST' })
  },
  setAccountActive(token: string, id: string, active: boolean) {
    return request<Account>(`${itemPath(accountsPath, id)}/${active ? 'ativar' : 'desativar'}`, { token, method: 'PATCH' })
  },
  setCardStatus(token: string, id: string, status: CardStatus) {
    return request<Card>(`${itemPath(cardsPath, id)}/situacao/${status}`, { token, method: 'PATCH' })
  },
  removeAccount: (token: string, id: string) => request<void>(itemPath(accountsPath, id), { token, method: 'DELETE' }),
  removeCard: (token: string, id: string) => request<void>(itemPath(cardsPath, id), { token, method: 'DELETE' }),
}
