import { useState } from 'react'
import { useApp } from '../context/AppContext'
import useResource from '../hooks/useResource'
import useAction from '../hooks/useAction'
import { asList } from '../utils/api'
import { Button, DataTable, ErrorBox, Field, FormModal, Loading, PageHeader, Panel } from '../components/ui'
import { dateTime, first, label, num } from '../utils/format'

const BUCKETS = ['WAREHOUSE', 'BUYING'] // the backend only accepts these for manual adjustments

export default function Inventory() {
  const { api, isOwner } = useApp()
  const [limit, setLimit] = useState(25)
  const moves = useResource(`/inventory/movements?limit=${limit}`)
  const products = asList(useResource('/products').data)
  const [dialog, setDialog] = useState(null) // 'transfer' | 'adjust'
  const [productId, setProductId] = useState('')
  const action = useAction()
  const open = (kind) => { action.clearError(); setProductId(''); setDialog(kind) }
  const pool = dialog === 'transfer' ? products.filter((p) => p.classification === 'FINISHED_GOOD') : products.filter((p) => p.classification !== 'UNRESOLVED')
  const chosen = products.find((p) => p.id === productId)
  const needsSetup = dialog === 'transfer' && chosen && !chosen.isSellingConfigured

  const submit = async (form) => {
    const res = dialog === 'transfer'
      ? await action.run(() => api.post('/inventory/transfers/buying-to-warehouse', {
          productId, quantity: String(form.get('quantity')),
          ...(needsSetup ? { configureForSelling: true, sku: String(form.get('sku')).trim(), sellingPrice: Number(form.get('sellingPrice')) } : {}),
        }), 'Stock moved to warehouse')
      : await action.run(() => api.post('/inventory/adjustments', { productId, bucket: form.get('bucket'), quantityChange: Number(form.get('quantityChange')), reason: String(form.get('reason')).trim(), reference: String(form.get('reference') || '').trim() || undefined }), 'Stock adjusted')
    if (res.ok) { setDialog(null); moves.reload() }
  }

  return <>
    <PageHeader title="Inventory" description="Stock movement across buying, warehouse and Shopify-listed buckets." actions={isOwner && <><Button onClick={() => open('transfer')}>Move to warehouse</Button><Button variant="primary" onClick={() => open('adjust')}>Adjust stock</Button></>} />
    <Panel title="Recent movements" toolbar={<label className="inline-field">Show<select value={limit} onChange={(e) => setLimit(Number(e.target.value))}>{[25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>}>
      {moves.loading ? <Loading /> : moves.error ? <ErrorBox message={moves.error} onRetry={moves.reload} /> : <DataTable rows={asList(moves.data)} empty="No stock movement yet" columns={[
        { key: 'd', header: 'When', render: (m) => dateTime(m.createdAt) },
        { key: 'p', header: 'Product', render: (m) => first(m.product?.name, m.productId) },
        { key: 't', header: 'Type', render: (m) => label(m.type) },
        { key: 'b', header: 'Bucket', render: (m) => label(m.bucket) },
        { key: 'q', header: 'Change', align: 'right', render: (m) => { const q = Number(m.quantityChange || 0); return <span className={q < 0 ? 'inventory-zero' : ''}>{q > 0 ? '+' : ''}{num(q)}</span> } },
        { key: 'r', header: 'Reason', render: (m) => first(m.reason, m.reference, '—') },
        { key: 'a', header: 'By', render: (m) => first(m.actor?.name, '—') },
      ]} />}
    </Panel>
    {dialog && <FormModal title={dialog === 'transfer' ? 'Move stock to warehouse' : 'Adjust stock'} onClose={() => setDialog(null)} onSubmit={submit} busy={action.busy} error={action.error}>
      <Field label="Product" hint={dialog === 'transfer' ? 'Finished goods only.' : undefined}><select required value={productId} onChange={(e) => setProductId(e.target.value)}><option value="" disabled>Select product</option>{pool.map((p) => <option key={p.id} value={p.id}>{p.name}{p.sku ? ` (${p.sku})` : ''}</option>)}</select></Field>
      {dialog === 'transfer'
        ? <>
          <Field label="Quantity" hint="Moves stock from Buying to Warehouse. Finished goods made in Manufacturing are already in Warehouse."><input name="quantity" type="number" min="0.000001" step="any" required /></Field>
          {needsSetup && <>
            <p className="modal-note">This product isn’t set up for selling yet. Add a SKU and price to list it.</p>
            <div className="form-row"><Field label="SKU"><input name="sku" required /></Field><Field label="Selling price"><input name="sellingPrice" type="number" min="0" step="0.01" required /></Field></div>
          </>}
        </>
        : <>
          <div className="form-row"><Field label="Bucket"><select name="bucket" defaultValue="WAREHOUSE">{BUCKETS.map((b) => <option key={b} value={b}>{label(b)}</option>)}</select></Field>
            <Field label="Change" hint="Use a minus sign to remove stock."><input name="quantityChange" type="number" step="any" required /></Field></div>
          <Field label="Reason"><input name="reason" required placeholder="e.g. Cycle count" /></Field>
          <Field label="Reference (optional)"><input name="reference" /></Field>
        </>}
    </FormModal>}
  </>
}
