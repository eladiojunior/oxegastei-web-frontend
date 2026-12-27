import { request } from './api'

export type SearchFilters = {
  termo?: string
  tipo?: 'DESPESA' | 'RECEITA'
  situacao?: 'PENDENTE' | 'LIQUIDADO' | 'VENCIDO'
  dataInicial?: string
  dataFinal?: string
  valor?: number
}

export type SearchItem = {
  idLancamento: string
  tipo: 'DESPESA' | 'RECEITA'
  descricao: string | null
  nomeNatureza: string | null
  dataReferencia: string | null
  valor: number
  liquidado: boolean
  valorLiquidado: number | null
  vencido: boolean
}

export type SearchPage = {
  pagina: number
  limite: number
  temProximaPagina: boolean
  totalRegistros: number
  totais: {
    despesasLancadas: number
    despesasPagas: number
    receitasLancadas: number
    receitasRecebidas: number
  }
  lancamentos: SearchItem[]
}

export const searchApi = {
  movements: (token: string, filters: SearchFilters, pagina: number, signal: AbortSignal) =>
    request<SearchPage>('/busca/lancamentos', {
      method: 'POST', token, signal, body: { ...filters, pagina, limite: 20 },
    }),
}
