import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowDownLeft, ArrowRight, Bell, CalendarClock, CalendarDays, CheckCheck,
  ChevronLeft, ChevronRight, Clock, Settings2, TriangleAlert, X,
} from 'lucide-react'
import { formatDate } from './dates'
import { currency } from './money'
import { ApiError } from './services/api'
import { notificationsApi as api, type AlertItem, type AlertPage, type AlertDetail, type Preferences } from './services/notifications'
import type { useNotifications } from './useNotifications'
import type { MovementTarget } from './MovementsPage'
import './notifications.css'

type Feed = ReturnType<typeof useNotifications>
type Session = { token: string; onSessionExpired: () => void }
type Actions = { feed: Feed; open: (id: string) => void }

function created(item: AlertItem) {
  const [date, time] = item.dataHoraCriacao?.split(/[T ]/) ?? []
  return date ? [formatDate(date), time?.slice(0, 5)].filter(Boolean).join(' às ') : ''
}

function kind(item: AlertItem) {
  if (item.categoria !== 'VENCIMENTO') return { Icon: Bell, label: 'Aviso', rank: 3 }
  const income = item.destino === 'RECEITAS_MENSAIS' || item.tipoOrigem === 'RECEITA_MENSAL'
  if (item.tipoAlerta === 'VENCIDA' && !income) return { Icon: TriangleAlert, label: 'Despesa vencida', rank: 0 }
  if (item.tipoAlerta === 'VENCE_HOJE') return { Icon: income ? ArrowDownLeft : Clock, label: income ? 'A receber hoje' : 'Vence hoje', rank: 1 }
  if (item.tipoAlerta === 'A_VENCER') return { Icon: income ? CalendarDays : CalendarClock, label: income ? 'Receita prevista' : 'A vencer', rank: 2 }
  return { Icon: Bell, label: 'Vencimento', rank: 3 }
}

function Message({ item }: { item: AlertItem }) {
  const { Icon, label, rank } = kind(item)
  const closed = item.situacao === 'ENCERRADA'
  return <>
    <span className={`alert-meta ${!closed && rank === 0 ? 'overdue' : ''}`}>
      <Icon size={16} aria-hidden="true" /> {closed ? 'Encerrada' : label}
      {item.dataVencimento && ' · ' + formatDate(item.dataVencimento)}
      {typeof item.valor === 'number' && ' · ' + currency.format(item.valor)}
    </span>
    <strong>{item.titulo || 'Notificação'}</strong>
    {item.mensagem && <span>{item.mensagem}</span>}
    {item.dataHoraCriacao && <small>{created(item)}</small>}
  </>
}

// A página pode estar fora da tela ou atrás de um diálogo quando a resposta chega.
function VisibleNotice({ children, onShow, batchKey }: { children: ReactNode; onShow: () => void; batchKey?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const callback = useRef(onShow)
  callback.current = onShow
  useEffect(() => {
    const node = ref.current!
    let frame = 0
    let visible = false
    function check() {
      cancelAnimationFrame(frame)
      if (!visible || document.hidden || document.querySelector('dialog[open]')) return
      frame = requestAnimationFrame(() => {
        if (!document.hidden && node.getClientRects().length && !document.querySelector('dialog[open]')) {
          callback.current()
          stop()
        }
      })
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.5
      check()
    }, { threshold: [0, 0.5] })
    const dialogs = new MutationObserver(check)
    function stop() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      dialogs.disconnect()
      document.removeEventListener('visibilitychange', check)
    }
    observer.observe(node)
    dialogs.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'], childList: true })
    document.addEventListener('visibilitychange', check)
    return stop
  }, [batchKey])
  return <div className="alert-notice" ref={ref} role="status">{children}</div>
}

export function Notices({ feed, open, central, goToCenter }: Actions & { central: boolean; goToCenter: () => void }) {
  const { items, summary, muted } = feed.batch
  if (!items.length || (muted && !central) || (central && !summary)) return null
  const ids = items.flatMap(item => item.idNotificacao ? [item.idNotificacao] : [])
  const allDue = items.every(row => row.categoria === 'VENCIMENTO')
  const text = summary === 1 ? '1 notificação' : summary + (allDue ? ' alertas de vencimento' : ' notificações')
  function dismiss(item?: AlertItem) {
    feed.shown(item ? (item.idNotificacao ? [item.idNotificacao] : []) : ids)
    feed.dismiss(item)
    document.querySelector<HTMLButtonElement>('.notification-button')?.focus({ preventScroll: true })
  }
  return <section className="alert-strip" aria-label="Avisos">
    {summary ? (
      <VisibleNotice batchKey={ids.join(',')} onShow={() => feed.shown(ids)}>
        {central ? <strong>Você tem {text}</strong> :
          <button className="alert-open" onClick={() => { feed.dismiss(); goToCenter() }}><strong>Você tem {text}</strong>
            <span>Ver notificações <ArrowRight size={15} aria-hidden="true" /></span></button>}
        {!central && <button className="icon-button" aria-label="Dispensar resumo" onClick={() => dismiss()}><X size={18} /></button>}
      </VisibleNotice>
    ) : [...items].sort((a,b) => kind(a).rank - kind(b).rank).map((item, index) => (
      <VisibleNotice key={item.idNotificacao || index} onShow={() => item.idNotificacao && feed.shown([item.idNotificacao])}>
        <button className="alert-open" disabled={!item.idNotificacao} onClick={() => item.idNotificacao && open(item.idNotificacao)}>
          <Message item={item} />
        </button>
        <button className="icon-button" aria-label={'Dispensar ' + (item.titulo || 'aviso')} onClick={() => dismiss(item)}><X size={18}/></button>
      </VisibleNotice>
    ))}
  </section>
}

function failure(error: unknown, expired: () => void) {
  if (error instanceof ApiError && error.status === 401) expired()
  return error instanceof ApiError ? error.message : 'Não foi possível conectar. Tente novamente.'
}

function Retry({ message, retry }: { message: string; retry: () => void }) {
  return <div className="alert-error"><p role="alert">{message}</p>
    <button className="cancel-button" onClick={retry}>Tentar novamente</button></div>
}

export function NotificationCenter({ token, onSessionExpired, feed, open, preferences }: Session & Actions & { preferences: () => void }) {
  const [page, setPage] = useState(0)
  const [data, setData] = useState<AlertPage>()
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [saving, setSaving] = useState(false)
  const [readError, setReadError] = useState('')
  const mutation = useRef<AbortController | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => () => mutation.current?.abort(), [])
  useEffect(() => {
    heading.current?.focus()
    window.scrollTo(0, 0)
  }, [page])

  useEffect(() => {
    const controller = new AbortController()
    setError('')
    queueMicrotask(() => {
      if (controller.signal.aborted) return
      api.list(token, page, controller.signal).then(result => {
        if (!controller.signal.aborted) setData(result)
      }).catch(cause => {
        if (!controller.signal.aborted) setError(failure(cause, onSessionExpired))
      })
    })
    return () => controller.abort()
  }, [page, token, onSessionExpired, retry, feed.revision])

  async function readAll() {
    const controller = new AbortController()
    mutation.current = controller
    setSaving(true)
    setReadError('')
    try {
      await api.read(token, null, controller.signal)
      if (!controller.signal.aborted) {
        setData(old => old && ({ ...old, notificacoes: old.notificacoes.map(item => ({ ...item, lida: true })) }))
        feed.read(null)
      }
    } catch (cause) {
      if (!controller.signal.aborted) setReadError(failure(cause, onSessionExpired))
    } finally {
      if (!controller.signal.aborted) setSaving(false)
    }
  }

  const items = data?.notificacoes ?? []
  return <div className="page-wrap domain-page alert-center">
    <header className="domain-header">
      <h1 ref={heading} tabIndex={-1}>Notificações</h1>
      <button className="cancel-button" onClick={preferences}><Settings2 size={17}/> Preferências</button>
    </header>
    <section className="panel" aria-label="Histórico de notificações">
      <div className="domain-toolbar">
        <button className="alert-link" disabled={saving || !(feed.unread || items.some(unread))} onClick={readAll}>
          <CheckCheck size={18}/> {saving ? 'Marcando…' : 'Marcar todas como lidas'}
        </button>
      </div>
      {readError && <p role="alert" className="alert-error">{readError}</p>}
      {error ? <Retry message={error} retry={() => setRetry(n => n + 1)}/> :
        data?.pagina !== page ? <p className="domain-list-state" role="status">Carregando notificações…</p> :
        !items.length ? <p className="domain-list-state">Nenhuma notificação nesta página.</p> :
        <ul className="alert-list">{items.map((item, index) =>
          <li key={item.idNotificacao || index}>
            <button className="alert-open" data-unread={unread(item)} data-closed={item.situacao === 'ENCERRADA'}
              disabled={!item.idNotificacao || saving} onClick={() => item.idNotificacao && open(item.idNotificacao)}>
              {unread(item) && <span className="alert-unread">Não lida</span>}
              <Message item={item}/>
            </button>
          </li>)}</ul>}
      <nav className="alert-pages" aria-label="Páginas de notificações">
        <button className="cancel-button" disabled={!page || saving} onClick={() => setPage(page - 1)}><ChevronLeft size={16}/> Anterior</button>
        <span aria-live="polite">Página {page + 1}</span>
        <button className="cancel-button" disabled={saving || data?.pagina !== page || !data.temProximaPagina} onClick={() => setPage(page + 1)}>Próxima <ChevronRight size={16}/></button>
      </nav>
    </section>
  </div>
}

function unread(item: AlertItem) {
  return item.situacao === 'ATIVA' && item.lida === false
}

export type NotificationDialog = { id: string } | 'preferences'

export function NotificationModal({ dialog, close, token, onSessionExpired, onRead, go }: Session & {
  dialog: NotificationDialog; close: () => void; onRead: Feed['read']; go: (target: MovementTarget) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [detail, setDetail] = useState<AlertDetail>()
  const [settings, setSettings] = useState<Preferences>()
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saved, setSaved] = useState(false)
  const saveRequest = useRef<AbortController | null>(null)
  useEffect(() => {
    const node = ref.current!
    node.showModal()
    return () => {
      saveRequest.current?.abort()
      node.close()
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    setError('')
    async function load() {
      if (dialog === 'preferences') {
        const values = await api.preferences(token, signal)
        if (!signal.aborted) setSettings(values)
      } else {
        const item = await api.detail(token, dialog.id, signal)
        if (signal.aborted) return
        if (!item) throw new Error()
        setDetail(item)
        if (!item.lida) {
          await api.read(token, dialog.id, signal)
          if (!signal.aborted) onRead(dialog.id, unread(item))
        }
      }
    }
    Promise.resolve().then(() => !signal.aborted ? load() : undefined).catch(cause => {
      if (!signal.aborted) setError(failure(cause, onSessionExpired))
    })
    return () => controller.abort()
  }, [token, dialog, onSessionExpired, onRead, retry])

  async function save() {
    if (!settings || saving) return
    const controller = new AbortController()
    saveRequest.current = controller
    setSaving(true)
    setSaveError('')
    try {
      const { despesa, receita } = settings
      const result = await api.save(token, { despesa, receita }, controller.signal)
      if (!controller.signal.aborted) {
        setSettings({ ...settings, ...result })
        setSaved(true)
      }
    } catch (cause) {
      if (!controller.signal.aborted) setSaveError(failure(cause, onSessionExpired))
    } finally {
      if (!controller.signal.aborted) setSaving(false)
    }
  }

  return <dialog className="modal domain-dialog domain-page alert-dialog" ref={ref} aria-labelledby="alert-title"
    onCancel={event => { event.preventDefault(); close() }}>
    <div className="modal-heading">
      <h2 id="alert-title">{dialog === 'preferences' ? 'Preferências de avisos' : 'Notificação'}</h2>
      <button className="icon-button" aria-label="Fechar" onClick={close}><X size={20}/></button>
    </div>
    {error ? <Retry message={error} retry={() => setRetry(n => n + 1)}/> :
      !settings && !detail && <p role="status">Carregando…</p>}
    {detail && <>
      <div className="alert-detail"><Message item={detail}/></div>
      {detail.categoria === 'VENCIMENTO' && <CurrentMovement detail={detail} go={go}/>}
    </>}
    {settings && <>
      <p>O horário vale para todos os avisos de cada tipo. Os avisos ficam sempre ativos para ajudar você a lembrar das datas.</p>
      {(['despesa', 'receita'] as const).map(type => {
        function update(value: Partial<Preferences[typeof type]>) {
          setSettings(old => old && ({ ...old, [type]: { ...old[type], ...value } }))
          setSaved(false)
          setSaveError('')
        }
        return <fieldset key={type} className="domain-fields alert-settings" disabled={saving}>
          <legend>{type === 'despesa' ? 'Despesas' : 'Receitas'}</legend>
          <label className="form-field">Antecedência
            <select value={settings[type].diasAntecedencia} onChange={e => update({ diasAntecedencia: Number(e.target.value) })}>
              {settings.opcoesDiasAntecedencia.map(day => <option key={day} value={day}>{day === 0 ? 'No dia' : day === 1 ? '1 dia' : day + ' dias'}</option>)}
            </select>
          </label>
          <label className="form-field">Hora do aviso
            <select value={settings[type].horaAviso} onChange={e => update({ horaAviso: Number(e.target.value) })}>
              {settings.opcoesHoraAviso.map(hour => <option key={hour} value={hour}>{String(hour).padStart(2, '0')}h</option>)}
            </select>
          </label>
        </fieldset>
      })}
      {saveError && <p role="alert">{saveError}</p>}
      {saved && <p role="status">Preferências salvas.</p>}
      <button className="primary-button" disabled={saving} onClick={save}>{saving ? 'Salvando…' : 'Salvar preferências'}</button>
    </>}
  </dialog>
}

function CurrentMovement({ detail, go }: { detail: AlertDetail; go: (target: MovementTarget) => void }) {
  const current = detail.lancamento
  const type = detail.destino === 'DESPESAS_MENSAIS' ? 1 : detail.destino === 'RECEITAS_MENSAIS' ? 2 : undefined
  const id = current?.idLancamento
  const period = current?.dataVencimento?.slice(0, 7)
  return <section className="alert-current">
    <h3>Situação atual</h3>
    {!current ? <p>O lançamento foi excluído.</p> : <>
      <p><strong>{current.descricao}</strong> {typeof current.valor === 'number' && currency.format(current.valor)}
        {current.dataVencimento && ' · ' + formatDate(current.dataVencimento)}</p>
      {current.liquidado ? <p>{type === 2 ? 'Receita já recebida.' : type === 1 ? 'Despesa já paga.' : 'Lançamento liquidado.'}</p> :
        current.liquidado === false && <>
          <p>{type === 2 ? 'A receber' : type === 1 ? 'A pagar' : 'Pendente'}</p>
          {type && id && period && /^\d{4}-(0[1-9]|1[0-2])$/.test(period) &&
            <button className="primary-button" onClick={() => go({ type, id, period })}>Abrir lançamento <ArrowRight size={17}/></button>}
        </>}
    </>}
  </section>
}
