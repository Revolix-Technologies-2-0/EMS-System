import { useState } from 'react'
import { useApp } from '../context/AppContext'
import useResource from '../hooks/useResource'
import useAction from '../hooks/useAction'
import { asList, unwrap } from '../utils/api'
import { Button, DataTable, ErrorBox, Field, FormModal, LineItems, Loading, Modal, PageHeader, Panel, Pill, Stat, Tabs } from '../components/ui'
import { date, first, money } from '../utils/format'

const BLANK = { productId: '', quantity: '', unitCost: '' }
const today = () => new Date().toISOString().slice(0, 10)
const total = (p) => first(p.totalAmount, p.total, p.amount)
const outstanding = (p) => first(p.outstandingAmount, p.outstanding, p.balance)

export default function Purchases() {
  const { api, isOwner } = useApp()
  const [tab, setTab] = useState('purchases')
  const list = useResource('/inventoryPurchases')
  const summary = useResource('/inventoryPurchases/billing-summary')
  const vendors = asList(useResource('/vendors').data)
  const products = asList(useResource('/products/buying').data)
  const [creating, setCreating] = useState(false)
  const [items, setItems] = useState([{ ...BLANK }])
  const [mode, setMode] = useState('UNPAID')
  const [detail, setDetail] = useState(null)
  const [paying, setPaying] = useState(null)
  const action = useAction()
  const reloadAll = () => { list.reload(); summary.reload() }

  const create = async (form) => {
    const body = {
      vendorId: form.get('vendorId'),
      notes: String(form.get('notes') || '').trim() || undefined,
      items: items.map((i) => ({ productId: i.productId, quantity: Number(i.quantity), unitCost: Number(i.unitCost) })),
    }
    if (isOwner && mode !== 'UNPAID') body.initialPayment = { mode, amount: mode === 'PARTIAL' ? Number(form.get('paidAmount')) : undefined }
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
  const sum = unwrap(summary.data)
  const vendorRows = asList(sum?.vendors ?? sum)
  const totals = !Array.isArray(sum) && sum && typeof sum === 'object' ? sum : {}

  return <>
    <PageHeader title="Purchases" description="Stock bought from vendors, and what is still owed." actions={<Button variant="primary" onClick={() => { action.clearError(); setItems([{ ...BLANK }]); setMode('UNPAID'); setCreating(true) }}>New purchase</Button>} />
    {(totals.totalPayable !== undefined || totals.totalOutstanding !== undefined) && <section className="stat-grid">
      {totals.totalPurchased !== undefined && <Stat title="Total purchased" value={money(totals.totalPurchased)} />}
      {totals.totalPaid !== undefined && <Stat title="Total paid" value={money(totals.totalPaid)} />}
      <Stat title="Outstanding payables" value={money(first(totals.totalOutstanding, totals.totalPayable))} />
    </section>}
    <Panel title={<Tabs label="Purchases view" value={tab} onChange={setTab} tabs={[{ value: 'purchases', label: 'Purchases' }, { value: 'vendors', label: 'By vendor' }]} />}>
      {tab === 'purchases'
        ? (list.loading ? <Loading /> : list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> : <DataTable rows={asList(list.data)} empty="No purchases yet" onRowClick={openDetail} columns={[
            { key: 'ref', header: 'Purchase', render: (p) => first(p.purchaseNumber, p.reference, String(p.id).slice(0, 8)) },
            { key: 'v', header: 'Vendor', render: (p) => first(p.vendorName, p.vendor?.name, '—') },
            { key: 'd', header: 'Date', render: (p) => date(first(p.purchaseDate, p.createdAt)) },
            { key: 't', header: 'Total', align: 'right', render: (p) => money(total(p)) },
            { key: 'o', header: 'Outstanding', align: 'right', render: (p) => money(outstanding(p)) },
            { key: 's', header: 'Status', render: (p) => <Pill value={first(p.paymentStatus, Number(outstanding(p)) > 0 ? 'UNPAID' : 'PAID')} /> },
          ]} />)
        : (summary.loading ? <Loading /> : summary.error ? <ErrorBox message={summary.error} onRetry={summary.reload} /> : <DataTable rows={vendorRows} empty="No vendor billing yet" rowKey="vendorId" columns={[
            { key: 'v', header: 'Vendor', render: (v) => first(v.vendorName, v.name, v.vendor?.name, '—') },
            { key: 't', header: 'Total', align: 'right', render: (v) => money(first(v.totalAmount, v.total, v.totalPurchased)) },
            { key: 'p', header: 'Paid', align: 'right', render: (v) => money(first(v.paidAmount, v.totalPaid, v.paid)) },
            { key: 'o', header: 'Outstanding', align: 'right', render: (v) => money(first(v.outstandingAmount, v.outstanding, v.payable)) },
          ]} />)}
    </Panel>

    {creating && <FormModal wide title="New purchase" onClose={() => setCreating(false)} onSubmit={create} busy={action.busy} error={action.error} submitLabel="Record purchase">
      <Field label="Vendor"><select name="vendorId" required defaultValue=""><option value="" disabled>Select vendor</option>{vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></Field>
      <LineItems items={items} onChange={setItems} products={products} blank={BLANK} fields={[{ key: 'productId', label: 'Product', product: true }, { key: 'quantity', label: 'Quantity' }, { key: 'unitCost', label: 'Unit cost' }]} />
      {isOwner && <div className="form-row">
        <Field label="Payment now"><select value={mode} onChange={(e) => setMode(e.target.value)}><option value="UNPAID">Pay later</option><option value="PARTIAL">Partial payment</option><option value="PAID">Paid in full</option></select></Field>
        {mode === 'PARTIAL' && <Field label="Amount paid"><input name="paidAmount" type="number" min="0" step="any" required /></Field>}
      </div>}
      <Field label="Notes"><input name="notes" /></Field>
    </FormModal>}

    {detail && !paying && <Modal wide title="Purchase details" onClose={() => setDetail(null)}>
      {detail.loading ? <Loading /> : <>
        <dl className="detail-list">
          <div><dt>Vendor</dt><dd>{first(detail.vendorName, detail.vendor?.name, '—')}</dd></div>
          <div><dt>Total</dt><dd>{money(total(detail))}</dd></div>
          <div><dt>Outstanding</dt><dd>{money(outstanding(detail))}</dd></div>
        </dl>
        <h3 className="sub-heading">Items</h3>
        <DataTable rows={asList(detail.items)} empty="No items" columns={[
          { key: 'p', header: 'Product', render: (i) => first(i.productName, i.product?.name, i.productId) },
          { key: 'q', header: 'Qty', align: 'right', render: (i) => i.quantity },
          { key: 'c', header: 'Unit cost', align: 'right', render: (i) => money(first(i.unitCost, i.unitPrice)) },
        ]} />
        <h3 className="sub-heading">Payments</h3>
        <DataTable rows={asList(detail.payments)} empty="No payments recorded" columns={[
          { key: 'd', header: 'Date', render: (p) => date(first(p.paymentDate, p.createdAt)) },
          { key: 'r', header: 'Reference', render: (p) => p.reference || '—' },
          { key: 'a', header: 'Amount', align: 'right', render: (p) => money(p.amount) },
        ]} />
        <div className="modal-actions"><Button onClick={() => setDetail(null)}>Close</Button>{isOwner && Number(outstanding(detail)) !== 0 && <Button variant="primary" onClick={() => { action.clearError(); setPaying(detail) }}>Record payment</Button>}</div>
      </>}
    </Modal>}

    {paying && <FormModal title="Record vendor payment" onClose={() => setPaying(null)} onSubmit={pay} busy={action.busy} error={action.error} submitLabel="Save payment">
      <Field label="Amount" hint={`Outstanding: ${money(outstanding(paying))}`}><input name="amount" type="number" min="0.01" step="any" required /></Field>
      <div className="form-row"><Field label="Payment date"><input name="paymentDate" type="date" required defaultValue={today()} /></Field><Field label="Reference"><input name="reference" placeholder="Bank transfer ref" /></Field></div>
    </FormModal>}
  </>
}
