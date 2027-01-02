import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import useResource from '../hooks/useResource'
import useAction from '../hooks/useAction'
import { asList, asPage, qs, unwrap } from '../utils/api'
import { Button, DataTable, ErrorBox, Field, FormModal, Loading, Modal, PageHeader, Pager, Panel, Pill } from '../components/ui'
import PaymentHistory from '../components/PaymentHistory'
import OrderInvoiceForm from '../components/OrderInvoiceForm'
import { date, first, label, money, num, subtract } from '../utils/format'

const ORDER_STATUSES = [
  'UNFULFILLED', 'PARTIALLY_FULFILLED', 'FULFILLED', 'IN_PROGRESS', 'ON_HOLD',
  'SCHEDULED', 'REQUEST_DECLINED', 'FULFILLMENT_NOT_REQUIRED', 'PENDING', 'CONFIRMED',
  'PROCESSING', 'READY_FOR_PICKUP', 'PACKED', 'DISPATCHED', 'DELIVERED', 'RETURNED', 'COMPLETED', 'CANCELLED',
]
const orderLabel = (value) => value === 'FULFILLMENT_NOT_REQUIRED' ? 'Not required' : value
const orderBadge = ({ orderStatus, order }) => {
  const fallback = order?.channel === 'SHOPIFY' && order.status !== 'CANCELLED'
    ? order.fulfillmentStatus || order.status
    : order?.status
  const value = orderStatus ?? fallback
  return value ? <Pill value={orderLabel(value)} /> : '\u2014'
}
const PAYMENT_STATUSES = ['PAID', 'PARTIAL', 'UNPAID', 'CANCELLED', 'REFUNDED', 'PARTIALLY_REFUNDED']
const totalOf = (i) => i.totalAmount
const balanceOf = (i) => subtract(i.totalAmount, i.paidAmount)
const isPendingCod = (invoice) => invoice.order?.channel === 'SHOPIFY' && invoice.status === 'UNPAID' && invoice.order.financialStatus === 'PENDING_COD'
const invoiceStatusBadge = (invoice) => {
  return isPendingCod(invoice)
    ? <span className="status-pill status-draft"><i />COD, payment pending</span>
    : <Pill value={invoice.status} />
}

export default function Invoices() {
  const { api, isOwner } = useApp()
  const [filters, setFilters] = useState({ search: '', orderStatus: '', status: '', page: 1 })
  const { data, loading, error, reload } = useResource(`/invoices${qs({ ...filters, pageSize: 20 })}`)
  useEffect(() => {
    window.addEventListener('focus', reload)
    return () => window.removeEventListener('focus', reload)
  }, [reload])
  const { list, pagination } = asPage(data)
  const [creating, setCreating] = useState(false)
  const [picked, setPicked] = useState(null)
  const [detail, setDetail] = useState(null)
  const [paying, setPaying] = useState(false)
  const action = useAction()
  const set = (patch) => setFilters((f) => ({ ...f, page: 1, ...patch }))

  // An invoice is always made for an order: pick one that has no live invoice yet, then fill in the bill.
  const startInvoice = async (orderId) => {
    setPicked({ loading: true })
    try { setPicked(unwrap(await api.get(`/orders/${orderId}`))) } catch { setPicked(null) }
  }
  const load = async (id) => { try { setDetail(unwrap(await api.get(`/invoices/${id}`))) } catch { setDetail(null) } reload() }
  const open = async (inv) => { setDetail({ ...inv, loading: true }); await load(inv.id) }
  const pay = async (form) => {
    const res = await action.run(() => api.patch(`/invoices/${detail.id}/payment`, { amount: Number(form.get('amount')), paymentMethod: String(form.get('paymentMethod') || '').trim() || undefined, notes: String(form.get('notes') || '').trim() || undefined }), 'Payment recorded')
    if (res.ok) { setPaying(false); load(detail.id) }
  }
  const cancel = async () => {
    if (!window.confirm(detail.order ? `Cancel this invoice? Stock stays with order ${detail.order.orderNumber}.` : 'Cancel this invoice? Stock will be returned.')) return
    const res = await action.run(() => api.post(`/invoices/${detail.id}/cancel`), 'Invoice cancelled')
    if (res.ok) load(detail.id)
  }

  return <>
    <PageHeader title="Invoices" description="The bill for an order: prices, discount and payments. Each invoice is made from an order." actions={<Button variant="primary" onClick={() => { action.clearError(); setPicked(null); setCreating(true) }}>New invoice</Button>} />
    <Panel title="All invoices" toolbar={<>
      <label className="table-search"><input placeholder="Search customer or invoice no." aria-label="Search invoices" value={filters.search} onChange={(e) => set({ search: e.target.value })} /></label>
      <select aria-label="Filter by order status" className="filter-select" value={filters.orderStatus} onChange={(e) => set({ orderStatus: e.target.value })}>
        <option value="">All order statuses</option>
        {ORDER_STATUSES.map((s) => <option key={s} value={s}>{label(orderLabel(s))}</option>)}
      </select>
      <select aria-label="Filter by payment" className="filter-select" value={filters.status} onChange={(e) => set({ status: e.target.value })}>
        <option value="">All payment statuses</option>
        {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
      </select>
    </>} footer={<Pager page={filters.page} pages={first(pagination?.totalPages, pagination?.pages)} onPage={(page) => setFilters((f) => ({ ...f, page }))} />}>
      {loading ? <Loading /> : error ? <ErrorBox message={error} onRetry={reload} /> : <DataTable rows={list} empty="No invoices match" onRowClick={open} columns={[
        { key: 'n', header: 'Invoice', render: (i) => <strong>{first(i.invoiceNumber, i.id)}</strong> },
        { key: 'c', header: 'Customer', render: (i) => first(i.customerName, '—') },
        { key: 'd', header: 'Date', render: (i) => date(i.createdAt) },
        { key: 's', header: 'Status', render: orderBadge },
        { key: 'payment', header: 'Payment', render: invoiceStatusBadge },
        { key: 'b', header: 'Balance', align: 'right', render: (i) => money(balanceOf(i)) },
        { key: 't', header: 'Total', align: 'right', render: (i) => money(totalOf(i)) },
      ]} />}
    </Panel>

    {creating && !picked && <OrderPicker onClose={() => setCreating(false)} onPick={startInvoice} />}
    {creating && picked && !picked.loading && <OrderInvoiceForm order={picked} onClose={() => { setCreating(false); setPicked(null) }} onCreated={() => { setCreating(false); setPicked(null); reload() }} />}
    {detail && !paying && <Modal wide title={`Invoice ${first(detail.invoiceNumber, '')}`} onClose={() => setDetail(null)}>
      {detail.loading ? <Loading /> : <>
        <dl className="detail-list">
          <div><dt>Customer</dt><dd>{first(detail.customerName, '—')}</dd></div>
          <div><dt>Status</dt><dd>{orderBadge(detail)}</dd></div>
          <div><dt>Payment</dt><dd>{invoiceStatusBadge(detail)}</dd></div>
          {detail.order && <div><dt>{detail.order.channel === 'SHOPIFY' ? 'Shopify order' : 'Order'}</dt><dd>{detail.order.channel === 'SHOPIFY' ? <span className="shopify-order-tag">Shopify order {first(detail.order.orderNumber, '')}</span> : detail.order.orderNumber}</dd></div>}
          <div><dt>Total</dt><dd>{money(totalOf(detail))}</dd></div>
          <div><dt>Balance</dt><dd>{money(balanceOf(detail))}</dd></div>
        </dl>
        <DataTable rows={asList(detail.items)} empty="No items" columns={[
          { key: 'p', header: 'Product', render: (i) => first(i.productName, i.product?.name) },
          { key: 'q', header: 'Qty', align: 'right', render: (i) => num(i.quantity) },
          { key: 'u', header: 'Price', align: 'right', render: (i) => money(i.unitPrice) },
          { key: 't', header: 'Line total', align: 'right', render: (i) => money(i.totalPrice) },
        ]} />
        {(isOwner || detail.order?.channel === 'SHOPIFY') && <PaymentHistory path={`/invoices/${detail.id}/payments`} version={`${detail.paidAmount}-${detail.status}`} />}
        {action.error && <p className="form-error" role="alert">{action.error}</p>}
        <div className="modal-actions">
          <Button onClick={() => setDetail(null)}>Close</Button>
          {detail.order?.channel === 'SHOPIFY' && <Button onClick={() => load(detail.id)}>Refresh status</Button>}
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

function OrderPicker({ onClose, onPick }) {
  const { data, loading, error, reload } = useResource('/orders?invoiceable=true&limit=100')
  const { list } = asPage(data)
  return <Modal wide title="New invoice: choose an order" onClose={onClose}>
    <p className="modal-note">An invoice is made for an order. Only orders without an invoice are shown. Click an order, or its Create invoice button.</p>
    {loading ? <Loading /> : error ? <ErrorBox message={error} onRetry={reload} /> : <DataTable rows={list} empty="No orders waiting for an invoice. Make an order first." onRowClick={(o) => onPick(o.id)} columns={[
      { key: 'n', header: 'Order', render: (o) => <strong>{first(o.orderNumber, o.id)}</strong> },
      { key: 'c', header: 'Customer', render: (o) => first(o.customerName, '—') },
      { key: 'd', header: 'Date', render: (o) => date(o.createdAt) },
      { key: 'a', header: '', align: 'right', render: (o) => <Button variant="primary" onClick={(e) => { e.stopPropagation(); onPick(o.id) }}>Create invoice</Button> },
    ]} />}
    <div className="modal-actions"><Button onClick={onClose}>Cancel</Button></div>
  </Modal>
}
