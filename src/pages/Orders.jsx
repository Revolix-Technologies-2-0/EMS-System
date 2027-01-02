import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import useResource from '../hooks/useResource'
import useAction from '../hooks/useAction'
import { asList, asPage, qs, unwrap } from '../utils/api'
import { Button, DataTable, ErrorBox, Field, FormModal, LineItems, Loading, Modal, PageHeader, Pager, Panel, Pill } from '../components/ui'
import PaymentHistory from '../components/PaymentHistory'
import OrderInvoiceForm from '../components/OrderInvoiceForm'
import { date, first, label, money, num, subtract } from '../utils/format'

const STATUSES = ['PENDING', 'CONFIRMED', 'PROCESSING', 'READY_FOR_PICKUP', 'DISPATCHED', 'DELIVERED', 'COMPLETED']
const FULFILLMENT = ['UNFULFILLED', 'PACKED', 'DISPATCHED', 'DELIVERED', 'RETURNED']
const BLANK = { productId: '', productName: '', quantity: '1' }
const status = (o) => o.status
const SHOPIFY_FULFILLMENT = [
  'UNFULFILLED', 'PARTIALLY_FULFILLED', 'FULFILLED', 'IN_PROGRESS',
  'ON_HOLD', 'SCHEDULED', 'REQUEST_DECLINED', 'FULFILLMENT_NOT_REQUIRED',
]
const statusLabel = (value) => value === 'FULFILLMENT_NOT_REQUIRED' ? 'Not required' : value
const tableStatus = (order) => order.channel === 'SHOPIFY' && order.status !== 'CANCELLED'
  ? statusLabel(order.fulfillmentStatus || order.status)
  : order.status

const statusQuery = (value) => {
  if (!value || value === 'CANCELLED') return { status: value }
  if (SHOPIFY_FULFILLMENT.includes(value)) return { channel: 'SHOPIFY', fulfillmentStatus: value }
  return { channel: 'INVENTORY_APP', status: value }
}
const totalOf = (o) => o.totalAmount
const balanceOf = (o) => subtract(o.totalAmount, o.paidAmount)
const isCancelled = (o) => /cancel/i.test(String(status(o) || ''))
// Money (totals, payments, profit) belongs to Invoices. Only orders that arrive from Shopify carry it, so only those show it.
const hasMoney = (o) => o?.channel === 'SHOPIFY'
const liveInvoice = (o) => asList(o?.invoices).find((i) => !/cancel/i.test(String(i.status || '')))
const hasInvoice = (o) => {
  const latest = asList(o?.invoices)[0]
  if (!latest) return false
  if (String(latest.status).toUpperCase() !== 'CANCELLED') return true
  return isCancelled(o) || String(o.financialStatus).toUpperCase() === 'REFUNDED'
}
const canGenerateInvoice = (o) => o.channel === 'SHOPIFY' && !hasInvoice(o)

export default function Orders() {
  const { api, isOwner } = useApp()
  const [filters, setFilters] = useState({ search: '', status: '', page: 1 })
  const { data, loading, error, reload } = useResource(`/orders${qs({ search: filters.search, page: filters.page, ...statusQuery(filters.status), limit: 20 })}`)
  useEffect(() => {
    window.addEventListener('focus', reload)
    return () => window.removeEventListener('focus', reload)
  }, [reload])
  const { list, pagination } = asPage(data)
  const products = asList(useResource('/products/selling').data)
  const [creating, setCreating] = useState(false)
  const [items, setItems] = useState([{ ...BLANK }])
  const [detail, setDetail] = useState(null)
  const [dialog, setDialog] = useState(null) // 'status' | 'payment'
  const action = useAction()
  const invoiceAction = useAction()
  const set = (patch) => setFilters((f) => ({ ...f, page: 1, ...patch }))

  const create = async (form) => {
    const str = (k) => String(form.get(k) || '').trim() || undefined
    // A simple record: who ordered and what. No prices or calculations (those are done in Invoices).
    const body = {
      customerName: str('customerName'), customerPhone: str('customerPhone'),
      shippingAddress: str('shippingAddress'), city: str('city'), notes: str('notes'),
      items: items.map((i) => ({ productId: i.productId, productName: i.productName || undefined, quantity: Number(i.quantity) })),
    }
    const res = await action.run(() => api.post('/orders', body), 'Order created')
    if (res.ok) { setCreating(false); reload() }
  }
  const refreshDetail = async (id) => { try { setDetail(unwrap(await api.get(`/orders/${id}`))) } catch { setDetail(null) } reload() }
  const open = async (o) => { setDetail({ ...o, loading: true }); await refreshDetail(o.id) }
  const updateStatus = async (form) => {
    const body = { status: form.get('status'), fulfillmentStatus: form.get('fulfillmentStatus') }
    const courier = String(form.get('courierName') || '').trim(); const tracking = String(form.get('trackingNumber') || '').trim()
    if (courier) body.courierName = courier
    if (tracking) body.trackingNumber = tracking
    const res = await action.run(() => api.patch(`/orders/${detail.id}/status`, body), 'Order status updated')
    if (res.ok) { setDialog(null); refreshDetail(detail.id) }
  }
  const addPayment = async (form) => {
    const res = await action.run(() => api.post(`/orders/${detail.id}/payments`, { amount: Number(form.get('amount')), paymentMethod: String(form.get('paymentMethod') || '').trim() || undefined, notes: String(form.get('notes') || '').trim() || undefined }), 'Payment recorded')
    if (res.ok) { setDialog(null); refreshDetail(detail.id) }
  }
  const cancel = async () => {
    if (!window.confirm('Cancel this order? Stock will be returned.')) return
    const res = await action.run(() => api.post(`/orders/${detail.id}/cancel`), 'Order cancelled')
    if (res.ok) refreshDetail(detail.id)
  }
  const generateInvoice = async (order) => {
    const res = await invoiceAction.run(() => api.post('/invoices', { orderId: order.id }), 'Invoice generated')
    if (!res.ok) return
    reload()
    if (detail?.id === order.id) await refreshDetail(order.id)
  }

  return <>
    <PageHeader title="Orders" description="A simple record of what each customer ordered. Bills, prices and calculations are in Invoices." actions={<Button variant="primary" onClick={() => { action.clearError(); setItems([{ ...BLANK }]); setCreating(true) }}>New order</Button>} />
    <Panel title="All orders" toolbar={<>
      <label className="table-search"><input placeholder="Search customer or order no." aria-label="Search orders" value={filters.search} onChange={(e) => set({ search: e.target.value })} /></label>
      <select aria-label="Filter by status" className="filter-select" value={filters.status} onChange={(e) => set({ status: e.target.value })}>
        <option value="">All statuses</option>
        <option value="CANCELLED">Cancelled</option>
        <optgroup label="Shopify fulfillment">
          {SHOPIFY_FULFILLMENT.map((s) => <option key={s} value={s}>{label(statusLabel(s))}</option>)}
        </optgroup>
        <optgroup label="Inventory app">
          {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </optgroup>
      </select>
    </>} footer={<Pager page={filters.page} pages={first(pagination?.totalPages, pagination?.pages)} onPage={(page) => setFilters((f) => ({ ...f, page }))} />}>
      {loading ? <Loading /> : error ? <ErrorBox message={error} onRetry={reload} /> : <DataTable rows={list} empty="No orders match" onRowClick={open} columns={[
        { key: 'n', header: 'Order', render: (o) => <strong>{first(o.orderNumber, o.id)}</strong> },
        { key: 'c', header: 'Customer', render: (o) => first(o.customerName, '—') },
        { key: 'd', header: 'Date', render: (o) => date(o.createdAt) },
        { key: 's', header: 'Status', render: (o) => <Pill value={tableStatus(o)} /> },
        { key: 'f', header: 'Payment', render: (o) => (hasMoney(o) ? <Pill value={o.financialStatus} /> : '—') },
        ...(list.some((o) => o.channel === 'SHOPIFY') ? [{ key: 'i', header: 'Invoice', render: (o) => canGenerateInvoice(o) ? <Button className="row-actions row-generate-invoice" busy={invoiceAction.busy} onClick={() => generateInvoice(o)}>Generate Invoice</Button> : null }] : []),
        { key: 'b', header: 'Balance', align: 'right', render: (o) => (hasMoney(o) ? money(balanceOf(o)) : '—') },
        { key: 't', header: 'Total', align: 'right', render: (o) => (hasMoney(o) ? money(totalOf(o)) : '—') },
      ]} />}
    </Panel>
    {invoiceAction.error && <p className="form-error" role="alert">{invoiceAction.error}</p>}

    {creating && <FormModal wide title="New order" onClose={() => setCreating(false)} onSubmit={create} busy={action.busy} error={action.error} submitLabel="Create order">
      <div className="form-row"><Field label="Customer name"><input name="customerName" required /></Field><Field label="Phone"><input name="customerPhone" type="tel" required /></Field></div>
      <div className="form-row"><Field label="City"><input name="city" /></Field><Field label="Shipping address"><input name="shippingAddress" /></Field></div>
      <LineItems items={items} onChange={setItems} products={products} blank={BLANK} fields={[
        { key: 'productId', label: 'Product', product: true, onPick: (p) => ({ productName: p?.name || '' }) },
        { key: 'quantity', label: 'Qty' },
      ]} />
      <Field label="Notes"><input name="notes" /></Field>
    </FormModal>}

    {detail && !dialog && <Modal wide title={`Order ${first(detail.orderNumber, '')}`} onClose={() => setDetail(null)}>
      {detail.loading ? <Loading /> : <>
        <dl className="detail-list">
          <div><dt>Customer</dt><dd>{first(detail.customerName, '—')}<br /><small>{[detail.customerPhone, detail.city].filter(Boolean).join(' · ')}</small></dd></div>
          <div><dt>Status</dt><dd><Pill value={status(detail)} /></dd></div>
          {hasMoney(detail) && <><div><dt>Total</dt><dd>{money(totalOf(detail))}</dd></div>
          <div><dt>Balance</dt><dd>{money(balanceOf(detail))}</dd></div>
          <div><dt>Paid</dt><dd>{money(detail.paidAmount)}</dd></div>
          <div><dt>Payment</dt><dd><Pill value={detail.financialStatus} /></dd></div></>}
          <div><dt>Fulfillment</dt><dd><Pill value={detail.fulfillmentStatus} /></dd></div>
          {detail.notes && <div><dt>Notes</dt><dd>{detail.notes}</dd></div>}
          {asList(detail.invoices).length > 0 && <div><dt>Invoice</dt><dd>{asList(detail.invoices).map((i) => <span key={i.id}>{i.invoiceNumber} <Pill value={i.status} /> </span>)}</dd></div>}
          {(detail.courierName || detail.trackingNumber) && <div><dt>Shipment</dt><dd>{[detail.courierName, detail.trackingNumber].filter(Boolean).join(' · ')}</dd></div>}
        </dl>
        <h3 className="sub-heading">Items</h3>
        <DataTable rows={asList(detail.items)} empty="No items" columns={[
          { key: 'p', header: 'Product', render: (i) => first(i.productName, i.product?.name) },
          { key: 'q', header: 'Qty', align: 'right', render: (i) => num(i.quantity) },
          ...(hasMoney(detail) ? [{ key: 'u', header: 'Price', align: 'right', render: (i) => money(i.unitPrice) }] : []),
        ]} />
        {isOwner && hasMoney(detail) && <PaymentHistory path={`/orders/${detail.id}/payments`} version={`${detail.paidAmount}-${detail.status}`} />}
        {action.error && <p className="form-error" role="alert">{action.error}</p>}
        {invoiceAction.error && <p className="form-error" role="alert">{invoiceAction.error}</p>}
        <div className="modal-actions">
          <Button onClick={() => setDetail(null)}>Close</Button>
          {canGenerateInvoice(detail) && <Button busy={invoiceAction.busy} onClick={() => generateInvoice(detail)}>Generate Invoice</Button>}
          {!isCancelled(detail) && <Button onClick={() => { action.clearError(); setDialog('status') }}>Update status</Button>}
          {!isCancelled(detail) && !hasMoney(detail) && !liveInvoice(detail) && <Button variant="primary" onClick={() => { action.clearError(); setDialog('invoice') }}>Create invoice</Button>}
          {isOwner && !isCancelled(detail) && <>{hasMoney(detail) && <Button onClick={() => { action.clearError(); setDialog('payment') }}>Record payment</Button>}<Button className="danger-button" busy={action.busy} onClick={cancel}>Cancel order</Button></>}
        </div>
      </>}
    </Modal>}

    {dialog === 'status' && <FormModal title="Update order status" onClose={() => setDialog(null)} onSubmit={updateStatus} busy={action.busy} error={action.error}>
      <StatusFields order={detail} />
    </FormModal>}
    {dialog === 'invoice' && <OrderInvoiceForm order={detail} onClose={() => setDialog(null)} onCreated={() => { setDialog(null); refreshDetail(detail.id) }} />}
    {dialog === 'payment' && <FormModal title="Record payment" onClose={() => setDialog(null)} onSubmit={addPayment} busy={action.busy} error={action.error} submitLabel="Save payment">
      <Field label="Amount" hint={`Balance: ${money(balanceOf(detail))}`}><input name="amount" type="number" min="0.01" max={Math.max(Number(balanceOf(detail)) || 0, 0.01)} step="any" required /></Field>
      <Field label="Payment method"><input name="paymentMethod" placeholder="Cash" /></Field>
      <Field label="Note (optional)"><input name="notes" /></Field>
    </FormModal>}
  </>
}

function StatusFields({ order }) {
  const [value, setValue] = useState(order.status || 'CONFIRMED')
  const [ful, setFul] = useState(order.fulfillmentStatus || 'UNFULFILLED')
  const dispatch = value === 'DISPATCHED' || ful === 'DISPATCHED'
  return <>
    <div className="form-row">
      <Field label="Order status"><select name="status" value={value} onChange={(e) => setValue(e.target.value)}>{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
      <Field label="Fulfillment"><select name="fulfillmentStatus" value={ful} onChange={(e) => setFul(e.target.value)}>{FULFILLMENT.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
    </div>
    {dispatch && <div className="form-row"><Field label="Courier"><input name="courierName" defaultValue={order.courierName || ''} /></Field><Field label="Tracking number"><input name="trackingNumber" defaultValue={order.trackingNumber || ''} /></Field></div>}
  </>
}
