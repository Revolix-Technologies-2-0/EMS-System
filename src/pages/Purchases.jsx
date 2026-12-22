import { useState } from 'react'
import { useApp } from '../context/AppContext'
import useResource from '../hooks/useResource'
import useAction from '../hooks/useAction'
import { asList, unwrap } from '../utils/api'
import { Button, DataTable, ErrorBox, Field, FormModal, LineItems, Loading, Modal, PageHeader, Panel, Pill, Stat, Tabs } from '../components/ui'
import { date, first, money, num } from '../utils/format'

const BLANK = { productId: '', quantity: '', totalPrice: '' }
const today = () => new Date().toISOString().slice(0, 10)
const statusOf = (p) => (Number(p.outstandingBalance) <= 0 ? 'PAID' : Number(p.amountPaid) > 0 ? 'PARTIAL' : 'UNPAID')

export default function Purchases() {
  const { api, isOwner } = useApp()
  const [tab, setTab] = useState('purchases')
  const list = useResource('/inventoryPurchases')
  const summary = useResource('/inventoryPurchases/billing-summary')
  const vendors = asList(useResource('/vendors').data)
  const products = asList(useResource('/products/buying').data)
  const [creating, setCreating] = useState(false)
  const [items, setItems] = useState([{ ...BLANK }])
  const [mode, setMode] = useState('CREDIT')
  const [detail, setDetail] = useState(null)
  const [paying, setPaying] = useState(null)
  const action = useAction()
  const reloadAll = () => { list.reload(); summary.reload() }
  const vendorRows = asList(summary.data)
  const sumOf = (k) => vendorRows.reduce((s, v) => s + Number(v[k] || 0), 0)

  const create = async (form) => {
    const body = {
      vendorId: form.get('vendorId'),
      purchaseDate: form.get('purchaseDate') ? new Date(form.get('purchaseDate')).toISOString() : undefined,
      items: items.map((i) => ({ productId: i.productId, quantity: String(i.quantity), totalPrice: Number(i.totalPrice) })),
    }
    if (isOwner && mode !== 'CREDIT') body.initialPayment = mode === 'PARTIAL' ? { mode, amount: Number(form.get('paidAmount')) } : { mode }
    const res = await action.run(() => api.post('/inventoryPurchases', body), 'Purchase recorded')
    if (res.ok) { setCreating(false); reloadAll() }
  }
  const openDetail = async (p) => {
    setDetail({ ...p, loading: true })
    try { setDetail(unwrap(await api.get(`/inventoryPurchases/${p.id}`))) } catch { setDetail(p) }
  }
  const pay = async (form) => {
    const res = await action.run(() => api.post(`/inventoryPurchases/${paying.id}/payments`, { amount: Number(form.get('amount')), paymentDate: new Date(form.get('paymentDate')).toISOString(), reference: String(form.get('reference') || '').trim() || undefined }), 'Payment recorded')
    if (res.ok) { setPaying(null); setDetail(null); reloadAll() }
  }

  return <>
    <PageHeader title="Purchases" description="Stock bought from vendors, and what is still owed." actions={<Button variant="primary" onClick={() => { action.clearError(); setItems([{ ...BLANK }]); setMode('CREDIT'); setCreating(true) }}>New purchase</Button>} />
    {vendorRows.length > 0 && <section className="stat-grid">
      <Stat title="Total purchased" value={money(sumOf('totalPurchaseAmount'))} />
      <Stat title="Total paid" value={money(sumOf('amountPaid'))} />
      <Stat title="Outstanding" value={money(sumOf('outstandingBalance'))} />
    </section>}
    <Panel title={<Tabs label="Purchases view" value={tab} onChange={setTab} tabs={[{ value: 'purchases', label: 'Purchases' }, { value: 'vendors', label: 'By vendor' }]} />}>
      {tab === 'purchases'
        ? (list.loading ? <Loading /> : list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> : <DataTable rows={asList(list.data)} empty="No purchases yet" onRowClick={openDetail} columns={[
            { key: 'd', header: 'Date', render: (p) => date(p.purchaseDate) },
            { key: 'v', header: 'Vendor', render: (p) => first(p.vendor?.name, '—') },
            { key: 'i', header: 'Items', render: (p) => asList(p.items).map((i) => i.product?.name).filter(Boolean).join(', ') || '—' },
            { key: 't', header: 'Total', align: 'right', render: (p) => money(p.totalCost) },
            { key: 'o', header: 'Outstanding', align: 'right', render: (p) => money(p.outstandingBalance) },
            { key: 's', header: 'Status', render: (p) => <Pill value={statusOf(p)} /> },
          ]} />)
        : (summary.loading ? <Loading /> : summary.error ? <ErrorBox message={summary.error} onRetry={summary.reload} /> : <DataTable rows={vendorRows} empty="No vendor billing yet" rowKey="vendorId" columns={[
            { key: 'v', header: 'Vendor', render: (v) => <strong>{v.vendorName}</strong> },
            { key: 'p', header: 'Products', render: (v) => asList(v.productNames).join(', ') || '—' },
            { key: 't', header: 'Total', align: 'right', render: (v) => money(v.totalPurchaseAmount) },
            { key: 'a', header: 'Paid', align: 'right', render: (v) => money(v.amountPaid) },
            { key: 'o', header: 'Outstanding', align: 'right', render: (v) => money(v.outstandingBalance) },
            { key: 's', header: 'Status', render: (v) => <Pill value={v.status} /> },
          ]} />)}
    </Panel>

    {creating && <FormModal wide title="New purchase" onClose={() => setCreating(false)} onSubmit={create} busy={action.busy} error={action.error} submitLabel="Record purchase">
      <div className="form-row">
        <Field label="Vendor"><select name="vendorId" required defaultValue=""><option value="" disabled>Select vendor</option>{vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></Field>
        <Field label="Purchase date"><input name="purchaseDate" type="date" defaultValue={today()} max={today()} /></Field>
      </div>
      <LineItems items={items} onChange={setItems} products={products} blank={BLANK} fields={[{ key: 'productId', label: 'Product', product: true }, { key: 'quantity', label: 'Quantity' }, { key: 'totalPrice', label: 'Line total' }]} />
      {isOwner && <div className="form-row">
        <Field label="Payment now"><select value={mode} onChange={(e) => setMode(e.target.value)}><option value="CREDIT">Pay later (credit)</option><option value="PARTIAL">Partial payment</option><option value="PAID">Paid in full</option></select></Field>
        {mode === 'PARTIAL' && <Field label="Amount paid" hint="Must be less than the total"><input name="paidAmount" type="number" min="0.01" step="0.01" required /></Field>}
      </div>}
    </FormModal>}

    {detail && !paying && <Modal wide title="Purchase details" onClose={() => setDetail(null)}>
      {detail.loading ? <Loading /> : <>
        <dl className="detail-list">
          <div><dt>Vendor</dt><dd>{first(detail.vendor?.name, '—')}</dd></div>
          <div><dt>Date</dt><dd>{date(detail.purchaseDate)}</dd></div>
          <div><dt>Total</dt><dd>{money(detail.totalCost)}</dd></div>
          <div><dt>Paid</dt><dd>{money(detail.amountPaid)}</dd></div>
          <div><dt>Outstanding</dt><dd>{money(detail.outstandingBalance)}</dd></div>
        </dl>
        <h3 className="sub-heading">Items</h3>
        <DataTable rows={asList(detail.items)} empty="No items" columns={[
          { key: 'p', header: 'Product', render: (i) => first(i.product?.name, i.productId) },
          { key: 'q', header: 'Qty', align: 'right', render: (i) => `${num(i.quantity)} ${i.unit || ''}` },
          { key: 'c', header: 'Unit cost', align: 'right', render: (i) => money(i.unitCost) },
          { key: 't', header: 'Total', align: 'right', render: (i) => money(i.totalCost) },
        ]} />
        <h3 className="sub-heading">Payments</h3>
        <DataTable rows={asList(detail.payments)} empty="No payments recorded" columns={[
          { key: 'd', header: 'Date', render: (p) => date(p.paymentDate) },
          { key: 'r', header: 'Reference', render: (p) => p.reference || '—' },
          { key: 'a', header: 'Amount', align: 'right', render: (p) => money(p.amount) },
        ]} />
        <div className="modal-actions"><Button onClick={() => setDetail(null)}>Close</Button>{isOwner && Number(detail.outstandingBalance) > 0 && <Button variant="primary" onClick={() => { action.clearError(); setPaying(detail) }}>Record payment</Button>}</div>
      </>}
    </Modal>}

    {paying && <FormModal title="Record vendor payment" onClose={() => setPaying(null)} onSubmit={pay} busy={action.busy} error={action.error} submitLabel="Save payment">
      <Field label="Amount" hint={`Outstanding: ${money(paying.outstandingBalance)}`}><input name="amount" type="number" min="0.01" max={Math.max(Number(paying.outstandingBalance) || 0, 0.01)} step="0.01" required /></Field>
      <div className="form-row"><Field label="Payment date"><input name="paymentDate" type="date" required defaultValue={today()} /></Field><Field label="Reference"><input name="reference" placeholder="Bank transfer ref" /></Field></div>
    </FormModal>}
  </>
}
