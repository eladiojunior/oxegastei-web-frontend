import { request } from './api'

export type DomainResource = 'naturezas' | 'formas'
export type EntryType = 1 | 2
export type DomainStatus = 1 | 2

export type DomainValues = {
  name: string
  type: EntryType
  description: string
  status: DomainStatus
}

export type DomainItem = DomainValues & { id: string }

type NaturezaDto = {
  idNaturezaConta: string
  nomeNaturezaConta: string
  codigoTipoLancamentoConta: EntryType
  descricaoNaturezaConta: string | null
  codigoTipoSituacaoNaturezaConta: DomainStatus
}

type FormaDto = {
  idFormaLancamento: string
  nomeFormaLancamento: string
  codigoLancamentoConta: EntryType
  codigoSituacaoFormaLancamento: DomainStatus
}

const paths = {
  naturezas: '/natureza-conta',
  formas: '/formas-lancamento',
}

function fromNatureza(dto: NaturezaDto): DomainItem {
  return {
    id: dto.idNaturezaConta,
    name: dto.nomeNaturezaConta,
    type: dto.codigoTipoLancamentoConta,
    description: dto.descricaoNaturezaConta ?? '',
    status: dto.codigoTipoSituacaoNaturezaConta,
  }
}

function fromForma(dto: FormaDto): DomainItem {
  return {
    id: dto.idFormaLancamento,
    name: dto.nomeFormaLancamento,
    type: dto.codigoLancamentoConta,
    description: '',
    status: dto.codigoSituacaoFormaLancamento,
  }
}

export const domainApi = {
  async list(resource: DomainResource, token: string, signal?: AbortSignal): Promise<DomainItem[]> {
    const path = paths[resource]
    if (resource === 'naturezas') {
      const items = await request<NaturezaDto[]>(path, { token, signal })
      return items.map(fromNatureza)
    }
    const items = await request<FormaDto[]>(path, { token, signal })
    return items.map(fromForma)
  },

  async save(resource: DomainResource, token: string, values: DomainValues, id?: string): Promise<void> {
    const path = id === undefined ? paths[resource] : `${paths[resource]}/${encodeURIComponent(id)}`
    const body = resource === 'naturezas'
      ? {
          nomeNaturezaConta: values.name,
          descricaoNaturezaConta: values.description,
          codigoTipoLancamentoConta: values.type,
        }
      : {
          nomeFormaLancamento: values.name,
          codigoLancamentoConta: values.type,
          codigoSituacaoFormaLancamento: values.status,
        }

    await request(path, { token, method: id === undefined ? 'POST' : 'PUT', body })
  },

  remove(resource: DomainResource, token: string, id: string) {
    return request<void>(`${paths[resource]}/${encodeURIComponent(id)}`, { token, method: 'DELETE' })
  },
}
