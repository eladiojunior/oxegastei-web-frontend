export type LoginResponse = {
  accessToken: string
  tokenType: string
  expiresIn: number
  nomeUsuario: string
  emailUsuario: string
}

type ApiMessage = {
  codigo?: string
  mensagem?: string
  tipo?: string
}

type ApiEnvelope<T> = {
  data?: T | null
  mensagens?: ApiMessage[]
  message?: string
}

function getErrorMessage(payload: unknown): string {
  if (typeof payload === 'string' && payload.trim()) return payload
  if (!payload || typeof payload !== 'object') return 'Não foi possível concluir sua solicitação. Tente novamente.'

  const envelope = payload as ApiEnvelope<unknown>
  const messages = envelope.mensagens
    ?.filter(item => item.mensagem?.trim())
    .sort((a, b) => Number(b.tipo === 'ERRO') - Number(a.tipo === 'ERRO'))
    .map(item => item.mensagem!.trim())

  if (messages?.length) return [...new Set(messages)].join(' ')
  if (envelope.message?.trim()) return envelope.message.trim()
  return 'Não foi possível concluir sua solicitação. Tente novamente.'
}

function unwrapData<T>(payload: unknown): T {
  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as ApiEnvelope<T>).data as T
  }
  return payload as T
}

async function request<T>(path: string, body: unknown, method = 'POST'): Promise<T> {
  const response = await fetch(`/api/v1${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  })

  if (response.status === 204) return undefined as T
  const text = await response.text()
  let payload: unknown
  if (text) {
    try {
      payload = JSON.parse(text) as unknown
    } catch {
      payload = text
    }
  }

  if (!response.ok) throw new Error(getErrorMessage(payload))
  return unwrapData<T>(payload)
}

export const authApi = {
  login: (emailUsuario: string, credential: { senhaUsuario: string } | { codigoToken: string }) =>
    request<LoginResponse>('/auth/login', { emailUsuario, ...credential }),
  requestLoginCode: (emailUsuario: string) =>
    request<string>('/auth/codigo', { emailUsuario }),
  register: (data: { nomeUsuario: string; emailUsuario: string; senhaUsuario: string }) =>
    request('/usuarios', data),
  activate: (emailUsuario: string, codigoToken: string) =>
    request<void>('/usuarios/ativar', { emailUsuario, codigoToken }, 'PUT'),
}
