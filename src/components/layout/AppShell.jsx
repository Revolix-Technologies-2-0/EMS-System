import { useEffect, useState } from 'react'
import { useApp } from '../../context/AppContext'
import { NAV } from '../../pages/routes'
import { ShopifyMark } from '../auth/AuthLayout'
import { isOnline, subscribeConnection } from '../../utils/api'

function ConnectionBanner() {
  const [online, setOnline] = useState(() => isOnline() && navigator.onLine !== false)
  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up); window.addEventListener('offline', down)
    const off = subscribeConnection(setOnline)
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); off() }
  }, [])
  if (online) return null
  return <div className="connection-banner" role="alert">Cannot reach the server. Check your internet connection. The data shown may be out of date.</div>
}

const currentPath = () => (window.location.hash.replace(/^#\/?/, '').split('?')[0] || 'dashboard')

export default function AppShell() {
  const { user, role, isOwner, onLogout } = useApp()
  const [path, setPath] = useState(currentPath)
  const [navOpen, setNavOpen] = useState(false)
  useEffect(() => {
    const onHash = () => { setPath(currentPath()); setNavOpen(false); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const items = NAV.filter((n) => !n.ownerOnly || isOwner)
  const active = items.find((n) => n.path === path) || items[0]
  const Page = active.component
  const name = user?.name || user?.firstName || user?.email || 'Account'
  const company = user?.companyName || user?.company?.name || (typeof user?.company === 'string' ? user.company : '')
  const initials = String(name).split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((s) => s[0]).join('').toUpperCase() || 'U'
  useEffect(() => { document.title = `${active.title} · EMS` }, [active])

  return <div className="store-shell">
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="topbar">
      <button type="button" className="mobile-menu-button" onClick={() => setNavOpen((v) => !v)} aria-label="Toggle navigation" aria-expanded={navOpen}><span /><span /><span /></button>
      <div className="brand-lockup"><span className="brand-badge" aria-hidden="true"><ShopifyMark size={22} /></span><span className="brand-word">EMS</span>{company && <span className="company-chip" title={company}>{company}</span>}</div>
      <div className="topbar-spacer" />
      <div className="topbar-actions">
        <span className="role-chip">{role || 'USER'}</span>
        <a href="#/account" className="profile-button" title="My account"><span className="avatar" aria-hidden="true">{initials}</span><span className="profile-name">{name}</span></a>
        <button type="button" className="profile-button logout-button" onClick={onLogout}>Log out</button>
      </div>
    </header>
    <div className="workspace">
      <aside className={`sidebar ${navOpen ? 'sidebar-open' : ''}`}>
        <nav className="primary-nav" aria-label="Main navigation">
          {items.map((item) => <a key={item.path} data-nav={item.path} href={`#/${item.path}`} className={`nav-item ${item.path === active.path ? 'nav-active' : ''}`} aria-current={item.path === active.path ? 'page' : undefined}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{item.icon}</svg>
            <span>{item.title}</span>
          </a>)}
        </nav>
        <div className="sidebar-bottom"><p className="signed-in">Signed in as<br /><strong>{name}</strong>{company && <><br /><span className="signed-in-company">{company}</span></>}</p></div>
      </aside>
      {navOpen && <button type="button" className="nav-backdrop" aria-label="Close navigation" onClick={() => setNavOpen(false)} />}
      <main id="main" className="main-content" tabIndex={-1}><ConnectionBanner /><Page /></main>
    </div>
  </div>
}
