export const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function formatAmount(amount: number) {
  return decimal.format(amount)
}

export function amountFrom(value: FormDataEntryValue | null) {
  const text = String(value ?? '').trim().replace(/^R\$\s*/, '')
  const parts = /^(\d{1,3}(?:\.\d{3})+),(\d{0,2})$/.exec(text)
    ?? /^(\d+)(?:,(\d{0,2}))?$/.exec(text)
    ?? /^(\d*)[,.](\d{1,2})$/.exec(text)
  if (!parts) return NaN

  const cents = Number(parts[1].replace(/\./g, '') + (parts[2] ?? '').padEnd(2, '0'))
  const amount = cents / 100
  return Number.isSafeInteger(cents) && Math.round(amount * 100) === cents ? amount : NaN
}
