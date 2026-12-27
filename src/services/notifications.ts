import { request } from './api'

export type AlertItem = {
  idNotificacao?: string | null
  categoria?: string | null
  titulo?: string | null
  mensagem?: string | null
  destino?: string | null
  situacao?: string | null
  tipoOrigem?: string | null
  idOrigem?: string | null
  tipoAlerta?: string | null
  dataVencimento?: string | null
  valor?: number | null
  dataHoraCriacao?: string | null
  zonaHoraria?: string | null
  lida?: boolean | null
}

export type AlertDetail = AlertItem & {
  lancamento?: {
    idLancamento?: string | null
    descricao?: string | null
    dataVencimento?: string | null
    valor?: number | null
    liquidado?: boolean | null
  } | null
}

export type AlertPage = {
  pagina: number
  limite: number
  temProximaPagina: boolean
  notificacoes: AlertItem[]
}

type Pending = { totalNaoLidas: number; totalPendentes: number; notificacoes: AlertItem[] }
type Schedule = { diasAntecedencia: number; horaAviso: number }
type Settings = { despesa: Schedule; receita: Schedule }
export type Preferences = Settings & { opcoesDiasAntecedencia: number[]; opcoesHoraAviso: number[] }

const base = '/notificacoes'
const prefs = base + '/preferencias'

export const notificationsApi = {
  pending: (token: string, signal: AbortSignal) => request<Pending>(base + '/pendentes', { token, signal }),
  shown: (token: string, idsNotificacoes: string[], signal: AbortSignal) =>
    request<void>(base + '/exibidas', { token, signal, method: 'POST', body: { idsNotificacoes } }),
  list: (token: string, page: number, signal: AbortSignal) =>
    request<AlertPage>(`${base}?pagina=${page}&limite=20`, { token, signal }),
  detail: (token: string, id: string, signal: AbortSignal) =>
    request<AlertDetail>(`${base}/${encodeURIComponent(id)}`, { token, signal }),
  read: (token: string, id: string | null, signal: AbortSignal) =>
    request<void>((id ? base + '/' + encodeURIComponent(id) : base) + '/leitura', { token, signal, method: 'PUT' }),
  preferences: (token: string, signal: AbortSignal) => request<Preferences>(prefs, { token, signal }),
  save: (token: string, body: Settings, signal: AbortSignal) =>
    request<Preferences>(prefs, { token, signal, body, method: 'PUT' }),
}
