type ApiMessage = {
  mensagem?: string
  tipo?: string
}

type ApiEnvelope<T> = {
  data?: T | null
  mensagens?: ApiMessage[]
  message?: string
}

const defaultError = 'Não foi possível concluir sua solicitação. Tente novamente.'

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message)
  }
}

function getErrorMessage(payload: unknown): string {
  if (typeof payload === 'string' && payload.trim()) return payload
  if (!payload || typeof payload !== 'object') return defaultError

  const envelope = payload as ApiEnvelope<unknown>
  const messages = envelope.mensagens
    ?.filter(item => item.mensagem?.trim())
    .sort((a, b) => Number(b.tipo === 'ERRO') - Number(a.tipo === 'ERRO'))
    .map(item => item.mensagem!.trim())

  if (messages?.length) return [...new Set(messages)].join(' ')
  return envelope.message?.trim() || defaultError
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  token?: string
  signal?: AbortSignal
}

export async function request<T>(path: string, { method = 'GET', body, token, signal }: RequestOptions = {}): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' })
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(`/api/v1${path}`, { method, headers, signal, body: JSON.stringify(body) })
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

  if (!response.ok) throw new ApiError(response.status, getErrorMessage(payload))
  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as ApiEnvelope<T>).data as T
  }
  return payload as T
}
