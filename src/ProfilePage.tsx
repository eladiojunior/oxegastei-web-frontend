import { useEffect, useRef, useState, type FormEvent } from 'react'
import { History, KeyRound, LogOut, X } from 'lucide-react'
import { LegalLinks } from './LegalPage'
import { ApiError } from './services/api'
import type { LoginResponse } from './services/auth'
import { accessLimit, profileApi, readSessionClaims, type AccessEvent } from './services/profile'
import './profile.css'

const accessDateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'medium' })
const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\da-zA-Z]).{8,15}$/u

type AccessState = { events?: AccessEvent[]; error?: string }
type Modal = 'accesses' | 'password'

function displayDate(value?: string | null) {
  if (!value) return undefined
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : accessDateFormat.format(date)
}

function channelLabel(value: string | null) {
  if (value === 'WEB') return 'Web'
  if (value === 'MOBILE') return 'Mobile'
  return 'Não informado'
}

function methodLabel(value: string | null) {
  if (value === 'SENHA') return 'Senha'
  if (value === 'CODIGO_EMAIL') return 'Código por e-mail'
  return 'Não informado'
}

export default function ProfilePage({ session, onSignOut, onSessionExpired }: {
  session: Pick<LoginResponse, 'nomeUsuario' | 'emailUsuario' | 'accessToken'>
  onSignOut: () => void
  onSessionExpired: () => void
}) {
  const [modal, setModal] = useState<Modal | null>(null)
  const [accesses, setAccesses] = useState<AccessState>({})
  const [revision, setRevision] = useState(0)
  const [feedback, setFeedback] = useState('')
  const token = session.accessToken
  const claims = readSessionClaims(token)
  const lastAccess = displayDate(accesses.events?.[0]?.dataHoraAcesso) ?? displayDate(claims.dataUltimoAcesso)

  useEffect(() => {
    const controller = new AbortController()
    profileApi.listAccesses(token, controller.signal).then(page => {
      if (!controller.signal.aborted) setAccesses({ events: page.acessos })
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return
      if (cause instanceof ApiError && cause.status === 401) onSessionExpired()
      else setAccesses({ error: cause instanceof ApiError ? cause.message : 'Não foi possível carregar o histórico de acessos.' })
    })
    return () => controller.abort()
  }, [token, onSessionExpired, revision])

  function reload() {
    setAccesses({})
    setRevision(value => value + 1)
  }

  return (
    <div className="page-wrap domain-page profile-page">
      <header className="domain-header"><h1>Meu perfil</h1></header>
      <section className="panel profile-panel" aria-labelledby="profile-account-title">
        <h2 id="profile-account-title">Minha conta</h2>
        <dl className="profile-details">
          <div><dt>Nome</dt><dd>{session.nomeUsuario}</dd></div>
          <div><dt>E-mail</dt><dd>{session.emailUsuario}</dd></div>
          <div><dt>Último acesso</dt><dd>{lastAccess ?? 'Não disponível'}</dd></div>
        </dl>
        <button className="cancel-button" type="button" onClick={onSignOut}><LogOut size={16} aria-hidden="true" /> Sair da conta</button>
      </section>
      <section className="panel profile-panel" aria-labelledby="profile-security-title">
        <h2 id="profile-security-title">Segurança e acesso</h2>
        <div className="profile-security-actions">
          <button className="cancel-button" type="button" onClick={() => { setFeedback(''); setModal('password') }}>
            <KeyRound size={17} aria-hidden="true" /> Alterar senha
          </button>
          <button className="cancel-button" type="button" onClick={() => setModal('accesses')}>
            <History size={17} aria-hidden="true" /> Histórico de acessos
          </button>
        </div>
        <div className="domain-feedback" role="status">{feedback}</div>
      </section>
      <section className="panel profile-panel" aria-labelledby="profile-legal-title">
        <h2 id="profile-legal-title">Termos e privacidade</h2>
        <nav className="profile-legal-links" aria-labelledby="profile-legal-title"><LegalLinks /></nav>
      </section>
      {modal && <ProfileDialog
        kind={modal} token={token} userId={claims.sub} accesses={accesses}
        onClose={() => setModal(null)} onRetry={reload} onSessionExpired={onSessionExpired}
        onPasswordChanged={() => { setModal(null); setFeedback('Senha alterada com sucesso.') }}
      />}
    </div>
  )
}

function ProfileDialog({ kind, token, userId, accesses, onClose, onRetry, onSessionExpired, onPasswordChanged }: {
  kind: Modal
  token: string
  userId?: string
  accesses: AccessState
  onClose: () => void
  onRetry: () => void
  onSessionExpired: () => void
  onPasswordChanged: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const password = kind === 'password'

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const fields = new FormData(event.currentTarget)
    const newPassword = String(fields.get('password') ?? '')
    const confirmation = String(fields.get('confirmation') ?? '')
    setError('')
    if (!passwordPattern.test(newPassword)) {
      setError('Use de 8 a 15 caracteres, com maiúscula, minúscula, número e símbolo.')
      return
    }
    if (newPassword !== confirmation) {
      setError('A confirmação deve ser igual à nova senha.')
      return
    }
    if (!userId) {
      setError('Não foi possível identificar sua conta. Entre novamente para alterar a senha.')
      return
    }

    setSaving(true)
    try {
      await profileApi.changePassword(token, userId, newPassword)
      onPasswordChanged()
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onSessionExpired()
      else setError(cause instanceof ApiError ? cause.message : 'Não foi possível alterar a senha. Tente novamente.')
      setSaving(false)
    }
  }

  return (
    <dialog className={`modal domain-dialog ${password ? '' : 'profile-access-dialog'}`} ref={dialogRef}
      aria-labelledby="profile-dialog-title" onCancel={event => { event.preventDefault(); if (!saving) onClose() }}>
      <div className="modal-heading">
        <h2 id="profile-dialog-title">{password ? 'Alterar senha' : 'Histórico de acessos'}</h2>
        <button className="icon-button" type="button" aria-label="Fechar" onClick={onClose} disabled={saving}><X size={20} aria-hidden="true" /></button>
      </div>
      {password ? (
        <form onSubmit={changePassword} aria-busy={saving}>
          <fieldset className="domain-fields" disabled={saving}>
            <label className="form-field">Nova senha
              <input type="password" name="password" required minLength={8} maxLength={15} autoComplete="new-password" aria-describedby="profile-password-rules" />
            </label>
            <p className="modal-description" id="profile-password-rules">De 8 a 15 caracteres, com maiúscula, minúscula, número e símbolo.</p>
            <label className="form-field">Confirme a nova senha
              <input type="password" name="confirmation" required minLength={8} maxLength={15} autoComplete="new-password" />
            </label>
          </fieldset>
          {error && <p className="auth-error domain-form-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <button className="cancel-button" type="button" onClick={onClose} disabled={saving}>Cancelar</button>
            <button className="primary-button" type="submit" disabled={saving}>{saving ? 'Salvando…' : 'Salvar nova senha'}</button>
          </div>
        </form>
      ) : (
        <>
          <p className="modal-description">Até {accessLimit} acessos, do mais recente ao mais antigo.</p>
          {accesses.error ? (
            <div><p role="alert">{accesses.error}</p><button className="cancel-button" type="button" onClick={onRetry}>Tentar novamente</button></div>
          ) : !accesses.events ? <p role="status">Carregando acessos…</p>
            : accesses.events.length === 0 ? <p>Nenhum acesso registrado.</p> : (
              <ol className="profile-access-list">
                {accesses.events.map((entry, index) => (
                  <li key={`${entry.dataHoraAcesso}-${index}`}>
                    <strong>{displayDate(entry.dataHoraAcesso) ?? 'Data indisponível'}</strong>
                    <dl>
                      <div><dt>IP</dt><dd>{entry.ipOrigem || 'Não informado'}</dd></div>
                      <div><dt>Canal</dt><dd>{channelLabel(entry.canal)}</dd></div>
                      <div><dt>Método</dt><dd>{methodLabel(entry.metodoAutenticacao)}</dd></div>
                    </dl>
                  </li>
                ))}
              </ol>
            )}
        </>
      )}
    </dialog>
  )
}
