import { request } from './api'

export type LoginResponse = {
  accessToken: string
  tokenType: string
  expiresIn: number
  nomeUsuario: string
  emailUsuario: string
}

const sessionStorageKey = 'oxegastei.session'

type StoredSession = LoginResponse & { expiresAt: number }

function tokenExpiresAt(token: string): number | undefined {
  const payload = token.split('.')[1]
  if (!payload) return undefined

  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
    const bytes = Uint8Array.from(atob(padded), char => char.charCodeAt(0))
    const claims: unknown = JSON.parse(new TextDecoder().decode(bytes))
    if (!claims || typeof claims !== 'object') return undefined
    const exp = (claims as { exp?: unknown }).exp
    return typeof exp === 'number' && Number.isFinite(exp) ? exp * 1000 : undefined
  } catch {
    return undefined
  }
}

export function clearStoredSession() {
  try {
    sessionStorage.removeItem(sessionStorageKey)
  } catch {
    // O app continua funcionando mesmo quando o navegador bloqueia armazenamento.
  }
}

export function persistSession(session: LoginResponse) {
  const expiresAt = tokenExpiresAt(session.accessToken)
    ?? (Number.isFinite(session.expiresIn) && session.expiresIn > 0
      ? Date.now() + session.expiresIn * 1000
      : undefined)

  if (!expiresAt || expiresAt <= Date.now()) {
    clearStoredSession()
    return
  }

  const stored: StoredSession = { ...session, expiresAt }
  try {
    sessionStorage.setItem(sessionStorageKey, JSON.stringify(stored))
  } catch {
    // A sessão permanece ativa na memória até a página ser fechada.
  }
}

export function restoreSession(): LoginResponse | null {
  try {
    const raw = sessionStorage.getItem(sessionStorageKey)
    if (!raw) return null

    const stored: unknown = JSON.parse(raw)
    if (!stored || typeof stored !== 'object') {
      clearStoredSession()
      return null
    }

    const value = stored as Partial<StoredSession>
    if (typeof value.accessToken !== 'string' || !value.accessToken
      || typeof value.tokenType !== 'string'
      || typeof value.nomeUsuario !== 'string'
      || typeof value.emailUsuario !== 'string') {
      clearStoredSession()
      return null
    }

    const expiresAt = tokenExpiresAt(value.accessToken)
      ?? (typeof value.expiresAt === 'number' ? value.expiresAt : undefined)
    if (!expiresAt || expiresAt <= Date.now()) {
      clearStoredSession()
      return null
    }

    return {
      accessToken: value.accessToken,
      tokenType: value.tokenType,
      expiresIn: Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)),
      nomeUsuario: value.nomeUsuario,
      emailUsuario: value.emailUsuario,
    }
  } catch {
    clearStoredSession()
    return null
  }
}

function getAccessChannel(): 'WEB' | 'MOBILE' {
  const browser = navigator as Navigator & { userAgentData?: { mobile?: boolean } }
  if (browser.userAgentData?.mobile) return 'MOBILE'
  if (/Android|iPhone|iPad|iPod|Mobile|Windows Phone|BlackBerry|BB10/i.test(browser.userAgent)) return 'MOBILE'

  // O iPadOS pode se identificar como Mac quando pede a versão desktop.
  return browser.platform === 'MacIntel' && browser.maxTouchPoints > 1 ? 'MOBILE' : 'WEB'
}

export const authApi = {
  login: (emailUsuario: string, credential: { senhaUsuario: string } | { codigoToken: string }) =>
    request<LoginResponse>('/auth/login', {
      method: 'POST',
      body: { emailUsuario, ...credential, canalAcesso: getAccessChannel() },
    }),
  requestLoginCode: (emailUsuario: string) =>
    request<string>('/auth/codigo', { method: 'POST', body: { emailUsuario } }),
  register: (data: { nomeUsuario: string; emailUsuario: string; senhaUsuario: string }) =>
    request('/usuarios', { method: 'POST', body: data }),
  activate: (emailUsuario: string, codigoToken: string) =>
    request<void>('/usuarios/ativar', { method: 'PUT', body: { emailUsuario, codigoToken } }),
}
