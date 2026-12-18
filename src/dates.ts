export function localDate(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, '0')).join('-')
}

export function monthDate(period: string, offset = 0, day = 1) {
  const [year, month] = period.split('-').map(Number)
  const lastDay = new Date(year, month + offset, 0).getDate()
  return new Date(year, month - 1 + offset, Math.min(day, lastDay))
}

export function shiftMonth(period: string, offset: number) {
  return localDate(monthDate(period, offset)).slice(0, 7)
}

export function formatDate(date: string) {
  return date.split('-').reverse().join('/')
}

export function parseDate(value: string) {
  const parts = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
  if (!parts) return undefined
  const [, day, month, year] = parts
  const date = new Date(0)
  date.setUTCFullYear(Number(year), Number(month) - 1, Number(day))
  if (Number(year) === 0 || date.getUTCFullYear() !== Number(year)
    || date.getUTCMonth() + 1 !== Number(month) || date.getUTCDate() !== Number(day)) return undefined
  return `${year}-${month}-${day}`
}
