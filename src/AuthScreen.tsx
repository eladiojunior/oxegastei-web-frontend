import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles } from 'lucide-react'
import { authApi, type LoginResponse } from './services/auth'
import { LegalLinks } from './LegalPage'

type AuthView = 'login' | 'register' | 'activate' | 'login-code'
const home = window.location.hostname === 'app.oxegastei.com.br' ? 'https://oxegastei.com.br/' : '/'

export default function AuthScreen({ onAuthenticated, initialMessage = '' }: {
  onAuthenticated: (session: LoginResponse) => void
  initialMessage?: string
}) {
  const [view, setView] = useState<AuthView>(() => new URLSearchParams(window.location.search).has('cadastro') ? 'register' : 'login')
  const [name, setName] = useState('')
  const [rememberEmail, setRememberEmail] = useState(() => localStorage.getItem('gfin.rememberEmail') === 'true')
  const [email, setEmail] = useState(() => localStorage.getItem('gfin.rememberEmail') === 'true' ? localStorage.getItem('gfin.email') ?? '' : '')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState(initialMessage)

  function changeView(next: AuthView) {
    setView(next)
    setError('')
    setMessage('')
    setCode('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')
    try {
      if (view === 'login') {
        const session = await authApi.login(email.trim(), { senhaUsuario: password })
        saveRememberedEmail()
        onAuthenticated(session)
      } else if (view === 'register') {
        await authApi.register({ nomeUsuario: name.trim(), emailUsuario: email.trim(), senhaUsuario: password })
        changeView('activate')
        setMessage('Cadastro iniciado. Informe o código de seis dígitos enviado para seu e-mail.')
      } else if (view === 'activate') {
        await authApi.activate(email.trim(), code.trim())
        changeView('login')
        setMessage('E-mail confirmado! Sua conta está ativa. Entre com seu e-mail e senha.')
      } else {
        const session = await authApi.login(email.trim(), { codigoToken: code.trim() })
        saveRememberedEmail()
        onAuthenticated(session)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Ocorreu um erro. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  function saveRememberedEmail() {
    if (rememberEmail) {
      localStorage.setItem('gfin.rememberEmail', 'true')
      localStorage.setItem('gfin.email', email.trim())
    } else {
      localStorage.removeItem('gfin.rememberEmail')
      localStorage.removeItem('gfin.email')
    }
  }

  async function sendLoginCode() {
    if (!email.trim()) {
      setError('Informe seu e-mail para receber o código de acesso.')
      return
    }
    setLoading(true)
    setError('')
    setMessage('')
    try {
      const response = await authApi.requestLoginCode(email.trim())
      setView('login-code')
      setMessage(typeof response === 'string' ? response : 'Se o e-mail estiver cadastrado e apto, enviaremos um código de acesso.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível solicitar o código.')
    } finally {
      setLoading(false)
    }
  }

  async function resendActivation() {
    setLoading(true)
    setError('')
    setMessage('')
    try {
      await authApi.register({ nomeUsuario: name.trim(), emailUsuario: email.trim(), senhaUsuario: password })
      setMessage('Se o cadastro estiver pendente, um novo código foi enviado para seu e-mail.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível reenviar o código.')
    } finally {
      setLoading(false)
    }
  }

  const isRegister = view === 'register'
  const title = view === 'login' ? 'Que bom ter você de volta.' : view === 'register' ? 'Comece a cuidar do seu dinheiro.' : view === 'activate' ? 'Só falta confirmar seu e-mail.' : 'Acesse sem senha.'
  const subtitle = view === 'login' ? 'Entre na sua conta e acompanhe sua vida financeira.' : view === 'register' ? 'Crie sua conta gratuita e organize sua vida financeira.' : view === 'activate' ? `Enviamos um código de ativação para ${email || 'seu e-mail'}.` : `Enviamos um código de acesso para ${email || 'seu e-mail'}.`

  return (
    <main className="auth-page">
      <section className="auth-visual" aria-label="Conheça o Oxe, Gastei!">
        <div className="auth-visual-inner">
          <a className="auth-brand" href={home}>
            <img className="auth-brand-mark" src="/oxegastei-icon.svg" width="31" height="31" alt="" />
            <span>Oxe, Gastei!</span>
          </a>
          <div className="auth-visual-copy"><span className="auth-overline"><Sparkles size={14}/> MAIS CLAREZA, MAIS LEVEZA</span><h1>Seu dinheiro.<br/>Suas escolhas.<br/><span>Seu futuro.</span></h1><p>Uma vida financeira mais organizada começa com um próximo passo simples.</p></div>
          <div className="auth-preview-card"><div className="preview-card-top"><span>Seu saldo neste mês</span><span className="preview-status"><i/> atualizado</span></div><strong>R$ 12.480,50</strong><div className="preview-bars" aria-hidden="true"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div><div className="preview-card-bottom"><span>Receitas <b>R$ 7.000</b></span><span>Despesas <b>R$ 3.245</b></span></div></div>
          <div className="auth-visual-footer"><ShieldCheck size={15}/> Seus dados protegidos e sempre sob seu controle.</div>
        </div>
      </section>
      <section className="auth-content" id="login">
        <div className="auth-mobile-brand">
          <a className="auth-brand" href={home}>
            <img className="auth-brand-mark" src="/oxegastei-icon.svg" width="29" height="29" alt="" />
            <span>Oxe, Gastei!</span>
          </a>
        </div>
        <div className="auth-form-wrap">
          {(view === 'activate' || view === 'login-code') && <button className="auth-back" type="button" onClick={() => changeView('login')}><ArrowLeft size={16}/> Voltar para entrar</button>}
          <div className="auth-heading"><span className="auth-kicker">{isRegister ? 'PRIMEIRO ACESSO' : view === 'activate' ? 'CONFIRMAÇÃO DE E-MAIL' : view === 'login-code' ? 'ACESSO SEGURO' : 'BEM-VINDA DE VOLTA'}</span><h2>{title}</h2><p>{subtitle}</p></div>
          {message && <div className="auth-message" role="status"><Check size={17}/><span>{message}</span></div>}
          {error && <div className="auth-error" role="alert">{error}</div>}
          <form className="auth-form" onSubmit={submit}>
            {isRegister && <label className="auth-field"><span>Seu nome</span><div className="auth-input-wrap"><input autoComplete="name" name="name" value={name} onChange={e => setName(e.target.value)} placeholder="Como podemos te chamar?" required maxLength={100}/></div></label>}
            {view !== 'activate' && view !== 'login-code' && <label className="auth-field"><span>E-mail</span><div className="auth-input-wrap"><Mail size={17}/><input autoComplete="email" name="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="voce@exemplo.com" required maxLength={254}/></div></label>}
            {(view === 'activate' || view === 'login-code') && <div className="auth-field"><label htmlFor="auth-code">Código de seis dígitos</label><div className="auth-input-wrap code-input-wrap"><LockKeyhole size={17}/><input id="auth-code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" required/></div><small>Confira sua caixa de entrada e a pasta de spam.</small></div>}
            {(view === 'login' || isRegister) && <label className="auth-field"><span>Senha</span><div className="auth-input-wrap"><LockKeyhole size={17}/><input autoComplete={isRegister ? 'new-password' : 'current-password'} name="password" type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder={isRegister ? 'Crie uma senha segura' : 'Digite sua senha'} required minLength={isRegister ? 8 : undefined} maxLength={15}/><button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div>{isRegister && <small>De 8 a 15 caracteres, com maiúscula, minúscula, número e símbolo.</small>}</label>}
          {view === 'login' && <div className="auth-options"><label className="remember-option"><input type="checkbox" checked={rememberEmail} onChange={e => setRememberEmail(e.target.checked)}/> <span>Manter meu e-mail</span></label><button type="button" onClick={sendLoginCode} disabled={loading}>Entrar com código</button></div>}
            <button className="auth-submit" type="submit" disabled={loading}>{loading ? <span className="auth-spinner"/> : <>{view === 'login' ? 'Entrar na minha conta' : isRegister ? 'Criar minha conta' : view === 'activate' ? 'Confirmar e-mail' : 'Entrar com código'} <ArrowRight size={17}/></>}</button>
          </form>
          {view === 'activate' && <button className="auth-secondary-action" type="button" onClick={resendActivation} disabled={loading}>Não recebeu o e-mail? <strong>Reenviar código</strong></button>}
          {view === 'login-code' && <button className="auth-secondary-action" type="button" onClick={sendLoginCode} disabled={loading}>Não recebeu? <strong>Enviar novamente</strong></button>}
          {view === 'login' ? <p className="auth-switch">Ainda não tem uma conta? <button onClick={() => changeView('register')}>Criar conta gratuita</button></p> : view === 'register' ? <p className="auth-switch">Já tem uma conta? <button onClick={() => changeView('login')}>Entrar</button></p> : null}
          <nav className="auth-legal auth-legal-links" aria-label="Termos e privacidade"><LegalLinks /></nav>
        </div>
        <footer className="auth-copyright">© 2026 Oxe, Gastei! · Feito para sua vida real.</footer>
      </section>
    </main>
  )
}
