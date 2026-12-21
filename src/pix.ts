function field(id: string, value: string) {
  const length = new TextEncoder().encode(value).length
  if (length > 99) throw new Error(`Campo PIX ${id} excede o limite.`)
  return `${id}${String(length).padStart(2, '0')}${value}`
}

function crc16(payload: string) {
  let crc = 0xffff
  for (const byte of new TextEncoder().encode(payload)) {
    crc ^= byte << 8
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1
      crc &= 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

function normalizePixText(value: string, limit: number) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase().slice(0, limit)
}

export function createPixPayload({ key, amount, recipient, city }: {
  key: string
  amount: number
  recipient: string
  city: string
}) {
  const merchantAccount = field('00', 'br.gov.bcb.pix') + field('01', key)
  const fields = [
    field('00', '01'),
    field('01', '11'),
    field('26', merchantAccount),
    field('52', '0000'),
    field('53', '986'),
    field('54', amount.toFixed(2)),
    field('58', 'BR'),
    field('59', normalizePixText(recipient, 25)),
    field('60', normalizePixText(city, 15)),
    field('62', field('05', '***')),
    '6304',
  ].join('')
  return fields + crc16(fields)
}
