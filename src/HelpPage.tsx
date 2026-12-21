import { useState } from 'react'
import { Check, Copy, HeartHandshake } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { createPixPayload } from './pix'
import './help.css'

const pixKey = 'eladiojunior@gmail.com'
const pixRecipient = 'Eladio Lima Magalhaes Junior'
const pixCity = 'Brasília'
const pixPayload = createPixPayload({
  key: pixKey,
  amount: 50,
  recipient: pixRecipient,
  city: pixCity,
})

export default function HelpPage() {
  const [copyMessage, setCopyMessage] = useState('')

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopyMessage(`${label} copiado.`)
    } catch {
      setCopyMessage('Não foi possível copiar automaticamente. Selecione e copie o texto exibido.')
    }
  }

  return (
    <div className="page-wrap domain-page help-page">
      <header className="domain-header">
        <div><h1>Ajuda</h1><p>Conheça o produto e veja como começar.</p></div>
      </header>

      <section className="panel help-intro" aria-labelledby="help-intro-title">
        <h2 id="help-intro-title">Oxe, Gastei! deixa seu dinheiro mais fácil de acompanhar.</h2>
        <p>Registre receitas e despesas, acompanhe o que já foi pago e veja os compromissos recorrentes que vêm pela frente.</p>
      </section>

      <section className="panel help-panel" aria-labelledby="help-start-title">
        <h2 id="help-start-title">Por onde começar</h2>
        <ol className="help-steps">
          <li><div><strong>Confira seus cadastros</strong><p>Naturezas e formas de lançamento iniciais já estão disponíveis. Você pode ajustá-las em <em>Cadastros</em>.</p></div></li>
          <li><div><strong>Registre receitas e despesas</strong><p>Use <em>Lançamentos</em> para incluir algo do mês ou cadastrar uma conta recorrente. Em uma despesa parcelada, informe o total da compra ou o valor de cada parcela.</p></div></li>
          <li><div><strong>Acompanhe o mês</strong><p>A <em>Visão geral</em> mostra lançamentos, pagamentos e compromissos recorrentes previstos nos próximos meses.</p></div></li>
        </ol>
      </section>

      <section className="panel help-panel" aria-labelledby="help-faq-title">
        <h2 id="help-faq-title">Dúvidas frequentes</h2>
        <div className="help-faq">
          <details>
            <summary>Qual a diferença entre lançamento mensal e fixo?</summary>
            <p>O lançamento mensal representa uma receita ou despesa de um mês específico. O cadastro fixo serve como referência para compromissos recorrentes e pode ser usado para gerar lançamentos mensais.</p>
          </details>
          <details>
            <summary>O resultado do mês é o saldo da minha conta?</summary>
            <p>Não. É a diferença entre receitas e despesas registradas para o período; não representa o saldo bancário.</p>
          </details>
          <details>
            <summary>Como funciona o valor de uma despesa parcelada?</summary>
            <p>Escolha <em>Total da compra</em> para dividir o valor informado pelo número de parcelas. Se você já sabe o valor de cada parcela, escolha <em>Valor da parcela</em>; o app calcula e mostra o total da compra sem alterar o valor da parcela.</p>
          </details>
          <details>
            <summary>O que aparece nos meses futuros?</summary>
            <p>Cadastros fixos ativos aparecem como programados. Se o lançamento mensal daquela recorrência já existir, ele é usado no lugar da previsão para não contar duas vezes.</p>
          </details>
          <details>
            <summary>Onde altero minha senha ou vejo os acessos?</summary>
            <p>Abra <em>Meu perfil</em> para alterar a senha e consultar o histórico de acessos.</p>
          </details>
        </div>
      </section>

      <section className="panel help-donation" aria-labelledby="help-donation-title">
        <div className="help-donation-copy">
          <h2 id="help-donation-title"><HeartHandshake size={20} aria-hidden="true" /> O software é gratuito.</h2>
          <p>Se o Oxe, Gastei! for útil para você, pode apoiar o trabalho do desenvolvedor com uma doação voluntária via PIX. O valor sugerido é <strong>R$ 50,00</strong>.</p>
          <div className="help-pix-key"><span>Chave PIX · e-mail</span><code>{pixKey}</code></div>
          <div className="help-pix-recipient"><span>Beneficiário</span><strong>{pixRecipient} · {pixCity}</strong></div>
          <div className="help-copy-actions">
            <button className="primary-button" type="button" onClick={() => void copy(pixPayload, 'Código PIX')}>
              <Copy size={16} aria-hidden="true" /> Copiar código PIX
            </button>
            <button className="cancel-button" type="button" onClick={() => void copy(pixKey, 'Chave PIX')}>
              <Copy size={16} aria-hidden="true" /> Copiar chave
            </button>
          </div>
          <p className="help-copy-message" role="status" aria-live="polite">{copyMessage && <><Check size={15} aria-hidden="true" /> {copyMessage}</>}</p>
        </div>
        <div className="help-pix-card">
          <QRCodeSVG value={pixPayload} size={208} level="M" includeMargin title="QR Code PIX para doação sugerida de R$ 50,00" />
          <strong>Doação sugerida</strong>
          <span>R$ 50,00</span>
        </div>
      </section>
    </div>
  )
}
