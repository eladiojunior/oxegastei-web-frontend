import { useState, type FormEvent } from 'react'
import {
  ArrowDownLeft, ArrowUpRight, Bell, CalendarDays, ChevronDown,
  ChevronRight, CircleHelp, CreditCard, Ellipsis, Eye, EyeOff, Gauge,
  LayoutGrid, Menu, Plus, Search, Settings2, Sparkles, Wallet, X,
} from 'lucide-react'
import AuthScreen from './AuthScreen'
import type { LoginResponse } from './services/auth'

type Transaction = { title: string; category: string; date: string; amount: string; kind: 'in' | 'out'; icon: string }

const initialTransactions: Transaction[] = [
  { title: 'Salário', category: 'Renda · Conta principal', date: 'Hoje, 09:12', amount: '+ R$ 5.800,00', kind: 'in', icon: '↗' },
  { title: 'Mercado Pão de Açúcar', category: 'Alimentação · Cartão Nubank', date: 'Hoje, 08:34', amount: '− R$ 284,70', kind: 'out', icon: '⌂' },
  { title: 'Netflix', category: 'Assinaturas · Cartão Nubank', date: 'Ontem, 18:20', amount: '− R$ 55,90', kind: 'out', icon: 'N' },
  { title: 'Freelance · Projeto Aurora', category: 'Renda extra · Conta principal', date: 'Ontem, 14:05', amount: '+ R$ 1.200,00', kind: 'in', icon: '✳' },
]

const navItems = [
  { name: 'Visão geral', icon: Gauge }, { name: 'Lançamentos', icon: LayoutGrid },
  { name: 'Contas', icon: Wallet }, { name: 'Cartões', icon: CreditCard },
]

function App() {
  const [session, setSession] = useState<LoginResponse | null>(null)
  const [activeNav, setActiveNav] = useState('Visão geral')
  const [showBalance, setShowBalance] = useState(true)
  const [menuOpen, setMenuOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [transactions, setTransactions] = useState(initialTransactions)
  const [modalOpen, setModalOpen] = useState(false)
  const [kind, setKind] = useState<'in' | 'out'>('out')

  if (!session) return <AuthScreen onAuthenticated={setSession} />

  function addTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const value = Number(String(data.get('amount')).replace(',', '.'))
    const title = String(data.get('title')).trim()
    if (!title || !value) return
    setTransactions([{ title, category: kind === 'in' ? 'Renda extra · Lançamento manual' : 'Outros · Lançamento manual', date: 'Agora', amount: `${kind === 'in' ? '+' : '−'} ${value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`, kind, icon: kind === 'in' ? '↗' : '•' }, ...transactions])
    setModalOpen(false)
    setNotice('Lançamento adicionado à demonstração.')
    window.setTimeout(() => setNotice(''), 3500)
  }

  const balanceText = showBalance ? 'R$ 12.480,50' : '••••••••'

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`} aria-label="Navegação principal">
        <a className="brand" href="#inicio" aria-label="Oxe, Gastei! — Início">
          <img className="brand-mark" src="/oxegastei-icon.svg" width="30" height="30" alt="" />
          <span>Oxe, Gastei!</span>
        </a>
        <div className="workspace"><div className="avatar">{session.nomeUsuario.slice(0, 1).toUpperCase()}</div><div className="workspace-copy"><strong>Meu espaço</strong><span>Plano pessoal</span></div><ChevronDown size={16} /></div>
        <span className="nav-label">MENU</span>
        <nav className="main-nav">
          {navItems.map(({ name, icon: Icon }) => <button key={name} className={`nav-item ${activeNav === name ? 'selected' : ''}`} onClick={() => { setActiveNav(name); setMenuOpen(false) }}><Icon size={19} strokeWidth={1.8} /><span>{name}</span>{name === 'Lançamentos' && <span className="nav-count">12</span>}</button>)}
        </nav>
        <div className="sidebar-bottom"><div className="tip-card"><span className="tip-icon"><Sparkles size={16} /></span><strong>Um passo de cada vez</strong><p>Pequenas escolhas hoje constroem grandes planos amanhã.</p><button onClick={() => setNotice('Em breve: dicas personalizadas para seu planejamento.')}>Ver dicas <ArrowUpRight size={14} /></button></div>
          <button className="nav-item secondary" onClick={() => setNotice('Central de ajuda em breve.')}><CircleHelp size={18} /><span>Ajuda</span></button>
          <button className="profile-row" onClick={() => setSession(null)} title="Sair da conta"><div className="avatar profile-avatar">{session.nomeUsuario.split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join('')}</div><div className="profile-copy"><strong>{session.nomeUsuario}</strong><span>Sair da conta</span></div><Ellipsis size={19} /></button>
        </div>
      </aside>
      {menuOpen && <button aria-label="Fechar menu" className="mobile-scrim" onClick={() => setMenuOpen(false)} />}

      <main id="inicio" className="main-content">
        <header className="topbar"><button className="icon-button menu-trigger" aria-label="Abrir menu" onClick={() => setMenuOpen(true)}><Menu size={21} /></button><div className="breadcrumb">Meu espaço <ChevronRight size={15} /> <strong>{activeNav}</strong></div><div className="topbar-actions"><button className="icon-button search-button" aria-label="Buscar" onClick={() => setNotice('Busca estará disponível em breve.')}><Search size={19} /></button><button className="icon-button notification-button" aria-label="Notificações" onClick={() => setNotice('Você está em dia. Nenhuma notificação nova.')}><Bell size={19} /><i /></button><div className="topbar-divider" /><button className="help-link" onClick={() => setNotice('Central de ajuda em breve.')}><CircleHelp size={17} /><span>Ajuda</span></button></div></header>
        <div className="page-wrap">
          <section className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-dot" /> QUARTA-FEIRA, 4 DE DEZEMBRO</div><h1>Bom dia, {session.nomeUsuario.split(/\s+/)[0]} <span className="wave">✳</span></h1><p className="subtitle">Aqui está um resumo da sua vida financeira.</p></div><button className="month-select"><CalendarDays size={17} /> Dezembro, 2026 <ChevronDown size={16} /></button></section>
          <div className="demo-dashboard-note" role="status"><span>✓</span><div><strong>Login realizado com sucesso</strong><small>Os dados financeiros do painel ainda são demonstrativos.</small></div></div>

          <section className="overview-grid" aria-label="Resumo financeiro">
            <article className="balance-card"><div className="balance-top"><span>Saldo total</span><button className="visibility-toggle" onClick={() => setShowBalance(!showBalance)} aria-label={showBalance ? 'Ocultar saldo' : 'Mostrar saldo'}>{showBalance ? <Eye size={17} /> : <EyeOff size={17} />}</button></div><div className="balance-value">{balanceText}</div><div className="balance-foot"><span className="balance-change"><ArrowUpRight size={14} /> 8,2%</span><span>em relação ao mês passado</span></div><div className="balance-decoration decoration-one" /><div className="balance-decoration decoration-two" /></article>
            <article className="summary-card"><div className="summary-icon income-icon"><ArrowDownLeft size={19} /></div><span className="summary-label">Receitas do mês</span><strong>R$ 7.000,00</strong><span className="summary-trend positive">↑ 12,5% <em>vs. mês passado</em></span><div className="mini-chart income-chart" aria-label="Tendência de receitas crescente"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div></article>
            <article className="summary-card"><div className="summary-icon expense-icon"><ArrowUpRight size={19} /></div><span className="summary-label">Despesas do mês</span><strong>R$ 3.245,80</strong><span className="summary-trend negative">↓ 4,3% <em>vs. mês passado</em></span><div className="mini-chart expense-chart" aria-label="Tendência de despesas decrescente"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div></article>
          </section>

          <section className="content-grid"><article className="panel cashflow-panel"><div className="panel-header"><div><h2>Fluxo financeiro</h2><p>Receitas e despesas ao longo do tempo</p></div><button className="period-select" onClick={() => setNotice('Exibindo dados dos últimos 6 meses.')}>Últimos 6 meses <ChevronDown size={15} /></button></div><div className="chart-legend"><span><i className="legend-income" /> Receitas</span><span><i className="legend-expense" /> Despesas</span><span className="chart-total">Saldo no período <strong>R$ 18.420,30</strong></span></div><div className="chart-area"><div className="chart-y-labels"><span>8 mil</span><span>6 mil</span><span>4 mil</span><span>2 mil</span><span>0</span></div><div className="chart-plot"><div className="chart-gridlines"><i/><i/><i/><i/><i/></div><svg className="chart-svg" viewBox="0 0 700 210" preserveAspectRatio="none" role="img" aria-label="Gráfico ilustrativo: receitas acima das despesas de julho a dezembro"><defs><linearGradient id="income-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#3abda6" stopOpacity=".18"/><stop offset="100%" stopColor="#3abda6" stopOpacity="0"/></linearGradient></defs><path d="M0 134 C40 128 56 90 105 101 S165 121 210 84 S267 96 315 68 S371 82 420 50 S477 63 525 43 S582 55 630 26 S677 42 700 19 L700 210 L0 210Z" fill="url(#income-fill)"/><path d="M0 134 C40 128 56 90 105 101 S165 121 210 84 S267 96 315 68 S371 82 420 50 S477 63 525 43 S582 55 630 26 S677 42 700 19" fill="none" stroke="#189781" strokeWidth="3" vectorEffect="non-scaling-stroke"/><path d="M0 170 C50 164 64 150 105 155 S164 166 210 141 S267 158 315 132 S370 141 420 119 S474 138 525 112 S580 130 630 100 S676 119 700 90" fill="none" stroke="#f0a27b" strokeWidth="2.5" strokeDasharray="5 6" vectorEffect="non-scaling-stroke"/></svg><div className="chart-x-labels"><span>Jul</span><span>Ago</span><span>Set</span><span>Out</span><span>Nov</span><span>Dez</span></div></div></div></article>
            <article className="panel goals-panel"><div className="panel-header"><div><h2>Seu planejamento</h2><p>Um olhar para seus objetivos</p></div><button className="text-icon-button" aria-label="Mais opções" onClick={() => setNotice('Planejamento em breve.')}><Ellipsis size={20} /></button></div><div className="goal-ring-wrap"><div className="goal-ring"><div className="goal-ring-inner"><strong>68<span>%</span></strong><small>do mês</small></div></div></div><div className="goal-caption">Você está no caminho certo!</div><p className="goal-subcaption">Já guardou <strong>R$ 1.360</strong> da sua meta mensal.</p><div className="goal-progress"><span /></div><div className="goal-progress-meta"><span>Meta mensal</span><strong>R$ 2.000</strong></div><button className="goal-link" onClick={() => setNotice('Configuração de metas em breve.')}>Ver planejamento <ArrowUpRight size={15} /></button></article></section>

          <section className="panel transactions-panel"><div className="panel-header transaction-header"><div><h2>Últimos lançamentos</h2><p>Movimentações recentes da sua conta</p></div><div className="transaction-actions"><button className="filter-button" onClick={() => setNotice('Filtros de lançamentos em breve.')}><Settings2 size={16} /><span>Filtrar</span></button><button className="primary-button" onClick={() => setModalOpen(true)}><Plus size={17} /><span>Novo lançamento</span></button></div></div><div className="transaction-list">{transactions.slice(0, 4).map((item, index) => <div className="transaction-row" key={`${item.title}-${index}`}><div className={`transaction-icon ${item.kind === 'in' ? 'transaction-income' : 'transaction-expense'}`}>{item.icon}</div><div className="transaction-name"><strong>{item.title}</strong><span>{item.category}</span></div><span className="transaction-date">{item.date}</span><strong className={`transaction-amount ${item.kind}`}>{item.amount}</strong><button className="row-more" aria-label={`Opções para ${item.title}`} onClick={() => setNotice('Detalhes do lançamento em breve.')}><Ellipsis size={18} /></button></div>)}</div><button className="all-transactions" onClick={() => setActiveNav('Lançamentos')}>Ver todos os lançamentos <ArrowUpRight size={15} /></button></section>
          <footer className="footer-note"><span>Seus dados, suas escolhas. <span className="footer-heart">♥</span></span><span>Oxe, Gastei! · Seu dinheiro com mais clareza</span></footer>
        </div>
      </main>

      {notice && <div className="toast" role="status"><span>{notice}</span><button aria-label="Fechar aviso" onClick={() => setNotice('')}><X size={16}/></button></div>}
      {modalOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setModalOpen(false) }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-heading"><div><span className="eyebrow">MOVIMENTAÇÃO</span><h2 id="modal-title">Novo lançamento</h2></div><button className="icon-button" aria-label="Fechar" onClick={() => setModalOpen(false)}><X size={20}/></button></div><p className="modal-description">Registre uma entrada ou saída no seu controle.</p><form onSubmit={addTransaction}><fieldset className="kind-switch"><legend>Tipo de lançamento</legend><button type="button" className={kind === 'out' ? 'kind-active out-active' : ''} onClick={() => setKind('out')}><ArrowUpRight size={16}/> Despesa</button><button type="button" className={kind === 'in' ? 'kind-active in-active' : ''} onClick={() => setKind('in')}><ArrowDownLeft size={16}/> Receita</button></fieldset><label className="form-field">Descrição<input name="title" placeholder="Ex.: Conta de luz" required autoFocus /></label><label className="form-field">Valor<input name="amount" type="number" inputMode="decimal" placeholder="0,00" min="0.01" step="0.01" required /></label><div className="modal-actions"><button type="button" className="cancel-button" onClick={() => setModalOpen(false)}>Cancelar</button><button className="primary-button" type="submit"><Plus size={17}/> Adicionar</button></div></form><p className="demo-caption">Demonstração local — ainda não conectado à sua conta.</p></section></div>}
      <button className="floating-add" aria-label="Novo lançamento" onClick={() => setModalOpen(true)}><Plus size={23}/></button>
      <span className="prototype-tag">PRÉVIA DO PRODUTO</span>
    </div>
  )
}

export default App
