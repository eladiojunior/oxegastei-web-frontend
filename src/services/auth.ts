import { request } from './api'

export type LoginResponse = {
  accessToken: string
  tokenType: string
  expiresIn: number
  nomeUsuario: string
  emailUsuario: string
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
