import { useEffect, useRef, useState } from 'react'
import { Copy, Crown, Fish, Gamepad2, Heart, Milk, PawPrint, RotateCcw, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { createPixPayload } from './pix'
import { currency } from './money'
import MoneyInput from './MoneyInput'
import SnackGame, { Kitten, goal } from './SnackGame'
import './support.css'

const recipient = 'Eladio Lima Magalhaes Junior'
const city = 'Brasília'
const key = 'eladiojunior@gmail.com'
const tiers = [
  [5, 'Um petisco', Fish],
  [10, 'Um agrado', Milk],
  [25, 'Amigo do gatinho', PawPrint],
  [50, 'Padrinho do gatinho', Heart],
  [100, 'Apoiador especial', Crown],
  [0, 'Outro valor', Heart],
] as const

export default function Support() {
  const [screen, setScreen] = useState<'game' | 'support' | 'won' | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const node = dialog.current
    if (!node || !screen) return
    if (!node.open) node.showModal()
    node.scrollTop = 0
    if (screen === 'game') node.querySelector<HTMLButtonElement>('.snack-stage')?.focus()
    else heading.current?.focus({ preventScroll: true })
  }, [screen])

  return (
    <section className="panel support" aria-label="Programa de apoiadores">
      <svg viewBox="-25 -10 118 98" width="84" aria-hidden="true"><Kitten /></svg>
      <div>
        <h2>Ajude a alimentar o gatinho!</h2>
        <p>Jogue uma rodada ou apoie o Oxe, Gastei! com um PIX voluntário.</p>
      </div>
      <div className="support-actions">
        <button className="primary-button" type="button" aria-haspopup="dialog" onClick={() => setScreen('game')}>
          <Gamepad2 size={18} /> Jogar
        </button>
        <button className="cancel-button" type="button" aria-haspopup="dialog" onClick={() => setScreen('support')}>Apoiar via PIX</button>
      </div>
      {screen && (
        <dialog className="modal domain-dialog support-dialog" ref={dialog} aria-labelledby="support-title" onClose={() => setScreen(null)}>
          <div className="modal-heading">
            <h2 ref={heading} tabIndex={-1} id="support-title">
              {screen === 'game' ? 'Pula, gatinho!' : screen === 'won' ? 'Oxe, que gatinho satisfeito!' : 'Ajude a alimentar o gatinho!'}
            </h2>
            <button type="button" className="icon-button" aria-label="Fechar" onClick={() => dialog.current?.close()}><X size={20} /></button>
          </div>
          {screen === 'game' ? (
            <SnackGame onWin={() => setScreen('won')} />
          ) : (
            <>
              {screen === 'won' && <div className="support-win">
                <strong>{goal} de {goal} petiscos!</strong>
                <button type="button" onClick={() => setScreen('game')}><RotateCcw size={16} /> Jogar de novo</button>
              </div>}
              <p>O Oxe, Gastei! é gratuito e queremos mantê-lo assim. Que tal ajudar a manter nosso gatinho trabalhando?</p>
              <p>O apoio é voluntário, por PIX e sem assinatura.</p>
              <Donation />
              <button type="button" className="support-skip" onClick={() => dialog.current?.close()}>Agora não</button>
            </>
          )}
        </dialog>
      )}
    </section>
  )
}

function Donation() {
  const [choice, setChoice] = useState<number>()
  const [custom, setCustom] = useState(NaN)
  const [feedback, setFeedback] = useState<{ value: string; success: boolean }>()
  const payment = useRef<HTMLDivElement>(null)
  const amount = choice === 0 ? custom : choice ?? 0
  const valid = Number.isFinite(amount) && amount > 0 && amount < 1e10
  const payload = valid ? createPixPayload({ key, recipient, city, amount }) : ''

  useEffect(() => {
    if (choice) payment.current?.scrollIntoView({ block: 'nearest' })
  }, [choice])

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setFeedback({ value, success: true })
    } catch {
      setFeedback({ value, success: false })
    }
  }

  return (
    <>
      <fieldset className="domain-fields">
        <legend>Escolha quanto quer doar</legend>
        <div className="support-tiers">
          {tiers.map(([price, title, Icon]) => (
            <button type="button" key={price} aria-pressed={choice === price} onClick={() => {
              setChoice(price)
              setFeedback(undefined)
            }}>
              <Icon size={18} aria-hidden="true" />
              <strong>{price ? `R$ ${price}` : 'Livre'}</strong>
              <span>{title}</span>
            </button>
          ))}
        </div>
        {choice === 0 && <label className="form-field">Valor do apoio (R$)
          <MoneyInput autoFocus amount={Number.isFinite(custom) ? custom : undefined}
            onAmountChange={value => { setCustom(value); setFeedback(undefined) }} />
          {!valid && <span>{custom >= 1e10 ? 'Valor acima do limite do código PIX.' : 'Digite um valor maior que zero, com até duas casas decimais.'}</span>}
        </label>}
      </fieldset>
      {payload && <div className="support-pix" ref={payment}>
        <QRCodeSVG value={payload} size={192} level="M" marginSize={4} title={`PIX de ${currency.format(amount)}`} />
        <div>
          <strong aria-live="polite">PIX de {currency.format(amount)}</strong>
          <p>Confira o beneficiário no app do banco antes de confirmar.</p>
          <p>{recipient} · {city}</p>
          <button className="primary-button" type="button" onClick={() => void copy(payload)}><Copy size={16} /> Copiar código PIX</button>
          <output>{feedback?.value === payload && (feedback.success ? 'Código PIX copiado.' : 'Selecione e copie o código abaixo.')}</output>
          {feedback?.value === payload && !feedback.success &&
            <textarea aria-label="PIX copia e cola" readOnly value={payload} onFocus={event => event.target.select()} rows={2} />}
        </div>
      </div>}
      <div className="support-key">
        <span>{key}</span>
        <button type="button" onClick={() => void copy(key)}>Copiar chave</button>
      </div>
      <output>{feedback?.value === key && (feedback.success ? 'Chave PIX copiada.' : 'Selecione e copie o e-mail acima.')}</output>
    </>
  )
}
