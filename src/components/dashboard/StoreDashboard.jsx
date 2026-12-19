import React, { useMemo, useState } from 'react'
import './StoreDashboard.css'

const initialProducts = [
  { id: 'p1', title: 'Everyday cotton tee', sku: 'TEE-001', status: 'Active', inventory: 124, channel: 'Online Store', type: 'Apparel', color: 'mint', price: '$28.00' },
  { id: 'p2', title: 'Linen button-up shirt', sku: 'LIN-014', status: 'Active', inventory: 38, channel: 'Online Store', type: 'Apparel', color: 'blue', price: '$64.00' },
  { id: 'p3', title: 'Canvas market tote', sku: 'BAG-006', status: 'Draft', inventory: 0, channel: '—', type: 'Accessories', color: 'sage', price: '$32.00' },
  { id: 'p4', title: 'Stoneware coffee mug', sku: 'HOM-023', status: 'Active', inventory: 76, channel: 'Online Store', type: 'Home goods', color: 'peach', price: '$24.00' },
  { id: 'p5', title: 'Everyday baseball cap', sku: 'CAP-009', status: 'Active', inventory: 52, channel: 'Online Store', type: 'Accessories', color: 'lavender', price: '$30.00' },
  { id: 'p6', title: 'Relaxed-fit hoodie', sku: 'HDY-018', status: 'Archived', inventory: 12, channel: '—', type: 'Apparel', color: 'sand', price: '$78.00' },
]

const iconPaths = {
  Home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></>,
  Orders: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/></>,
  Products: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 8 9 5 9-5M3 8v9l9 5 9-5V8M12 13v9"/></>,
  Customers: <><circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0M17 11a3 3 0 1 0 0-6M18 14a5 5 0 0 1 3 4v2"/></>,
  Content: <><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/></>,
  Analytics: <><path d="M4 19V5M4 19h17"/><path d="M7 15v-4m5 4V8m5 7V5"/></>,
  Search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></>,
  Plus: <path d="M12 5v14M5 12h14"/>,
  Filter: <path d="M4 6h16M7 12h10m-7 6h4"/>,
  More: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
  Bag: <><path d="M5 8h14l1 13H4L5 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/></>,
  Help: <><circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.5 1.5c-1.2 1.1-2.1 1.4-2.1 3M12 17h.01"/></>,
  Settings: <><circle cx="12" cy="12" r="3"/><path d="M19 13.5 21 15l-2 3-2-.7-2 1-.4 2h-3l-.4-2-2-1-2 .7-2-3 2-1.5v-2L3.2 10l2-3 2 .7 2-1 .4-2h3l.4 2 2 1 2-.7 2 3-2 1.5z"/></>,
}
function Icon({ name, size = 19 }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{iconPaths[name]}</svg> }
function ShopifyMark() { return <div className="shopify-mark" aria-label="Shopify"><svg viewBox="0 0 38 42"><path fill="#95bf47" d="M8 9 4 38l29-4-3-26-7-1-4-5c-3-3-7-2-9 1L8 9Zm4-.2 1.3-2c1.4-2 3.4-2.8 5-1.2l2.1 2.7-8.4.5Zm9.3 12.7c-.2-1.8-1.1-2.6-2.4-2.5-1 .1-1.6.7-1.6 1.4 0 .9.8 1.2 2 1.6 1.8.7 3.4 1.6 3.6 4 .3 3-1.7 5.2-4.9 5.5-2.5.2-4.6-.7-5.4-1.3l.7-3c1.1.7 2.5 1.3 4 1.2 1-.1 1.7-.6 1.6-1.4-.1-.8-.8-1.2-2.1-1.7-1.8-.7-3.3-1.7-3.5-4.1-.2-2.8 1.7-5 4.9-5.3 2-.2 3.5.3 4.4 1l-.8 2.9Z"/><path fill="#fff" d="M19 5.5c-1.7-1.6-3.7-.8-5.1 1.2l-1.3 2 8.4-.5L19 5.5Z"/></svg></div> }
function ProductArt({ color }) { return <div className={`product-art art-${color}`}><svg viewBox="0 0 48 48" fill="none"><path d="M16 11c2.2 2.8 4.8 4.2 8 4.2s5.8-1.4 8-4.2l7 4.4-4.4 8.1-4.1-2.1V39H17.5V21.4l-4.1 2.1L9 15.4l7-4.4Z" fill="currentColor" opacity=".82"/><path d="M18 12.5c1.2 2.1 3.2 3.2 6 3.2s4.8-1.1 6-3.2" stroke="#fff" strokeWidth="1.5"/></svg></div> }

const navItems = ['Home', 'Orders', 'Products', 'Customers', 'Content', 'Analytics']
const tabs = ['All', 'Active', 'Draft', 'Archived']

export default function StoreDashboard() {
  const [products, setProducts] = useState(initialProducts)
  const [activeTab, setActiveTab] = useState('All')
  const [activeNav, setActiveNav] = useState('Products')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState([])
  const [modalOpen, setModalOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [toast, setToast] = useState('')
  const visibleProducts = useMemo(() => products.filter((p) => (activeTab === 'All' || p.status === activeTab) && `${p.title} ${p.sku} ${p.type}`.toLowerCase().includes(query.toLowerCase())), [products, activeTab, query])
  const notify = (message) => { setToast(message); window.setTimeout(() => setToast(''), 2500) }
  const addProduct = (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const title = String(form.get('title') || '').trim()
    if (!title) return
    const next = { id: `p-${Date.now()}`, title, sku: String(form.get('sku') || 'NEW-001'), status: 'Draft', inventory: Number(form.get('inventory') || 0), channel: '—', type: String(form.get('type') || 'General'), color: 'mint', price: `$${Number(form.get('price') || 0).toFixed(2)}` }
    setProducts((current) => [next, ...current]); setActiveTab('All'); setModalOpen(false); notify('Product added to your catalog')
  }
  const sectionTitle = activeNav
  const allSelected = visibleProducts.length > 0 && visibleProducts.every((p) => selected.includes(p.id))

  return <div className="store-shell">
    <header className="topbar">
      <button className="mobile-menu-button" onClick={() => setMobileNavOpen((v) => !v)} aria-label="Toggle navigation"><span/><span/><span/></button>
      <div className="brand-lockup"><ShopifyMark/><span className="brand-word">shopify</span><span className="store-divider"/><button className="store-switcher" onClick={() => notify('Viewing the Northstar Supply store')}>Northstar Supply <span className="caret">⌄</span></button></div>
      <label className="global-search"><Icon name="Search"/><input placeholder="Search" aria-label="Search the admin" value={query} onChange={(e) => setQuery(e.target.value)}/><kbd>⌘ K</kbd></label>
      <div className="topbar-actions"><button className="icon-button top-help" aria-label="Help" onClick={() => notify('Help center is ready to connect')}><Icon name="Help"/></button><button className="icon-button notification-button" aria-label="Notifications" onClick={() => notify('You are all caught up')}><span className="notification-dot"/><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg></button><button className="profile-button" onClick={() => notify('Signed in as Aisha Owner')}><span className="avatar">AO</span><span className="profile-name">Aisha Owner</span></button></div>
    </header>
    <div className="workspace">
      <aside className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`}>
        <button className="store-card" onClick={() => notify('Northstar Supply · northstar.example')}><span className="store-avatar">N</span><span className="store-meta"><strong>Northstar Supply</strong><small>northstar.example</small></span><span className="store-chevron">⌄</span></button>
        <nav className="primary-nav" aria-label="Main navigation">{navItems.map((item) => <button key={item} className={`nav-item ${activeNav === item ? 'nav-active' : ''}`} onClick={() => { setActiveNav(item); setMobileNavOpen(false) }}><Icon name={item}/><span>{item}</span>{item === 'Orders' && <span className="nav-count">12</span>}</button>)}</nav>
        <div className="nav-section-heading"><span>Sales channels</span><button onClick={() => notify('Sales channel setup is ready to connect')} aria-label="Add sales channel"><Icon name="Plus" size={16}/></button></div>
        <nav className="channel-nav"><button className="nav-item" onClick={() => notify('Online Store channel selected')}><Icon name="Bag"/><span>Online Store</span></button><button className="nav-item" onClick={() => notify('Shopify channel selected')}><ShopifyMark/><span>Shopify</span></button></nav>
        <div className="sidebar-bottom"><button className="nav-item" onClick={() => notify('Settings are ready to connect')}><Icon name="Settings"/><span>Settings</span></button><div className="sidebar-tip"><span className="tip-icon">✦</span><div><strong>Your store, at a glance</strong><p>Manage products and inventory from one place.</p></div></div></div>
      </aside>
      {mobileNavOpen && <button className="nav-backdrop" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)}/>}
      <main className="main-content">
        <div className="page-heading"><div><div className="breadcrumb"><span>Store</span><span>›</span><span>{sectionTitle}</span></div><h1>{sectionTitle}</h1><p className="page-description">Manage your catalog and keep your store up to date.</p></div><div className="heading-actions"><button className="secondary-button" onClick={() => notify('Product export prepared')}>Export</button><button className="primary-button" onClick={() => setModalOpen(true)}><Icon name="Plus" size={17}/> Add product</button></div></div>
        <section className="overview-strip"><div className="overview-item"><span className="overview-icon overview-green"><Icon name="Products" size={17}/></span><span><small>Total products</small><strong>{products.length}</strong></span></div><div className="overview-divider"/><div className="overview-item"><span className="overview-icon overview-blue"><Icon name="Bag" size={17}/></span><span><small>Active on store</small><strong>{products.filter((p) => p.status === 'Active').length}</strong></span></div><div className="overview-divider"/><div className="overview-item"><span className="overview-icon overview-amber"><Icon name="Analytics" size={17}/></span><span><small>Units in stock</small><strong>{products.reduce((sum, p) => sum + p.inventory, 0).toLocaleString()}</strong></span></div><div className="overview-spacer"/><span className="demo-indicator"><i/> Demo catalog</span></section>
        {activeNav === 'Products' ? <section className="products-panel">
          <div className="table-toolbar"><div className="tabs" role="tablist" aria-label="Product status">{tabs.map((tab) => <button key={tab} role="tab" aria-selected={activeTab === tab} className={`tab-button ${activeTab === tab ? 'tab-selected' : ''}`} onClick={() => { setActiveTab(tab); setSelected([]) }}>{tab}<span className="tab-count">{tab === 'All' ? products.length : products.filter((p) => p.status === tab).length}</span></button>)}</div><div className="table-tools"><label className="table-search"><Icon name="Search" size={16}/><input placeholder="Search products" aria-label="Search products" value={query} onChange={(e) => setQuery(e.target.value)}/></label><button className="filter-button" onClick={() => notify('Filters: status, inventory and product type')}><Icon name="Filter" size={17}/><span>Filters</span></button><button className="more-button" onClick={() => notify('More table actions')} aria-label="More table actions"><Icon name="More"/></button></div></div>
          {selected.length > 0 && <div className="selection-bar"><strong>{selected.length} selected</strong><button onClick={() => setSelected([])}>Clear</button><button className="selection-action" onClick={() => notify('Bulk edit is ready to connect')}>Bulk edit</button></div>}
          <div className="table-scroll"><table className="product-table"><thead><tr><th className="check-cell"><input type="checkbox" aria-label="Select all products" checked={allSelected} onChange={(e) => setSelected(e.target.checked ? visibleProducts.map((p) => p.id) : [])}/></th><th>Product</th><th>Status</th><th>Inventory</th><th>Sales channels</th><th>Product type</th><th className="price-heading">Price</th><th/></tr></thead><tbody>{visibleProducts.map((product) => <tr key={product.id}><td className="check-cell"><input type="checkbox" aria-label={`Select ${product.title}`} checked={selected.includes(product.id)} onChange={() => setSelected((current) => current.includes(product.id) ? current.filter((id) => id !== product.id) : [...current, product.id])}/></td><td><button className="product-cell" onClick={() => notify(`${product.title} · ${product.sku}`)}><ProductArt color={product.color}/><span><strong>{product.title}</strong><small>{product.sku}</small></span></button></td><td><span className={`status-pill status-${product.status.toLowerCase()}`}><i/>{product.status}</span></td><td><span className={product.inventory === 0 ? 'inventory-zero' : ''}>{product.inventory === 0 ? 'Out of stock' : `${product.inventory} available`}</span></td><td><span className={`channel-pill ${product.channel === '—' ? 'channel-none' : ''}`}>{product.channel}</span></td><td className="type-cell">{product.type}</td><td className="price-cell">{product.price}</td><td><button className="row-more" aria-label={`More actions for ${product.title}`} onClick={() => notify(`More actions for ${product.title}`)}><Icon name="More" size={17}/></button></td></tr>)}</tbody></table></div>
          {visibleProducts.length === 0 && <div className="empty-state"><span className="empty-icon"><Icon name="Search" size={24}/></span><strong>No products found</strong><p>Try another search or status.</p><button onClick={() => { setQuery(''); setActiveTab('All') }}>Clear filters</button></div>}
          <div className="table-footer"><span>Showing <strong>{visibleProducts.length ? 1 : 0}–{visibleProducts.length}</strong> of <strong>{visibleProducts.length}</strong> products</span><div><button disabled>‹</button><span>Page 1 of 1</span><button disabled>›</button></div></div>
        </section> : <section className="coming-panel"><span className="coming-icon"><Icon name={iconPaths[activeNav] ? activeNav : 'Bag'} size={24}/></span><h2>{activeNav}</h2><p>This section is ready to connect to your store data.</p><button className="secondary-button" onClick={() => setActiveNav('Products')}>Back to products</button></section>}
        <footer className="page-footer"><span>Northstar Supply</span><span>Store admin <b>·</b> Help center</span></footer>
      </main>
    </div>
    {modalOpen && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setModalOpen(false) }}><section className="product-modal" role="dialog" aria-modal="true" aria-labelledby="product-modal-title"><div className="modal-heading"><div><span className="modal-eyebrow">PRODUCT CATALOG</span><h2 id="product-modal-title">Add a product</h2></div><button className="modal-close" onClick={() => setModalOpen(false)} aria-label="Close">×</button></div><form onSubmit={addProduct}><label>Product name<input name="title" autoFocus placeholder="e.g. Classic crewneck tee" required/></label><div className="form-row"><label>SKU<input name="sku" placeholder="e.g. TEE-001"/></label><label>Product type<input name="type" placeholder="e.g. Apparel"/></label></div><div className="form-row"><label>Price<input name="price" type="number" min="0" step="0.01" placeholder="0.00"/></label><label>Available inventory<input name="inventory" type="number" min="0" placeholder="0"/></label></div><p className="modal-note">Your product will be saved as a draft. Add details and publish it when ready.</p><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setModalOpen(false)}>Cancel</button><button className="primary-button" type="submit">Save product</button></div></form></section></div>}
    {toast && <div className="toast-message" role="status"><span>✓</span>{toast}</div>}
  </div>
}
