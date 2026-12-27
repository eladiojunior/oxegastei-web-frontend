import { request } from './api'
import { localDate, monthDate } from '../dates'
import { bankingApi } from './banking'
import type { EntryType } from './domain'

export type Frequency = 'mensais' | 'fixas'

export type Movement = {
  id: string
  description: string
  value: number
  natureId: string
  formId?: string | null
  date?: string
  day?: number
  note?: string
  linkId?: string | null
  fixedId?: string | null
  settled?: boolean
  settledDate?: string
  settledValue?: number
  recordedAt?: string
  projected?: boolean
}

type MovementValues = Omit<Movement, 'id' | 'fixedId' | 'settled' | 'settledDate' | 'settledValue' | 'recordedAt' | 'projected'> & {
  installments?: number
  fixedId?: string
}

type MonthlyExpense = {
  idDespesaMensal: string
  idDespesaFixa?: string
  descricaoDespesa: string
  valorDespesa: number
  idNaturezaContaDespesa: string
  idFormaLancamento: string | null
  codigoVinculoFormaLiquidacao: string | null
  dataVencimentoDespesa: string
  textoObservacaoDespesa?: string
  hasDespesaLiquidada: boolean
  dataLiquidacao?: string | null
  valorTotalLiquidacaoDespesa?: number
  dataHoraRegistroDespesa?: string
}

type MonthlyIncome = {
  idReceitaMensal: string
  idReceitaFixa?: string
  textoDescricaoReceita: string
  valorReceita: number
  idNaturezaContaReceita: string
  idFormaLancamento: string | null
  dataRecebimentoReceita: string
  isReceitaLiquidada: boolean
  dataLiquidacao?: string | null
  valorTotalLiquidacaoReceita?: number
  dataHoraRegistroReceita?: string
}

type FixedExpense = {
  idDespesaFixa: string
  descricaoDespesaFixa: string
  valorDespesaFixa: number
  idNaturezaContaDespesaFixa: string
  idFormaLancamento: string | null
  diaVencimentoDespesaFixa: number
}

type FixedIncome = {
  idReceitaFixa: string
  descricaoReceitaFixa: string
  valorReceitaFixa: number
  idNaturezaContaReceitaFixa: string
  diaRecebimentoReceitaFixa: number
}

export type Reversal = {
  dataLiquidacao?: string | null
  dataHoraEstorno: string
  dataHoraLiquidacao: string
  valorTotalLiquidacao: number
  valorDescontoLiquidacao?: number
  valorMultaJurosLiquidacao?: number
}

type Settlement = {
  date: string
  formId: string
  linkId: string | null
  amount: number
  discount: number
  interest: number
}

type MonthlyCreation = {
  firstId?: string
  firstValue: number
  created: number
  failure?: unknown
}

function pathFor(type: EntryType, frequency: Frequency, id?: string) {
  const collection = `/${type === 1 ? 'despesas' : 'receitas'}/${frequency}`
  return id ? `${collection}/${encodeURIComponent(id)}` : collection
}

function sortableDate(value?: string | null) {
  if (!value) return undefined
  const parts = /^(\d{2})\/(\d{2})\/(\d{4})(?: (\d{2}:\d{2}:\d{2}))?$/.exec(value)
  return parts ? `${parts[3]}-${parts[2]}-${parts[1]}${parts[4] ? `T${parts[4]}` : ''}` : value
}

function movementBody(type: EntryType, frequency: Frequency, values: MovementValues, existing?: Movement) {
  const { description, value, date, day, note, installments, fixedId, linkId } = values
  // O PUT aceita omitir referências que não mudaram, inclusive cadastros antigos inativos.
  const natureId = existing?.natureId === values.natureId ? undefined : values.natureId
  const formId = existing?.formId === values.formId ? undefined : values.formId

  if (frequency === 'fixas') {
    return type === 1 ? {
      descricaoDespesaFixa: description, valorDespesaFixa: value, diaVencimentoDespesaFixa: day,
      idNaturezaContaDespesaFixa: natureId, idFormaLancamento: formId,
    } : {
      descricaoReceitaFixa: description, valorReceitaFixa: value, diaRecebimentoReceitaFixa: day,
      idNaturezaContaReceitaFixa: natureId,
    }
  }

  return type === 1 ? {
    descricaoDespesa: description, valorDespesa: value, dataVencimentoDespesa: date,
    idNaturezaContaDespesa: natureId, idFormaLancamento: formId, textoObservacaoDespesa: note,
    codigoVinculoFormaLiquidacao: linkId, idDespesaFixa: fixedId, numeroParcelas: installments,
  } : {
    textoDescricaoReceita: description, valorReceita: value, dataRecebimentoReceita: date,
    idNaturezaContaReceita: natureId, idFormaLancamento: formId, idReceitaFixa: fixedId,
  }
}

export const movementsApi = {
  async list(type: EntryType, frequency: Frequency, period: string, token: string, signal?: AbortSignal): Promise<Movement[]> {
    const [year, month] = period.split('-')
    const query = frequency === 'mensais' ? `?ano=${year}&mes=${Number(month)}` : ''
    const path = pathFor(type, frequency) + query
    const options = { token, signal }

    if (frequency === 'fixas') {
      if (type === 1) {
        return (await request<FixedExpense[]>(path, options)).map(row => ({
          id: row.idDespesaFixa, description: row.descricaoDespesaFixa, value: row.valorDespesaFixa,
          natureId: row.idNaturezaContaDespesaFixa, formId: row.idFormaLancamento, day: row.diaVencimentoDespesaFixa,
        }))
      }
      return (await request<FixedIncome[]>(path, options)).map(row => ({
        id: row.idReceitaFixa, description: row.descricaoReceitaFixa, value: row.valorReceitaFixa,
        natureId: row.idNaturezaContaReceitaFixa, day: row.diaRecebimentoReceitaFixa,
      }))
    }

    if (type === 1) {
      return (await request<MonthlyExpense[]>(path, options)).map(row => ({
        id: row.idDespesaMensal, description: row.descricaoDespesa, value: row.valorDespesa,
        natureId: row.idNaturezaContaDespesa, formId: row.idFormaLancamento, linkId: row.codigoVinculoFormaLiquidacao, fixedId: row.idDespesaFixa,
        date: sortableDate(row.dataVencimentoDespesa)?.slice(0, 10), note: row.textoObservacaoDespesa, settled: row.hasDespesaLiquidada,
        settledValue: row.valorTotalLiquidacaoDespesa, settledDate: row.dataLiquidacao ?? undefined,
        recordedAt: sortableDate(row.dataHoraRegistroDespesa),
      }))
    }
    return (await request<MonthlyIncome[]>(path, options)).map(row => ({
      id: row.idReceitaMensal, description: row.textoDescricaoReceita, value: row.valorReceita,
      natureId: row.idNaturezaContaReceita, formId: row.idFormaLancamento, fixedId: row.idReceitaFixa, date: sortableDate(row.dataRecebimentoReceita)?.slice(0, 10),
      settled: row.isReceitaLiquidada, settledValue: row.valorTotalLiquidacaoReceita, settledDate: row.dataLiquidacao ?? undefined,
      recordedAt: sortableDate(row.dataHoraRegistroReceita),
    }))
  },

  save(type: EntryType, frequency: Frequency, token: string, values: MovementValues, existing?: Movement) {
    const path = pathFor(type, frequency, existing?.id)
    const query = existing && frequency === 'fixas' ? `?hasGravarHistorico=${existing.value !== values.value}` : ''
    return request(path + query, { token, method: existing ? 'PUT' : 'POST', body: movementBody(type, frequency, values, existing) })
  },

  async createMonthly(type: EntryType, token: string, values: MovementValues & { date: string; installments: number }): Promise<MonthlyCreation> {
    const path = pathFor(type, 'mensais')
    if (type === 1) {
      const rows = await request<MonthlyExpense[]>(path, { token, method: 'POST', body: movementBody(type, 'mensais', values) })
      return { firstId: rows[0]?.idDespesaMensal, firstValue: rows[0]?.valorDespesa ?? values.value, created: rows.length }
    }

    const { installments, date } = values
    const [year, month, day] = date.split('-')
    const cents = Math.round(values.value * 100)
    const installmentCents = Math.floor(cents / installments)
    const result: MonthlyCreation = { firstValue: values.value, created: 0 }
    for (let index = 0; index < installments; index++) {
      const last = index === installments - 1
      const value = (installmentCents + (last ? cents % installments : 0)) / 100
      const body = movementBody(type, 'mensais', {
        ...values,
        value,
        description: installments === 1 ? values.description : `${values.description} (${index + 1}/${installments})`,
        date: localDate(monthDate(`${year}-${month}`, index, Number(day))),
      })

      try {
        const row = await request<MonthlyIncome>(path, { token, method: 'POST', body })
        if (index === 0) {
          result.firstId = row?.idReceitaMensal
          result.firstValue = row?.valorReceita ?? value
        }
        result.created++
      } catch (failure) {
        if (!result.created) throw failure
        return { ...result, failure }
      }
    }
    return result
  },

  remove(type: EntryType, frequency: Frequency, token: string, id: string) {
    return request(pathFor(type, frequency, id), { token, method: 'DELETE' })
  },

  settle(type: EntryType, token: string, id: string, values: Settlement) {
    const body = type === 1 ? {
      idFormaLancamento: values.formId, codigoVinculoFormaLiquidacao: values.linkId,
      valorDesconto: values.discount, valorMultaJuros: values.interest,
    } : { idFormaLancamento: values.formId, valorTotal: values.amount }

    return request(`${pathFor(type, 'mensais', id)}/liquidar`, {
      token, method: 'POST', body: { ...body, dataLiquidacao: values.date },
    })
  },

  reverse(type: EntryType, token: string, id: string) {
    return request(`${pathFor(type, 'mensais', id)}/estornar`, { token, method: 'POST' })
  },

  history(type: EntryType, token: string, id: string, signal: AbortSignal) {
    return request<Reversal[]>(`${pathFor(type, 'mensais', id)}/historico-estornos`, { token, signal })
  },

  async links(token: string, signal: AbortSignal) {
    const [accounts, cards] = await Promise.all([
      bankingApi.listAccounts(token, signal),
      bankingApi.listCards(token, signal),
    ])
    return [
      ...accounts.map(row => ({ id: row.idContaCorrente, name: `Conta · ${row.nomeBanco} ${row.numeroContaCorrente}` })),
      ...cards.map(row => ({ id: row.idCartaoCredito, name: `Cartão · ${row.nomeCartaoCredito}` })),
    ]
  },
}
