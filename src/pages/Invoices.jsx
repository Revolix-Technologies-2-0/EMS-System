import { useState } from 'react'
import { useApp } from '../context/AppContext'
import useResource from '../hooks/useResource'
import useAction from '../hooks/useAction'
import { asList, asPage, qs, unwrap } from '../utils/api'
import { Button, DataTable, ErrorBox, Field, FormModal, LineItems, Loading, Modal, PageHeader, Pager, Panel, Pill } from '../components/ui'
import PaymentHistory from '../components/PaymentHistory'
import { date, first, label, money, num, subtract } from '../utils/format'

const BLANK = { productId: '', productName: '', quantity: '1', unitPrice: '' }
const STATUSES = ['PAID', 'PARTIAL', 'UNPAID', 'CANCELLED']
const totalOf = (i) => i.totalAmount
const balanceOf = (i) => subtract(i.totalAmount, i.paidAmount)

export default function Invoices() {
  const { api, isOwner } = useApp()
  const [filters, setFilters] = useState({ search: '', status: '', page: 1 })
  const { data, loading, error, reload } = useResource(`/invoices${qs({ search: filters.search, status: filters.status, page: filters.page, pageSize: 20 })}`)
  const { list, pagination } = asPage(data)
  const products = asList(useResource('/products/selling').data)
  const [creating, setCreating] = useState(false)
  const [items, setItems] = useState([{ ...BLANK }])
  const [detail, setDetail] = useState(null)
  const [paying, setPaying] = useState(false)
  const action = useAction()
  const set = (patch) => setFilters((f) => ({ ...f, page: 1, ...patch }))

  const create = async (form) => {
    const str = (k) => String(form.get(k) || '').trim() || undefined
    const body = {
      customerName: str('customerName'), customerPhone: str('customerPhone'), customerAddress: str('customerAddress'), notes: str('notes'),
      // Only an owner records money received from a customer; a worker's invoice never carries a payment.
      ...(isOwner ? { paymentMethod: str('paymentMethod'), paidAmount: form.get('paidAmount') ? Number(form.get('paidAmount')) : undefined } : {}),
      serviceCharges: form.get('serviceCharges') ? Number(form.get('serviceCharges')) : undefined,
      discount: form.get('discount') ? Number(form.get('discount')) : undefined,
      items: items.map((i) => ({ productId: i.productId, productName: i.productName || undefined, quantity: Number(i.quantity), unitPrice: Number(i.unitPrice) })),
    }
    const res = await action.run(() => api.post('/invoices', body), 'Invoice created')
    if (res.ok) { setCreating(false); reload() }
  }
  const load = async (id) => { try { setDetail(unwrap(await api.get(`/invoices/${id}`))) } catch { setDetail(null) } reload() }
  const open = async (inv) => { setDetail({ ...inv, loading: true }); await load(inv.id) }
  const pay = async (form) => {
    const res = await action.run(() => api.patch(`/invoices/${detail.id}/payment`, { amount: Number(form.get('amount')), paymentMethod: String(form.get('paymentMethod') || '').trim() || undefined, notes: String(form.get('notes') || '').trim() || undefined }), 'Payment recorded')
    if (res.ok) { setPaying(false); load(detail.id) }
  }
  const cancel = async () => {
    if (!window.confirm('Cancel this invoice? Stock will be returned to the warehouse.')) return
    const res = await action.run(() => api.post(`/invoices/${detail.id}/cancel`), 'Invoice cancelled')
    if (res.ok) load(detail.id)
  }

  return <>
    <PageHeader title="Invoices" description="Standalone sales invoices, separate from orders." actions={<Button variant="primary" onClick={() => { action.clearError(); setItems([{ ...BLANK }]); setCreating(true) }}>New invoice</Button>} />
    <Panel title="All invoices" toolbar={<>
      <label className="table-search"><input placeholder="Search customer or invoice no." aria-label="Search invoices" value={filters.search} onChange={(e) => set({ search: e.target.value })} /></label>
      <select aria-label="Filter by status" className="filter-select" value={filters.status} onChange={(e) => set({ status: e.target.value })}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
    </>} footer={<Pager page={filters.page} pages={first(pagination?.totalPages, pagination?.pages)} onPage={(page) => setFilters((f) => ({ ...f, page }))} />}>
      {loading ? <Loading /> : error ? <ErrorBox message={error} onRetry={reload} /> : <DataTable rows={list} empty="No invoices match" onRowClick={open} columns={[
        { key: 'n', header: 'Invoice', render: (i) => <strong>{first(i.invoiceNumber, i.id)}</strong> },
        { key: 'c', header: 'Customer', render: (i) => first(i.customerName, '—') },
        { key: 'd', header: 'Date', render: (i) => date(i.createdAt) },
        { key: 's', header: 'Status', render: (i) => <Pill value={i.status} /> },
        { key: 'b', header: 'Balance', align: 'right', render: (i) => money(balanceOf(i)) },
        { key: 't', header: 'Total', align: 'right', render: (i) => money(totalOf(i)) },
      ]} />}
    </Panel>

    {creating && <FormModal wide title="New invoice" onClose={() => setCreating(false)} onSubmit={create} busy={action.busy} error={action.error} submitLabel="Create invoice">
      <div className="form-row"><Field label="Customer name"><input name="customerName" required /></Field><Field label="Phone"><input name="customerPhone" type="tel" required /></Field></div>
      <LineItems items={items} onChange={setItems} products={products} blank={BLANK} fields={[
        { key: 'productId', label: 'Product', product: true, onPick: (p) => ({ productName: p?.name || '', unitPrice: p?.sellingPrice ?? p?.price ?? '' }) },
        { key: 'quantity', label: 'Qty' }, { key: 'unitPrice', label: 'Price' },
      ]} />
      <Field label="Customer address"><input name="customerAddress" /></Field>
      <div className="form-row">{isOwner && <Field label="Payment method"><input name="paymentMethod" placeholder="Cash" /></Field>}<Field label="Service charges"><input name="serviceCharges" type="number" min="0" step="0.01" /></Field></div>
      <div className="form-row"><Field label="Discount"><input name="discount" type="number" min="0" step="any" /></Field>{isOwner && <Field label="Paid now" hint="Optional. Cannot be more than the total."><input name="paidAmount" type="number" min="0" step="any" /></Field>}</div>
      {!isOwner && <p className="modal-note">Payments are recorded by an owner after the invoice is created.</p>}
      <Field label="Notes"><input name="notes" /></Field>
    </FormModal>}

    {detail && !paying && <Modal wide title={`Invoice ${first(detail.invoiceNumber, '')}`} onClose={() => setDetail(null)}>
      {detail.loading ? <Loading /> : <>
        <dl className="detail-list">
          <div><dt>Customer</dt><dd>{first(detail.customerName, '—')}</dd></div>
          <div><dt>Status</dt><dd><Pill value={detail.status} /></dd></div>
          <div><dt>Total</dt><dd>{money(totalOf(detail))}</dd></div>
          <div><dt>Balance</dt><dd>{money(balanceOf(detail))}</dd></div>
        </dl>
        <DataTable rows={asList(detail.items)} empty="No items" columns={[
          { key: 'p', header: 'Product', render: (i) => first(i.productName, i.product?.name) },
          { key: 'q', header: 'Qty', align: 'right', render: (i) => num(i.quantity) },
          { key: 'u', header: 'Price', align: 'right', render: (i) => money(i.unitPrice) },
          { key: 't', header: 'Line total', align: 'right', render: (i) => money(i.totalPrice) },
        ]} />
        {isOwner && <PaymentHistory path={`/invoices/${detail.id}/payments`} version={`${detail.paidAmount}-${detail.status}`} />}
        {action.error && <p className="form-error" role="alert">{action.error}</p>}
        <div className="modal-actions">
          <Button onClick={() => setDetail(null)}>Close</Button>
          {isOwner && String(first(detail.status, '')).toUpperCase() !== 'CANCELLED' && <>
            <Button onClick={() => { action.clearError(); setPaying(true) }}>Record payment</Button>
            <Button className="danger-button" busy={action.busy} onClick={cancel}>Cancel invoice</Button>
          </>}
        </div>
      </>}
    </Modal>}
    {paying && <FormModal title="Record payment" onClose={() => setPaying(false)} onSubmit={pay} busy={action.busy} error={action.error} submitLabel="Save payment">
      <Field label="Amount" hint={`Balance: ${money(balanceOf(detail))}`}><input name="amount" type="number" min="0.01" max={Math.max(Number(balanceOf(detail)) || 0, 0.01)} step="0.01" required /></Field>
      <Field label="Payment method"><input name="paymentMethod" placeholder="Cash" /></Field>
      <Field label="Note (optional)"><input name="notes" /></Field>
    </FormModal>}
  </>
}
