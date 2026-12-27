import { request } from './api'

export type AccessEvent = {
  dataHoraAcesso: string | null
  ipOrigem: string | null
  canal: string | null
  metodoAutenticacao: string | null
}

export type EmailCommunication = {
  destinatario: string | null
  assunto: string | null
  dataHoraEnvio: string | null
  zonaHoraria: string | null
  identificador: string | null
  statusEnvio: string | null
}

export type EmailCommunicationPage = {
  pagina: number
  limite: number
  temProximaPagina: boolean
  comunicacoes: EmailCommunication[]
}

type AccessPage = { acessos: AccessEvent[] }
type SessionClaims = { sub?: string; dataUltimoAcesso?: string }

export function readSessionClaims(token: string): SessionClaims {
  const payload = token.split('.')[1]
  if (!payload) return {}

  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const bytes = Uint8Array.from(atob(base64), char => char.charCodeAt(0))
    const claims: unknown = JSON.parse(new TextDecoder().decode(bytes))
    if (claims === null || typeof claims !== 'object') return {}
    const { sub, dataUltimoAcesso } = claims as Partial<Record<keyof SessionClaims, unknown>>
    return {
      sub: typeof sub === 'string' ? sub : undefined,
      dataUltimoAcesso: typeof dataUltimoAcesso === 'string' ? dataUltimoAcesso : undefined,
    }
  } catch {
    return {}
  }
}

export const accessLimit = 20
export const communicationLimit = 20

export const profileApi = {
  listAccesses: (token: string, signal: AbortSignal) =>
    request<AccessPage>(`/usuarios/acessos?pagina=0&limite=${accessLimit}`, { token, signal }),
  listEmailCommunications: (token: string, page: number, signal: AbortSignal) =>
    request<EmailCommunicationPage>(`/usuarios/comunicacoes-email?pagina=${page}&limite=${communicationLimit}`, { token, signal }),
  changePassword: (token: string, userId: string, senhaUsuario: string) =>
    request(`/usuarios/${encodeURIComponent(userId)}`, { token, method: 'PUT', body: { senhaUsuario } }),
}
