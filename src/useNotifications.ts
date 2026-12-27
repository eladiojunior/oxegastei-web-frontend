import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from './services/api'
import { notificationsApi as api, type AlertItem } from './services/notifications'

type Batch = { items: AlertItem[]; summary: number; muted?: boolean }

export function useNotifications(token: string | undefined, expired: () => void) {
  const [unread, setUnread] = useState(0)
  const [batch, setBatch] = useState<Batch>({ items: [], summary: 0 })
  const [revision, setRevision] = useState(0)
  const lastUnread = useRef<number | undefined>(undefined)
  const poll = useRef<() => void>(() => {})
  const confirm = useRef<(ids: string[]) => void>(() => {})
  const shown = useCallback((ids: string[]) => confirm.current(ids), [])
  const refresh = useCallback(() => poll.current(), [])

  useEffect(() => {
    setUnread(0)
    setBatch({ items: [], summary: 0 })
    if (!token) return
    const controller = new AbortController()
    const { signal } = controller
    let busy = false
    let queued = false
    let remaining = 0
    const presented = new Set<string>()
    const failed = new Set<string>()
    lastUnread.current = undefined

    function handleError(error: unknown) {
      if (!signal.aborted && error instanceof ApiError && error.status === 401) expired()
    }

    confirm.current = ids => {
      const fresh = ids.filter(id => !presented.has(id) || failed.has(id))
      if (!fresh.length || signal.aborted || document.hidden) return
      fresh.forEach(id => presented.add(id))
      fresh.forEach(id => failed.delete(id))
      api.shown(token, fresh, signal).catch(error => {
        fresh.forEach(id => failed.add(id))
        handleError(error)
      })
    }

    async function load(force = false) {
      if (document.hidden || signal.aborted || !token) return
      if (busy) {
        queued ||= force
        return
      }
      busy = true
      try {
        const result = await api.pending(token, signal)
        if (signal.aborted || queued) return
        const rows = result.notificacoes ?? []
        const total = result.totalPendentes ?? rows.length
        const count = result.totalNaoLidas ?? 0
        if (lastUnread.current !== undefined && lastUnread.current !== count) setRevision(value => value + 1)
        lastUnread.current = count
        setUnread(count)
        // A sequência de lotes da mesma consulta usa um único resumo.
        const continuation = remaining > 0 && total <= remaining
        remaining = Math.max(0, total - rows.length)
        const ids = new Set(rows.flatMap(row => row.idNotificacao ? [row.idNotificacao] : []))
        for (const id of presented) {
          if (!ids.has(id)) {
            presented.delete(id)
            failed.delete(id)
          }
        }
        confirm.current([...failed].filter(id => ids.has(id)))
        const incoming = rows.filter(row => !row.idNotificacao || !presented.has(row.idNotificacao))
        setBatch(previous => {
          if (!result.totalNaoLidas && !total) return { items: [], summary: 0 }
          if (!incoming.length) return previous.summary > count ? { ...previous, summary: count } : previous
          if (continuation) return { items: incoming, summary: Math.min(count, previous.summary || total), muted: previous.muted || !previous.summary }
          const retained = previous.muted ? [] : previous.items.filter(row => row.idNotificacao && !ids.has(row.idNotificacao))
          const items = [...retained, ...incoming]
          const size = Math.max(total, items.length)
          return { items, summary: size > 3 ? size : 0 }
        })
      } catch (error) {
        handleError(error)
      } finally {
        busy = false
        if (queued) {
          queued = false
          void load()
        }
      }
    }

    poll.current = () => void load(true)
    const timer = window.setInterval(() => void load(), 60000)
    document.addEventListener('visibilitychange', poll.current)
    queueMicrotask(() => void load())
    return () => {
      controller.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', poll.current)
      poll.current = () => {}
      confirm.current = () => {}
    }
  }, [token, expired])

  const read = useCallback((id: string | null, active = false) => {
    if (!id) setUnread(0)
    else if (active) setUnread(value => Math.max(0, value - 1))
    lastUnread.current = undefined
    setRevision(value => value + 1)
    setBatch(old => id ? { ...old, items: old.items.filter(item => item.idNotificacao !== id) } : { items: [], summary: 0 })
    refresh()
  }, [refresh])

  function changed(id?: string) {
    if (id) setBatch(old => ({ ...old, items: old.items.filter(item => item.idOrigem !== id) }))
    refresh()
  }

  function dismiss(item?: AlertItem) {
    setBatch(old => item ? { ...old, items: old.items.filter(row => row !== item) } : { ...old, muted: true })
  }

  return { unread, batch, shown, read, changed, revision, dismiss }
}
