import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { ApiError } from './services/api'
import { domainApi, type DomainItem, type DomainResource, type DomainValues, type EntryType } from './services/domain'

export const domainTitles = {
  naturezas: 'Naturezas da conta',
  formas: 'Formas de lançamento',
}

const domainCopy = {
  naturezas: {
    description: 'Organize suas receitas e despesas em categorias.',
    newLabel: 'Nova natureza',
    editLabel: 'Editar natureza',
    empty: 'Nenhuma natureza ativa cadastrada.',
  },
  formas: {
    description: 'Defina como você paga e recebe, como Pix ou dinheiro.',
    newLabel: 'Nova forma',
    editLabel: 'Editar forma',
    empty: 'Nenhuma forma de lançamento cadastrada.',
  },
}

type DialogAction =
  | { type: 'edit'; item?: DomainItem }
  | { type: 'remove'; item: DomainItem }

type DomainPageProps = {
  resource: DomainResource
  token: string
  onSessionExpired: () => void
}

const typeOptions = [
  { value: 'all', label: 'Todos' },
  { value: 1, label: 'Despesa' },
  { value: 2, label: 'Receita' },
] as const

function searchText(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

export default function DomainPage({ resource, token, onSessionExpired }: DomainPageProps) {
  const [items, setItems] = useState<DomainItem[]>([])
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<EntryType | 'all'>('all')
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [loadVersion, setLoadVersion] = useState(0)
  const [dialog, setDialog] = useState<DialogAction | null>(null)
  const [feedback, setFeedback] = useState('')
  const copy = domainCopy[resource]

  useEffect(() => {
    const controller = new AbortController()
    domainApi.list(resource, token, controller.signal)
      .then(records => {
        if (controller.signal.aborted) return
        setItems([...records].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')))
        setLoading(false)
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        if (cause instanceof ApiError && cause.status === 401) {
          onSessionExpired()
          return
        }
        setListError(cause instanceof ApiError ? cause.message : 'Não foi possível carregar os cadastros.')
        setLoading(false)
      })
    return () => controller.abort()
  }, [resource, token, loadVersion, onSessionExpired])

  function reload() {
    setLoading(true)
    setListError('')
    setLoadVersion(version => version + 1)
  }

  function onSaved(message: string) {
    setDialog(null)
    setFeedback(message)
    reload()
  }

  function openDialog(action: DialogAction) {
    setFeedback('')
    setDialog(action)
  }

  const term = searchText(query)
  const filteredItems = items.filter(item =>
    (typeFilter === 'all' || item.type === typeFilter)
    && searchText(`${item.name} ${item.description}`).includes(term),
  )

  return (
    <div className="page-wrap domain-page">
      <header className="domain-header">
        <div>
          <h1>{domainTitles[resource]}</h1>
          <p>{copy.description}</p>
        </div>
        <button className="primary-button" type="button" onClick={() => openDialog({ type: 'edit' })}>
          <Plus size={18} aria-hidden="true" /> {copy.newLabel}
        </button>
      </header>

      <div className="domain-feedback" role="status">{feedback}</div>

      <section className="panel domain-panel" aria-label={domainTitles[resource]} aria-busy={loading}>
        <div className="domain-toolbar">
          <label className="domain-search">
            <Search size={18} aria-hidden="true" />
            <input type="search" aria-label="Buscar cadastro" placeholder="Buscar cadastro" value={query} onChange={event => setQuery(event.target.value)} />
          </label>
          <div className="domain-type-filter" role="group" aria-label="Filtrar por tipo de lançamento">
            {typeOptions.map(({ value, label }) => (
              <button type="button" key={value} aria-pressed={typeFilter === value} onClick={() => setTypeFilter(value)}>
                {label}
              </button>
            ))}
          </div>
          {resource === 'naturezas' && <span className="domain-list-note">Naturezas ativas</span>}
        </div>

        {loading ? <p className="domain-list-state" role="status">Carregando cadastros…</p> : listError ? (
          <div className="domain-list-state">
            <p role="alert">{listError}</p>
            <button className="cancel-button" type="button" onClick={reload}>Tentar novamente</button>
          </div>
        ) : filteredItems.length === 0 ? (
          <p className="domain-list-state" role="status">
            {term || typeFilter !== 'all' ? 'Nenhum cadastro corresponde aos filtros.' : copy.empty}
          </p>
        ) : (
          <ul className="domain-list">
            {filteredItems.map(item => (
              <li className="domain-row" key={item.id}>
                <div className="domain-item">
                  <strong>{item.name}</strong>
                  {item.description && <p>{item.description}</p>}
                  <div className="domain-tags">
                    <span className={`domain-tag ${item.type === 2 ? 'domain-tag-income' : 'domain-tag-expense'}`}>
                      {item.type === 2 ? 'Receita' : 'Despesa'}
                    </span>
                    {resource === 'formas' && (
                      <span className={`domain-tag ${item.status === 1 ? 'domain-tag-income' : ''}`}>
                        {item.status === 1 ? 'Ativa' : 'Inativa'}
                      </span>
                    )}
                  </div>
                </div>
                <div className="domain-row-actions">
                  <button className="cancel-button" type="button" aria-label={`Editar ${item.name}`} onClick={() => openDialog({ type: 'edit', item })}>
                    <Pencil size={16} aria-hidden="true" /> Editar
                  </button>
                  <button className="cancel-button domain-remove" type="button" aria-label={`Excluir ${item.name}`} onClick={() => openDialog({ type: 'remove', item })}>
                    <Trash2 size={16} aria-hidden="true" /> Excluir
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {dialog && (
        <DomainDialog
          action={dialog}
          resource={resource}
          token={token}
          onClose={() => setDialog(null)}
          onSaved={onSaved}
          onSessionExpired={onSessionExpired}
        />
      )}
    </div>
  )
}

type DomainDialogProps = DomainPageProps & {
  action: DialogAction
  onClose: () => void
  onSaved: (message: string) => void
}

function DomainDialog({ action, resource, token, onClose, onSaved, onSessionExpired }: DomainDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const { item } = action
  const isRemove = action.type === 'remove'
  const copy = domainCopy[resource]
  const title = isRemove ? 'Excluir cadastro?' : item ? copy.editLabel : copy.newLabel

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return

    const formData = new FormData(event.currentTarget)
    const values: DomainValues = {
      name: String(formData.get('name') ?? '').trim(),
      type: formData.get('type') === '2' ? 2 : 1,
      description: String(formData.get('description') ?? '').trim(),
      status: formData.get('status') === '2' ? 2 : 1,
    }

    if (action.type === 'edit' && (!values.name || (resource === 'naturezas' && !values.description))) {
      setError(resource === 'naturezas' ? 'Preencha o nome e a descrição.' : 'Preencha o nome.')
      return
    }

    setPending(true)
    setError('')
    try {
      if (action.type === 'remove') {
        await domainApi.remove(resource, token, action.item.id)
        onSaved('Cadastro excluído ou inativado.')
      } else {
        await domainApi.save(resource, token, values, item?.id)
        onSaved(item ? 'Alterações salvas.' : 'Cadastro criado.')
      }
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) {
        onSessionExpired()
        return
      }
      setError(cause instanceof ApiError ? cause.message : 'Não foi possível concluir a operação. Tente novamente.')
      setPending(false)
    }
  }

  return (
    <dialog
      className="modal domain-dialog"
      ref={dialogRef}
      aria-labelledby="domain-dialog-title"
      onCancel={event => { event.preventDefault(); if (!pending) onClose() }}
    >
      <div className="modal-heading">
        <h2 id="domain-dialog-title">{title}</h2>
        <button className="icon-button" type="button" aria-label="Fechar" onClick={onClose} disabled={pending}><X size={20} /></button>
      </div>
      <form onSubmit={submit} aria-busy={pending}>
        {isRemove ? (
          <p className="modal-description">Você vai excluir <strong>{item?.name}</strong>. Se houver lançamentos vinculados, o cadastro será inativado para preservar o histórico.</p>
        ) : (
          <fieldset className="domain-fields" disabled={pending}>
            <label className="form-field">Nome<input name="name" required defaultValue={item?.name} /></label>
            <label className="form-field">
              Tipo de lançamento
              <select name="type" defaultValue={item?.type ?? 1}>
                <option value={1}>Despesa</option>
                <option value={2}>Receita</option>
              </select>
            </label>
            {resource === 'naturezas' && (
              <label className="form-field">Descrição<textarea name="description" rows={3} required defaultValue={item?.description} /></label>
            )}
            {resource === 'formas' && item && (
              <label className="form-field">
                Situação
                <select name="status" defaultValue={item.status}>
                  <option value={1}>Ativa</option>
                  <option value={2}>Inativa</option>
                </select>
              </label>
            )}
          </fieldset>
        )}
        {error && <p className="auth-error domain-form-error" role="alert">{error}</p>}
        <div className="modal-actions">
          <button className="cancel-button" type="button" onClick={onClose} disabled={pending}>Cancelar</button>
          <button className={`primary-button ${isRemove ? 'domain-danger' : ''}`} type="submit" disabled={pending}>
            {pending ? 'Aguarde…' : isRemove ? 'Confirmar exclusão' : 'Salvar'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
