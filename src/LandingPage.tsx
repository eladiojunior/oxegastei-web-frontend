import { useState } from 'react'
import { ArrowRight, BellRing, ChartPie, Wallet } from 'lucide-react'
import { Kitten } from './SnackGame'
import Support from './Support'
import { LegalLinks } from './LegalPage'
import MoneyInput from './MoneyInput'
import { currency } from './money'
import './landing.css'

function Illustration() {
  return (
    <svg className="welcome-art" viewBox="0 0 520 416" role="img" aria-label="Gatinho de lenço laranja sobre moedas, entre mandacarus e casinhas ao pôr do sol">
      <defs>
        <clipPath id="sunset"><path d="M26 310C-7 181 120 44 248 44S482 100 497 245C509 361 431 382 270 381S42 375 26 310Z" /></clipPath>
      </defs>
      <g clipPath="url(#sunset)">
        <rect width="520" height="400" fill="#c2ebe1" />
        <circle cx="363" cy="164" r="92" fill="#ffcf62" />
        <path d="M25 170Q27 149 54 152A30 30 0 0 1 111 154Q141 153 144 170ZM365 143Q370 131 389 130A24 24 0 0 1 434 132Q454 129 460 143Z" fill="#fffaf0"/>
        <path d="M0 259Q84 178 244 231T535 160V416H0" fill="#71bda4" />
        <path d="M0 293Q100 250 203 285Q348 185 535 257V416H0" fill="#338f7c" />
        {[66, 134, 365, 433].map((x, i) => (
          <g transform={`translate(${x} ${i % 2 ? 263 : 238})`} key={x}>
            <rect width="66" height="80" fill={i % 2 ? '#fed48a' : '#fff6d9'} />
            <path d="M-8 1L32 -26L74 1Z" fill="#df6544" />
            <path d="M11 60V19H27V60M40 18H54V33H40Z" fill="#174643" />
          </g>
        ))}
        <path d="M0 318Q123 279 270 314Q387 279 520 325V416H0" fill="#146556" />
        <path d="M8 362Q231 289 530 364V427H0Z" fill="#0c4c43" />
      </g>
      <g fill="none" strokeLinecap="round">
        <path d="M83 351V225M83 299Q45 299 45 266M83 273Q112 273 112 249" stroke="#164f43" strokeWidth="19" />
        <path d="M434 340V277M434 319Q406 319 406 295M434 302Q463 302 463 281" stroke="#11493d" strokeWidth="15" />
        <path d="M79 234V338M42 267Q43 294 72 294M108 252Q109 265 92 269" stroke="#6bac82" strokeWidth="3" />
        <path d="M36 38Q220 159 492 29" stroke="#174643" strokeWidth="2.5"/>
      </g>
      {['#eb6d49','#ffbd3e','#168372','#eb6d49','#ffbd3e','#168372','#eb6d49','#ffbd3e','#168372','#eb6d49'].map((color,i) => {
        const t = (i + 0.5) / 10
        return <path key={i} d="M-15 0H15V32L0 24L-15 32Z" fill={color}
          transform={`translate(${36 + 368*t + 88*t*t} ${38 + 242*t - 251*t*t}) rotate(${32 - t * 59})`} />
      })}
      <ellipse cx="266" cy="373" rx="158" ry="19" fill="#103f39" />
      {[0, 1, 2, 3].map(i => (
        <g key={i} transform={`translate(${i % 2 ? 245 : 255} ${362 - 15*i})`} stroke="#854423" strokeWidth="3">
          <path d="M-95 -11V2C-94 28 94 28 95 2V-11Z" fill="#ed9337" />
          <ellipse cy="-11" rx="95" ry="19" fill="#ffcd58" />
          <path d="M-69 6V14M-55 9V17M55 9V17M69 6V14" />
        </g>
      ))}
      <g transform="translate(164 115) scale(2.35)"><Kitten /></g>
      <g transform="translate(352 338) rotate(15)" stroke="#874327" strokeWidth="4">
        <circle r="47" fill="#e78534" /><circle cx="-6" r="45" fill="#ffcf57" />
        <circle cx="-6" r="34" stroke="#df852a" fill="none" />
        <path d="M5 -16C-20 -29 -31 -3 -7 0S8 28 -19 16M-6 -25V25" strokeWidth="6" strokeLinecap="round" fill="none" />
      </g>
      <path fill="#ffae25" d="M152 94L158 113L175 119L158 125L152 144L146 125L129 119L146 113ZM395 180L400 195L415 200L400 205L395 220L390 205L375 200L390 195Z" />
    </svg>
  )
}

const tools = [
  ['À vista ou parcelado?', 'Preço à vista (R$)', 'Valor da parcela (R$)', 'Parcelas', 900, 100, 10],
  ['Reserva de emergência', 'Gastos mensais (R$)', 'Quanto já guardou (R$)', 'Meses de reserva', 2000, 3000, 6],
  ['Meta de economia', 'Sua meta (R$)', 'Quanto já guardou (R$)', 'Meses até a meta', 3000, 600, 12],
] as const

function Calculator({ index }: { index: number }) {
  const [, first, second, period, a, b, n] = tools[index]
  const [base, setBase] = useState<number>(a)
  const [value, setValue] = useState<number>(b)
  const [months, setMonths] = useState<number>(n)
  const x = Math.round(base * 100)
  const y = Math.round(value * 100)
  const valid = x > 0 && (index === 0 ? y > 0 : y >= 0) && months > 0 && Number.isInteger(months)
    && Number.isSafeInteger(x * months) && Number.isSafeInteger(y * months)
  const total = index === 0 ? y * months : index === 1 ? x * months : x
  const difference = total - (index === 0 ? x : y)
  const money = (cents: number) => currency.format(cents / 100)
  const summary = index === 0
    ? difference === 0 ? 'O custo é o mesmo.' : `Economize ${money(Math.abs(difference))} ${difference > 0 ? 'à vista' : 'parcelando'}.`
    : difference <= 0 ? 'Você já alcançou a meta!' : index === 1 ? `Faltam ${money(difference)} para a reserva.`
      : `Guarde ${money(Math.ceil(difference / months))} por mês.`
  return (
    <div className="public-calc">
      <label>{first}<MoneyInput amount={a} onAmountChange={setBase} /></label>
      <label>{second}<MoneyInput amount={b} onAmountChange={setValue} /></label>
      <label>{period}<input type="number" min="1" step="1" defaultValue={n} onChange={e => setMonths(e.target.valueAsNumber)} /></label>
      <div role="status">
        {valid ? <><strong>{summary}</strong><span>{index === 0 ? 'Total parcelado' : 'Meta'} de {money(total)}. Simulação sem rendimentos ou taxas extras.</span></>
          : 'Confira os valores e informe uma quantidade inteira maior que zero.'}
      </div>
    </div>
  )
}

export default function LandingPage() {
  const [selected, setSelected] = useState(0)
  return (
    <div className="welcome-site">
      <header>
        <a className="welcome-logo" href="/"><img src="/oxegastei-icon.svg" alt="" width="36" height="36" />Oxe, Gastei!</a>
        <nav aria-label="Página inicial">
          <a href="#recursos">Como funciona</a>
          <a href="#calculadoras">Calculadoras</a>
          <a href="#apoio">Apoie</a>
          <a href="/app">Entrar <ArrowRight size={17} /></a>
        </nav>
      </header>
      <main>
        <section className="welcome-hero">
          <div>
            <h1>Oxe, pra onde foi <em>meu dinheiro?</em></h1>
            <p>Veja quanto entrou, pra onde foi cada real e o que ainda vai vencer. Organize suas contas de graça, no celular ou no computador.</p>
            <div>
              <a className="welcome-cta" href="/app?cadastro">Criar conta grátis <ArrowRight size={18} /></a>
              <a href="#calculadoras">Simular sem cadastro</a>
            </div>
          </div>
          <Illustration />
        </section>
        <section id="recursos" aria-label="Como funciona">
          <div><Wallet /><h2>Anote na hora</h2><p>Registre o cafezinho, o salário e aquela compra em dez parcelas.</p></div>
          <div><ChartPie /><h2>Entenda o mês</h2><p>Toque no gráfico para descobrir quais gastos pesaram mais no bolso.</p></div>
          <div><BellRing /><h2>Lembre dos vencimentos</h2><p>Escolha a hora dos avisos e quantos dias antes quer receber o lembrete.</p></div>
        </section>
        <section id="calculadoras">
          <div>
            <h2>Faça as contas por aqui.</h2>
            <p>Troque os valores de exemplo pelos seus. A simulação fica só neste navegador.</p>
            <div role="group" aria-label="Calculadoras financeiras">
              {tools.map(([name], index) => <button key={name} type="button" aria-pressed={index === selected} onClick={() => setSelected(index)}>{name}<ArrowRight size={17} /></button>)}
            </div>
          </div>
          <Calculator key={selected} index={selected} />
        </section>
        <div id="apoio" className="domain-page"><Support /></div>
      </main>
      <footer><span>Oxe, Gastei!</span><LegalLinks /><a href="/app">Entrar no app</a></footer>
    </div>
  )
}
