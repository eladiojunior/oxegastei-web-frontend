import type { ComponentPropsWithoutRef } from 'react'
import { amountFrom, formatAmount } from './money'

type MoneyInputProps = Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'inputMode' | 'value' | 'defaultValue' | 'onChange' | 'onBlur'> & {
  amount?: number
  onAmountChange?: (amount: number) => void
}

export default function MoneyInput({ amount, onAmountChange, ...props }: MoneyInputProps) {
  return (
    <input
      {...props}
      type="text"
      inputMode="decimal"
      placeholder="0,00"
      defaultValue={amount === undefined ? '' : formatAmount(amount)}
      onChange={({ currentTarget }) => {
        const next = amountFrom(currentTarget.value)
        currentTarget.setCustomValidity(currentTarget.value.trim() && !Number.isFinite(next)
          ? 'Informe um valor como 1.234,56, com até duas casas decimais.'
          : '')
        onAmountChange?.(next)
      }}
      onBlur={({ currentTarget }) => {
        const next = amountFrom(currentTarget.value)
        if (Number.isFinite(next)) currentTarget.value = formatAmount(next)
      }}
    />
  )
}
