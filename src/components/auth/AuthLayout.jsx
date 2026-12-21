import './auth.css'

export function ShopifyMark({ size = 40 }) {
  return <svg width={size} height={size * 1.1} viewBox="0 0 38 42" role="img" aria-label="Shopify">
    <path fill="#95bf47" d="M8 9 4 38l29-4-3-26-7-1-4-5c-3-3-7-2-9 1L8 9Zm4-.2 1.3-2c1.4-2 3.4-2.8 5-1.2l2.1 2.7-8.4.5Zm9.3 12.7c-.2-1.8-1.1-2.6-2.4-2.5-1 .1-1.6.7-1.6 1.4 0 .9.8 1.2 2 1.6 1.8.7 3.4 1.6 3.6 4 .3 3-1.7 5.2-4.9 5.5-2.5.2-4.6-.7-5.4-1.3l.7-3c1.1.7 2.5 1.3 4 1.2 1-.1 1.7-.6 1.6-1.4-.1-.8-.8-1.2-2.1-1.7-1.8-.7-3.3-1.7-3.5-4.1-.2-2.8 1.7-5 4.9-5.3 2-.2 3.5.3 4.4 1l-.8 2.9Z" />
    <path fill="#fff" d="M19 5.5c-1.7-1.6-3.7-.8-5.1 1.2l-1.3 2 8.4-.5L19 5.5Z" />
  </svg>
}

const FEED = [
  ['New order', 'ORD-2026-0142 · Rs 3,200'],
  ['Payment received', 'Rs 1,500 · Cash'],
  ['Shopify stock synced', '128 products matched'],
  ['Order dispatched', 'TCS · Lahore'],
  ['Purchase recorded', 'Al-Noor Textiles · 50 m'],
  ['Invoice paid', 'INV-0087 · Rs 5,000'],
]
const BARS = [55, 80, 45, 90, 65, 75, 40, 85]

function Showcase() {
  const rows = [...FEED, ...FEED] // duplicated so the ticker loops seamlessly
  return <aside className="auth-showcase" aria-label="Product overview">
    <div className="showcase-top">
      <div className="showcase-brand"><ShopifyMark size={36} /><p className="showcase-eyebrow">E-Commerce Management</p></div>
      <h2>Orders, stock and billing in one place.</h2>
    </div>
    <div className="showcase-live" aria-hidden="true">
      <div className="live-head"><span className="live-dot" />Live activity</div>
      <div className="ticker"><ul className="ticker-track">{rows.map(([t, d], i) => <li key={i}><span className="tick-icon" /><span><strong>{t}</strong><small>{d}</small></span></li>)}</ul></div>
      <div className="bars">{BARS.map((h, i) => <span key={i} style={{ '--h': `${h}%`, animationDelay: `${i * 0.25}s` }} />)}</div>
    </div>
  </aside>
}

export default function AuthLayout({ title, subtitle, children, footer }) {
  return <main className="auth-page">
    <Showcase />
    <section className="auth-panel">
      <div className="auth-card">
        <p className="auth-brand-mobile"><ShopifyMark size={24} /> E-Commerce Management</p>
        <h1>{title}</h1>
        {subtitle && <p className="auth-sub">{subtitle}</p>}
        {children}
        {footer && <p className="auth-foot">{footer}</p>}
      </div>
    </section>
  </main>
}
