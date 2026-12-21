import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Bell,
  ChevronRight, CircleHelp, CreditCard, Gauge,
  LayoutGrid, ListChecks, Menu, Plus, Search, Tags, Wallet, X,
} from 'lucide-react'
import AuthScreen from './AuthScreen'
import BankingPage from './BankingPage'
import Dashboard from './Dashboard'
import HelpPage from './HelpPage'
import { localDate } from './dates'
import DomainPage, { domainTitles } from './DomainPage'
import LegalPage, { legalDocumentFromHash } from './LegalPage'
import MovementsPage from './MovementsPage'
import ProfilePage from './ProfilePage'
import { clearStoredSession, persistSession, restoreSession, type LoginResponse } from './services/auth'
import type { DomainResource, EntryType } from './services/domain'

const navItems = [
  { name: 'Visão geral', icon: Gauge }, { name: 'Lançamentos', icon: LayoutGrid },
  { name: 'Contas', icon: Wallet }, { name: 'Cartões', icon: CreditCard }, { name: 'Ajuda', icon: CircleHelp },
] as const

const domainNav = [
  { resource: 'naturezas', icon: Tags },
  { resource: 'formas', icon: ListChecks },
] as const

type Page = (typeof navItems)[number]['name'] | DomainResource | 'Meu perfil'

function AppShell() {
  const [session, setSession] = useState<LoginResponse | null>(() => restoreSession())
  const [activeNav, setActiveNav] = useState<Page>('Visão geral')
  const [sessionExpired, setSessionExpired] = useState(false)
  const [showBalance, setShowBalance] = useState(true)
  const [dashboardPeriod, setDashboardPeriod] = useState(() => localDate(new Date()).slice(0, 7))
  const [menuOpen, setMenuOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [startCreating, setStartCreating] = useState<EntryType | null>(null)
  const menuTrigger = useRef<HTMLButtonElement>(null)
  const menuClose = useRef<HTMLButtonElement>(null)

  const onAuthenticated = useCallback((nextSession: LoginResponse) => {
    persistSession(nextSession)
    setSession(nextSession)
    setSessionExpired(false)
  }, [])

  const signOut = useCallback((expired: boolean) => {
    clearStoredSession()
    setSessionExpired(expired)
    setSession(null)
    setActiveNav('Visão geral')
    setMenuOpen(false)
    setStartCreating(null)
    setDashboardPeriod(localDate(new Date()).slice(0, 7))
    setNotice('')
  }, [])
  const onSessionExpired = useCallback(() => signOut(true), [signOut])

  useEffect(() => {
    if (!menuOpen) return
    const compact = window.matchMedia('(max-width: 850px)')
    const closeOnDesktop = () => { if (!compact.matches) setMenuOpen(false) }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    menuClose.current?.focus()
    compact.addEventListener('change', closeOnDesktop)
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      compact.removeEventListener('change', closeOnDesktop)
      window.removeEventListener('keydown', closeOnEscape)
      menuTrigger.current?.focus({ preventScroll: true })
    }
  }, [menuOpen])

  if (!session) {
    return <AuthScreen onAuthenticated={onAuthenticated} initialMessage={sessionExpired ? 'Sua sessão expirou. Entre novamente.' : ''} />
  }

  function navigate(page: Page, createMovement: EntryType | null = null) {
    setActiveNav(page)
    setStartCreating(createMovement)
    setMenuOpen(false)
  }

  const domainResource = activeNav === 'naturezas' || activeNav === 'formas' ? activeNav : null
  const bankingResource = activeNav === 'Contas' ? 'accounts' : activeNav === 'Cartões' ? 'cards' : null
  const activeTitle = domainResource ? domainTitles[domainResource] : activeNav

  return (
    <div className="app-shell">
      <aside id="app-sidebar" className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`} aria-label="Navegação principal"
        role={menuOpen ? 'dialog' : undefined} aria-modal={menuOpen || undefined}>
        <div className="sidebar-header">
          <a className="brand" href="#inicio" aria-label="Oxe, Gastei! — Início" onClick={() => navigate('Visão geral')}>
            <img className="brand-mark" src="/oxegastei-icon.svg" width="32" height="32" alt="" />
            <span>Oxe, Gastei!</span>
          </a>
          <button ref={menuClose} className="icon-button sidebar-close" type="button" aria-label="Fechar menu" onClick={() => setMenuOpen(false)}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="sidebar-navigation">
          <nav className="main-nav" aria-label="Menu principal">
            {navItems.map(({ name, icon: Icon }) => (
              <button key={name} className="nav-item" type="button" aria-current={activeNav === name ? 'page' : undefined} onClick={() => navigate(name)}>
                <Icon size={19} strokeWidth={1.8} aria-hidden="true" /><span>{name}</span>
              </button>
            ))}
          </nav>
          <nav className="main-nav sidebar-cadastros" aria-labelledby="domain-nav-label">
            <span className="nav-label" id="domain-nav-label">Cadastros</span>
            {domainNav.map(({ resource, icon: Icon }) => (
              <button key={resource} className="nav-item" type="button" aria-current={activeNav === resource ? 'page' : undefined} onClick={() => navigate(resource)}>
                <Icon size={19} strokeWidth={1.8} aria-hidden="true" /><span>{domainTitles[resource]}</span>
              </button>
            ))}
          </nav>
        </div>
        <div className="sidebar-bottom">
          <button className="profile-row" type="button" onClick={() => navigate('Meu perfil')} aria-current={activeNav === 'Meu perfil' ? 'page' : undefined}>
            <div className="avatar profile-avatar" aria-hidden="true">{session.nomeUsuario.split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join('')}</div>
            <div className="profile-copy"><strong>{session.nomeUsuario}</strong><span>Meu perfil</span></div>
            <ChevronRight size={19} aria-hidden="true" />
          </button>
        </div>
      </aside>
      {menuOpen && <div className="mobile-scrim" aria-hidden="true" onClick={() => setMenuOpen(false)} />}

      <main id="inicio" className="main-content" inert={menuOpen}>
        <header className="topbar"><button ref={menuTrigger} className="icon-button menu-trigger" type="button" aria-label="Abrir menu" aria-controls="app-sidebar" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}><Menu size={21} /></button><div className="breadcrumb">Meu espaço <ChevronRight size={15} /> <strong>{activeTitle}</strong></div><div className="topbar-actions"><button className="icon-button search-button" aria-label="Buscar" onClick={() => setNotice('Busca estará disponível em breve.')}><Search size={19} /></button><button className="icon-button notification-button" aria-label="Notificações" onClick={() => setNotice('Você está em dia. Nenhuma notificação nova.')}><Bell size={19} /><i /></button><div className="topbar-divider" /><button className="help-link" onClick={() => navigate('Ajuda')}><CircleHelp size={17} /><span>Ajuda</span></button></div></header>
        {domainResource ? (
          <DomainPage key={domainResource} resource={domainResource} token={session.accessToken} onSessionExpired={onSessionExpired} />
        ) : activeNav === 'Lançamentos' ? (
          <MovementsPage token={session.accessToken} onSessionExpired={onSessionExpired} startCreating={startCreating} initialPeriod={dashboardPeriod} />
        ) : bankingResource ? (
          <BankingPage key={bankingResource} resource={bankingResource} token={session.accessToken} onSessionExpired={onSessionExpired} />
        ) : activeNav === 'Ajuda' ? (
          <HelpPage />
        ) : activeNav === 'Meu perfil' ? (
          <ProfilePage session={session} onSignOut={() => signOut(false)} onSessionExpired={onSessionExpired} />
        ) : (
          <Dashboard
            name={session.nomeUsuario} token={session.accessToken} period={dashboardPeriod} showBalance={showBalance}
            onToggleBalance={() => setShowBalance(visible => !visible)} onPeriodChange={setDashboardPeriod}
            onOpenMovements={create => navigate('Lançamentos', create)} onSessionExpired={onSessionExpired}
          />
        )}
      </main>

      {notice && <div className="toast" role="status" inert={menuOpen}><span>{notice}</span><button aria-label="Fechar aviso" onClick={() => setNotice('')}><X size={16}/></button></div>}
      {activeNav === 'Visão geral' && !menuOpen && <button className="floating-add" aria-label="Abrir lançamentos" onClick={() => navigate('Lançamentos')}><Plus size={23}/></button>}
    </div>
  )
}

export default function App() {
  const [legalRoute, setLegalRoute] = useState(() => ({
    id: legalDocumentFromHash(window.location.hash),
    canGoBack: false,
  }))

  useEffect(() => {
    function onHashChange(event: HashChangeEvent) {
      setLegalRoute({
        id: legalDocumentFromHash(new URL(event.newURL).hash),
        canGoBack: !legalDocumentFromHash(new URL(event.oldURL).hash),
      })
    }

    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  return (
    <>
      <div hidden={!!legalRoute.id}><AppShell /></div>
      {legalRoute.id && <LegalPage id={legalRoute.id} onBack={legalRoute.canGoBack ? () => window.history.back() : undefined} />}
    </>
  )
}
