import { useState } from 'react'
import { useApp } from '../context/AppContext'
import useResource from '../hooks/useResource'
import useAction from '../hooks/useAction'
import { asList, downloadFile, getApiErrorMessage, qs, unwrap } from '../utils/api'
import { Button, DataTable, ErrorBox, Field, FormModal, Loading, PageHeader, Pager, Panel } from '../components/ui'
import { dateTime, first, label, num } from '../utils/format'

// Same reasons Shopify offers when adjusting inventory (the backend rejects anything else).
const REASONS = ['Correction', 'Count', 'Received', 'Return restock', 'Damaged', 'Promotion or donation', 'Theft or loss']

const EMPTY_FILTERS = { from: '', to: '' }
// Dates are picked in the browser's local time; the backend gets exact instants (start / end of the local day).
// A date counts only when it is complete (yyyy-mm-dd) and a sensible year; half-typed values are ignored, never sent.
const validDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number(d.slice(0, 4)) >= 1970 && Number(d.slice(0, 4)) <= 2100 && !Number.isNaN(new Date(`${d}T00:00:00`).getTime())
const showDay = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const rangeText = (from, to) => (validDay(from) && validDay(to) ? `from ${showDay(from)} to ${showDay(to)}` : validDay(from) ? `from ${showDay(from)} onwards` : validDay(to) ? `up to ${showDay(to)}` : '')
const startOfDay = (d) => (validDay(d) ? new Date(`${d}T00:00:00`).toISOString() : '')
const endOfDay = (d) => (validDay(d) ? new Date(`${d}T23:59:59.999`).toISOString() : '')

export default function Inventory() {
  const { api, isOwner, notify } = useApp()
  const [pageSize, setPageSize] = useState(50)
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [exporting, setExporting] = useState(false)
  const filterQuery = { from: startOfDay(filters.from), to: endOfDay(filters.to) }
  const backwards = validDay(filters.from) && validDay(filters.to) && filters.from > filters.to
  const moves = useResource(backwards ? null : `/inventory/movements/history${qs({ ...filterQuery, page, pageSize })}`)
  const history = unwrap(moves.data) || {}
  const changeFilter = (key, value) => { setFilters((f) => ({ ...f, [key]: value })); setPage(1) }
  const filtered = Boolean(filterQuery.from || filterQuery.to)
  const range = rangeText(filters.from, filters.to)
  const hasInput = Object.values(filters).some(Boolean)
  const exportCsv = async () => {
    setExporting(true)
    try { await downloadFile(`/inventory/movements/export${qs(filterQuery)}`, 'inventory-movements.csv') } catch (err) { notify(getApiErrorMessage(err), 'error') } finally { setExporting(false) }
  }
  const products = asList(useResource('/products').data)
  const [dialog, setDialog] = useState(false)
  const [productId, setProductId] = useState('')
  const action = useAction()
  const open = () => { action.clearError(); setProductId(''); setDialog(true) }
  const chosen = products.find((p) => p.id === productId)
  const pool = products.filter((p) => p.classification !== 'UNRESOLVED')

  const submit = async (form) => {
    const res = await action.run(() => api.post('/inventory/adjustments', {
      productId,
      quantityChange: Number(form.get('quantityChange')),
      reason: String(form.get('reason')),
      reference: String(form.get('reference') || '').trim() || undefined,
    }), 'Stock updated')
    if (res.ok) { setDialog(false); moves.reload() }
  }

  return <>
    <PageHeader title="Inventory" description="Stock added, used and sold, plus Shopify-listed sync updates." actions={isOwner && <Button variant="primary" onClick={open}>Add stock</Button>} />
    <Panel title="Stock movements" toolbar={<div className="movement-filters">
      <label className="inline-field">From<input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => changeFilter('from', e.target.value)} /></label>
      <label className="inline-field">To<input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => changeFilter('to', e.target.value)} /></label>
      <label className="inline-field">Show<select value={pageSize} onChange={(e) => { setPageSize(e.target.value === 'all' ? 'all' : Number(e.target.value)); setPage(1) }}>{[25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}<option value="all">All</option></select></label>
      {hasInput && <Button onClick={() => { setFilters(EMPTY_FILTERS); setPage(1) }}>Clear filters</Button>}
      <Button onClick={exportCsv} disabled={exporting || backwards}>{exporting ? 'Preparing…' : 'Export CSV'}</Button>
    </div>}>
      {backwards ? <p className="movement-count">The From date is after the To date. Pick a From date that is on or before the To date.</p> : moves.loading ? <Loading /> : moves.error ? <ErrorBox message={moves.error} onRetry={moves.reload} /> : <DataTable rows={asList(history.items)} empty={filtered ? `No movements ${range}` : 'No stock movement yet'} columns={[
        { key: 'd', header: 'When', render: (m) => dateTime(m.createdAt) },
        { key: 'p', header: 'Product', render: (m) => first(m.product?.name, m.productId) },
        { key: 't', header: 'Type', render: (m) => label(m.type) },
        { key: 'b', header: 'Stock type', render: (m) => label(m.bucket) },
        { key: 'q', header: 'Change', align: 'right', render: (m) => { const q = Number(m.quantityChange || 0); return <span className={q < 0 ? 'inventory-zero' : ''}>{q > 0 ? '+' : ''}{num(q)}</span> } },
        { key: 'r', header: 'Reason', render: (m) => first(m.reason, '—') },
        { key: 'ref', header: 'Reference', render: (m) => first(m.reference, '—') },
        { key: 'a', header: 'By', render: (m) => first(m.actor?.name, '—') },
      ]} />}
      {!moves.loading && !moves.error && history.total > 0 && <p className="movement-count">{pageSize === 'all' ? `Showing all ${num(history.total)} movements` : `Showing ${(history.page - 1) * history.pageSize + 1}–${(history.page - 1) * history.pageSize + asList(history.items).length} of ${num(history.total)} movements`}{filtered ? ` — ${range}` : ' — all time'}</p>}
      <Pager page={history.page || 1} pages={history.totalPages} onPage={setPage} />
    </Panel>
    {dialog && <FormModal title="Add stock" onClose={() => setDialog(false)} onSubmit={submit} busy={action.busy} error={action.error}>
      <Field label="Product"><select required value={productId} onChange={(e) => setProductId(e.target.value)}><option value="" disabled>Select product</option>{pool.map((p) => <option key={p.id} value={p.id}>{p.name}{p.sku ? ` (${p.sku})` : ''}</option>)}</select></Field>
      <Field label="Adjust by" hint={`Use a plus number to add stock and a minus sign to remove it.${chosen ? ` Unit: ${label(chosen.unit)}.` : ''}`}><input name="quantityChange" type="number" step="any" required /></Field>
      <Field label="Reason"><select name="reason" defaultValue="Received">{REASONS.map((r) => <option key={r} value={r}>{r}</option>)}</select></Field>
      <Field label="Reference document (optional)" hint="For example a purchase order or invoice number."><input name="reference" maxLength={255} /></Field>
      <p className="modal-note">Who made the change and when is saved automatically in recent movements.</p>
    </FormModal>}
  </>
}
