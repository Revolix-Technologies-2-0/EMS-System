import { useEffect, useRef } from 'react'
import { label } from '../../utils/format'

export function PageHeader({ title, description, actions }) {
  return <div className="page-heading">
    <div><h1>{title}</h1>{description && <p className="page-description">{description}</p>}</div>
    {actions && <div className="heading-actions">{actions}</div>}
  </div>
}

export function Button({ variant = 'secondary', busy, children, ...props }) {
  return <button type="button" {...props} disabled={props.disabled || busy} className={`${variant}-button ${props.className || ''}`}>{busy ? 'Please wait…' : children}</button>
}

const TONES = {
  PAID: 'active', DELIVERED: 'active', FULFILLED: 'active', ACTIVE: 'active', COMPLETED: 'active', FINISHED_GOOD: 'active',
  PARTIAL: 'draft', PENDING: 'draft', PROCESSING: 'draft', PACKING: 'draft', UNPAID: 'draft', UNFULFILLED: 'draft', UNRESOLVED: 'draft', DRAFT: 'draft',
  CANCELLED: 'danger', CANCELED: 'danger', FAILED: 'danger',
  DISPATCHED: 'info', SHIPPED: 'info', RAW_MATERIAL: 'info',
}
export function Pill({ value }) {
  const key = String(value ?? '').toUpperCase()
  return <span className={`status-pill status-${TONES[key] || 'archived'}`}><i />{label(value)}</span>
}

export function Loading({ text = 'Loading…' }) { return <div className="state-box" role="status">{text}</div> }
export function ErrorBox({ message, onRetry }) {
  return <div className="state-box state-error" role="alert"><p>{message}</p>{onRetry && <Button onClick={onRetry}>Try again</Button>}</div>
}
export function Empty({ title, children }) { return <div className="empty-state"><strong>{title}</strong>{children && <p>{children}</p>}</div> }

export function Panel({ title, toolbar, children, footer }) {
  return <section className="products-panel panel">
    {(title || toolbar) && <div className="table-toolbar panel-head">{title && (typeof title === 'string' ? <h2 className="panel-title">{title}</h2> : title)}{toolbar && <div className="table-tools">{toolbar}</div>}</div>}
    {children}
    {footer}
  </section>
}

// columns: [{ key, header, render?(row), align? }]
export function DataTable({ columns, rows, rowKey = 'id', onRowClick, empty = 'Nothing here yet' }) {
  if (!rows.length) return <Empty title={empty} />
  return <div className="table-scroll"><table className="product-table data-table">
    <thead><tr>{columns.map((c) => <th key={c.key} className={c.align === 'right' ? 'price-heading' : ''}>{c.header}</th>)}</tr></thead>
    <tbody>{rows.map((row, i) => <tr key={row[rowKey] ?? i} className={onRowClick ? 'row-clickable' : ''}>
      {columns.map((c, ci) => <td key={c.key} className={c.align === 'right' ? 'price-cell' : ''}>
        {onRowClick && ci === 0
          ? <button type="button" className="link-cell" onClick={() => onRowClick(row)}>{c.render ? c.render(row) : row[c.key]}</button>
          : (c.render ? c.render(row) : (row[c.key] ?? '—'))}
      </td>)}
    </tr>)}</tbody>
  </table></div>
}

export function Pager({ page, pages, onPage }) {
  if (!pages || pages <= 1) return null
  return <div className="table-footer"><span>Page {page} of {pages}</span><div>
    <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">‹</button>
    <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">›</button>
  </div></div>
}

export function Modal({ title, onClose, children, wide }) {
  const ref = useRef()
  useEffect(() => {
    const previous = document.activeElement
    const node = ref.current
    node?.querySelector('input, select, textarea, button:not(.modal-close)')?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab' && node) {
        const items = [...node.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)')]
        if (!items.length) return
        const [a, z] = [items[0], items[items.length - 1]]
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); previous?.focus?.() }
  }, [onClose])
  return <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
    <section ref={ref} className={`product-modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-heading"><h2>{title}</h2><button type="button" className="modal-close" onClick={onClose} aria-label="Close">×</button></div>
      {children}
    </section>
  </div>
}

export function Field({ label: text, children, hint }) {
  return <label className="field">{text}{children}{hint && <small>{hint}</small>}</label>
}

// Form wrapper with submit/cancel buttons and error display.
export function FormModal({ title, onClose, onSubmit, submitLabel = 'Save', busy, error, children, wide }) {
  return <Modal title={title} onClose={onClose} wide={wide}>
    <form className="modal-form" onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }}>
      {children}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="modal-actions"><Button onClick={onClose}>Cancel</Button><button type="submit" className="primary-button" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button></div>
    </form>
  </Modal>
}

export function Stat({ title, value, hint }) {
  return <div className="stat-tile"><small>{title}</small><strong>{value}</strong>{hint && <span>{hint}</span>}</div>
}

export function Tabs({ tabs, value, onChange, label: aria }) {
  return <div className="tabs" role="tablist" aria-label={aria}>{tabs.map((t) => {
    const id = t.value ?? t
    return <button key={id} type="button" role="tab" aria-selected={value === id} className={`tab-button ${value === id ? 'tab-selected' : ''}`} onClick={() => onChange(id)}>{t.label ?? t}</button>
  })}</div>
}


// Editable rows for order/invoice/purchase items.
// fields: [{ key, label, type?, step?, product? }]; `product: true` renders a product picker that can fill siblings.
export function LineItems({ items, onChange, products, fields, blank, addLabel = 'Add item' }) {
  const set = (i, patch) => onChange(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)))
  return <fieldset className="line-items">
    <legend>Items</legend>
    {items.map((item, i) => <div className="line-row" key={i} style={{ gridTemplateColumns: `repeat(${fields.length}, minmax(0, 1fr)) auto` }}>
      {fields.map((f) => <label key={f.key} className="field">{f.label}
        {f.product
          ? <select required value={item[f.key]} onChange={(e) => { const p = products.find((x) => String(x.id) === e.target.value); set(i, { [f.key]: e.target.value, ...(f.onPick ? f.onPick(p) : {}) }) }}>
              <option value="">Select product</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}{p.sku ? ` (${p.sku})` : ''}</option>)}
            </select>
          : <input required={!f.optional} type={f.type || 'number'} min={f.type === 'text' ? undefined : 0} step={f.step || 'any'} value={item[f.key] ?? ''} onChange={(e) => set(i, { [f.key]: e.target.value })} />}
      </label>)}
      <button type="button" className="icon-button remove-row" aria-label={`Remove item ${i + 1}`} disabled={items.length === 1} onClick={() => onChange(items.filter((_, idx) => idx !== i))}>×</button>
    </div>)}
    <Button onClick={() => onChange([...items, { ...blank }])}>{addLabel}</Button>
  </fieldset>
}
