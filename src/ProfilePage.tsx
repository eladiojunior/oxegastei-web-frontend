import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, Bell, ChevronLeft, ChevronRight, History, KeyRound, LogOut, Mail, X } from 'lucide-react'
import { LegalLinks } from './LegalPage'
import Support from './Support'
import { ApiError } from './services/api'
import type { LoginResponse } from './services/auth'
import {
  accessLimit, communicationLimit, profileApi, readSessionClaims,
  type AccessEvent, type EmailCommunication, type EmailCommunicationPage,
} from './services/profile'
import './profile.css'

const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\da-zA-Z]).{8,15}$/u

type AccessState = { events?: AccessEvent[]; error?: string }
type CommunicationState = { data?: EmailCommunicationPage; error?: string; loading?: boolean }
type Modal = 'accesses' | 'password'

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

function formatCommunicationDate(value: string | null) {
  if (!value) return 'Data não disponível'
  const parts = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/.exec(value)
  return parts ? `${parts[3]}/${parts[2]}/${parts[1]} ${parts[4]}:${parts[5]}${parts[6] ? `:${parts[6]}` : ''}` : value
}

function communicationStatus(value: string | null) {
  switch (value?.toUpperCase()) {
    case 'ENVIADO': return { label: 'Enviado', className: 'sent' }
    case 'FALHA': return { label: 'Falha no envio', className: 'failed' }
    case 'ENVIANDO': return { label: 'Em processamento', className: 'sending' }
    default: return { label: value || 'Status não disponível', className: 'unknown' }
  }
}

export default function ProfilePage({ session, onSignOut, onSessionExpired, onPreferences }: {
  onPreferences: () => void
  session: Pick<LoginResponse, 'nomeUsuario' | 'emailUsuario' | 'accessToken'>
  onSignOut: () => void
  onSessionExpired: () => void
}) {
  const [view, setView] = useState<'account' | 'communications'>('account')
  const [modal, setModal] = useState<Modal | null>(null)
  const [accesses, setAccesses] = useState<AccessState>({})
  const [revision, setRevision] = useState(0)
  const [communications, setCommunications] = useState<CommunicationState>({})
  const [communicationPage, setCommunicationPage] = useState(0)
  const [communicationRevision, setCommunicationRevision] = useState(0)
  const [feedback, setFeedback] = useState('')
  const token = session.accessToken
  const claims = readSessionClaims(token)
  const lastAccess = accesses.events?.[0]?.dataHoraAcesso || claims.dataUltimoAcesso

  useEffect(() => {
    if (view !== 'account') return
    const controller = new AbortController()
    profileApi.listAccesses(token, controller.signal).then(page => {
      if (!controller.signal.aborted) setAccesses({ events: page.acessos })
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return
      if (cause instanceof ApiError && cause.status === 401) onSessionExpired()
      else setAccesses({ error: cause instanceof ApiError ? cause.message : 'Não foi possível carregar o histórico de acessos.' })
    })
    return () => controller.abort()
  }, [view, token, onSessionExpired, revision])

  useEffect(() => {
    if (view !== 'communications') return
    const controller = new AbortController()
    setCommunications({ loading: true })
    profileApi.listEmailCommunications(token, communicationPage, controller.signal).then(data => {
      if (!controller.signal.aborted) setCommunications({ data })
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return
      if (cause instanceof ApiError && cause.status === 401) onSessionExpired()
      else setCommunications({ error: cause instanceof ApiError ? cause.message : 'Não foi possível carregar as comunicações por e-mail.' })
    })
    return () => controller.abort()
  }, [view, token, communicationPage, communicationRevision, onSessionExpired])

  function reload() {
    setAccesses({})
    setRevision(value => value + 1)
  }

  function retryCommunications() {
    setCommunications({ loading: true })
    setCommunicationRevision(value => value + 1)
  }

  if (view === 'communications') {
    return (
      <div className="page-wrap domain-page profile-page">
        <header className="domain-header profile-communications-header">
          <div>
            <button className="profile-back-button" type="button" onClick={() => setView('account')}>
              <ArrowLeft size={17} aria-hidden="true" /> Meu perfil
            </button>
            <h1>Comunicações por e-mail</h1>
            <p>Consulte os e-mails enviados para sua conta, do mais recente ao mais antigo.</p>
          </div>
        </header>
        <section className="panel profile-panel profile-communications" aria-labelledby="profile-communications-title" aria-busy={communications.loading}>
          <div className="profile-communications-heading">
            <div>
              <h2 id="profile-communications-title">Histórico de comunicações</h2>
              <p>O conteúdo das mensagens não é armazenado; esta lista mostra os dados do envio.</p>
            </div>
            <span className="profile-page-size">{communicationLimit} por página</span>
          </div>
          {communications.error ? (
            <div className="profile-communications-state">
              <p role="alert">{communications.error}</p>
              <button className="cancel-button" type="button" onClick={retryCommunications}>Tentar novamente</button>
            </div>
          ) : communications.loading || !communications.data ? (
            <p className="profile-communications-state" role="status">Carregando comunicações…</p>
          ) : communications.data.comunicacoes.length === 0 ? (
            <p className="profile-communications-state">Nenhum e-mail enviado para sua conta.</p>
          ) : (
            <ol className="profile-communication-list">
              {communications.data.comunicacoes.map((entry, index) => (
                <CommunicationRow key={entry.identificador || `${communicationPage}-${index}`} entry={entry} />
              ))}
            </ol>
          )}
          <nav className="profile-communication-pagination" aria-label="Paginação das comunicações por e-mail">
            <button className="cancel-button" type="button" disabled={communicationPage === 0 || !!communications.loading}
              onClick={() => setCommunicationPage(page => Math.max(0, page - 1))}>
              <ChevronLeft size={16} aria-hidden="true" /> Anterior
            </button>
            <span>{communications.data ? `Página ${communications.data.pagina + 1}` : `Página ${communicationPage + 1}`}</span>
            <button className="cancel-button" type="button" disabled={!communications.data?.temProximaPagina || !!communications.loading}
              onClick={() => setCommunicationPage(page => page + 1)}>
              Próxima <ChevronRight size={16} aria-hidden="true" />
            </button>
          </nav>
        </section>
      </div>
    )
  }

  return (
    <div className="page-wrap domain-page profile-page">
      <header className="domain-header"><h1>Meu perfil</h1></header>
      <section className="panel profile-panel" aria-labelledby="profile-account-title">
        <h2 id="profile-account-title">Minha conta</h2>
        <dl className="profile-details">
          <div><dt>Nome</dt><dd>{session.nomeUsuario}</dd></div>
          <div><dt>E-mail</dt><dd>{session.emailUsuario}</dd></div>
          <div><dt>Último acesso</dt><dd>{lastAccess ? <time dateTime={lastAccess}>{lastAccess}</time> : 'Não disponível'}</dd></div>
          <div><dt>Versão do aplicativo</dt><dd>{__APP_VERSION__}</dd></div>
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
      <section className="panel profile-panel" aria-labelledby="profile-alerts">
        <h2 id="profile-alerts">Avisos de vencimento</h2>
        <div className="profile-security-actions">
          <button className="cancel-button" type="button" onClick={onPreferences}>
            <Bell size={17} aria-hidden="true" /> Preferências de avisos
          </button>
        </div>
      </section>
      <section className="panel profile-panel" aria-labelledby="profile-communications-link-title">
        <div className="profile-communications-entry">
          <div>
            <h2 id="profile-communications-link-title">Comunicações por e-mail</h2>
            <p>Consulte os avisos e as mensagens enviados para sua conta.</p>
          </div>
          <button className="cancel-button" type="button" onClick={() => {
            setCommunicationPage(0)
            setCommunications({ loading: true })
            setView('communications')
          }}>
            <Mail size={17} aria-hidden="true" /> Consultar e-mails
          </button>
        </div>
      </section>
      <section className="panel profile-panel" aria-labelledby="profile-legal-title">
        <h2 id="profile-legal-title">Termos e privacidade</h2>
        <nav className="profile-legal-links" aria-labelledby="profile-legal-title"><LegalLinks /></nav>
      </section>
      <Support />
      {modal && <ProfileDialog
        kind={modal} token={token} userId={claims.sub} accesses={accesses}
        onClose={() => setModal(null)} onRetry={reload} onSessionExpired={onSessionExpired}
        onPasswordChanged={() => { setModal(null); setFeedback('Senha alterada com sucesso.') }}
      />}
    </div>
  )
}

function CommunicationRow({ entry }: { entry: EmailCommunication }) {
  const status = communicationStatus(entry.statusEnvio)
  const date = formatCommunicationDate(entry.dataHoraEnvio)
  return (
    <li>
      <div className="profile-communication-topline">
        <h3>{entry.assunto || 'Sem assunto'}</h3>
        <span className={`profile-communication-status status-${status.className}`}>{status.label}</span>
      </div>
      <dl>
        <div><dt>Destinatário</dt><dd>{entry.destinatario || 'Não informado'}</dd></div>
        <div><dt>Data e hora</dt><dd>
          {entry.dataHoraEnvio ? <time dateTime={entry.dataHoraEnvio}>{date}</time> : date}
          {entry.zonaHoraria && <span className="profile-communication-timezone"> · {entry.zonaHoraria}</span>}
        </dd></div>
        {entry.identificador && <div><dt>Identificador</dt><dd>{entry.identificador}</dd></div>}
      </dl>
    </li>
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
                    <strong>{entry.dataHoraAcesso
                      ? <time dateTime={entry.dataHoraAcesso}>{entry.dataHoraAcesso}</time>
                      : 'Data indisponível'}</strong>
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
