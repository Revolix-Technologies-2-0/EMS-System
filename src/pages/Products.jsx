import { useState } from 'react'
import { useApp } from '../context/AppContext'
import useResource from '../hooks/useResource'
import useAction from '../hooks/useAction'
import { asList } from '../utils/api'
import { Button, DataTable, ErrorBox, Field, FormModal, Loading, PageHeader, Panel, Pill, Tabs } from '../components/ui'
import { first, label, money, num, stockByBucket } from '../utils/format'

const CLASSES = ['RAW_MATERIAL', 'FINISHED_GOOD']
const PATHS = { all: '/products', buying: '/products/buying', selling: '/products/selling' }
const str = (form, k) => String(form.get(k) || '').trim()

export default function Products() {
  const { api, isOwner } = useApp()
  const [tab, setTab] = useState('all')
  const [query, setQuery] = useState('')
  const [dialog, setDialog] = useState(null) // { kind: 'edit' | 'selling', product }
  const { data, loading, error, reload } = useResource(PATHS[tab])
  const units = asList(useResource('/units').data)
  const action = useAction()
  const rows = asList(data).filter((p) => `${p.name} ${p.sku || ''}`.toLowerCase().includes(query.toLowerCase()))
  const open = (kind, product = {}) => { action.clearError(); setDialog({ kind, product }) }

  const save = async (form) => {
    const p = dialog.product
    let body, request, ok
    if (dialog.kind === 'selling') {
      body = { sku: str(form, 'sku'), sellingPrice: str(form, 'sellingPrice') }
      request = () => api.put(`/products/${p.id}/selling`, body); ok = 'Product set up for selling'
    } else if (p.id) {
      body = { name: str(form, 'name'), unit: form.get('unit') || undefined, ...(p.isSellingConfigured ? { sku: str(form, 'sku') || undefined, sellingPrice: str(form, 'sellingPrice') || undefined } : { classification: form.get('classification') }) }
      request = () => api.put(`/products/${p.id}`, body); ok = 'Product updated'
    } else {
      body = { name: str(form, 'name'), classification: form.get('classification'), unit: form.get('unit') }
      request = () => api.post('/products', body); ok = 'Product created'
    }
    const res = await action.run(request, ok)
    if (res.ok) { setDialog(null); reload() }
  }
  const remove = async (p) => {
    if (!window.confirm(`Delete “${p.name}”? Products with stock or history can’t be deleted.`)) return
    const res = await action.run(() => api.del(`/products/${p.id}`), 'Product deleted')
    if (res.ok) reload()
  }
  const p = dialog?.product || {}

  return <>
    <PageHeader title="Products" description="Raw materials and finished goods, with stock in each bucket." actions={isOwner && <Button variant="primary" onClick={() => open('edit')}>Add product</Button>} />
    <Panel toolbar={<label className="table-search"><input placeholder="Search name or SKU" aria-label="Search products" value={query} onChange={(e) => setQuery(e.target.value)} /></label>}
      title={<Tabs label="Product type" value={tab} onChange={setTab} tabs={[{ value: 'all', label: 'All' }, { value: 'buying', label: 'Buying' }, { value: 'selling', label: 'Selling' }]} />}>
      {loading ? <Loading /> : error ? <ErrorBox message={error} onRetry={reload} /> : <DataTable rows={rows} empty="No products found" columns={[
        { key: 'name', header: 'Product', render: (x) => <strong>{x.name}</strong> },
        { key: 'sku', header: 'SKU', render: (x) => x.sku || '—' },
        { key: 'class', header: 'Type', render: (x) => <Pill value={x.classification} /> },
        { key: 'unit', header: 'Unit', render: (x) => label(x.unit) },
        { key: 'price', header: 'Price', align: 'right', render: (x) => (x.isSellingConfigured ? money(x.sellingPrice) : '—') },
        { key: 'buy', header: 'Buying', align: 'right', render: (x) => num(stockByBucket(x).BUYING) },
        { key: 'wh', header: 'Warehouse', align: 'right', render: (x) => num(stockByBucket(x).WAREHOUSE) },
        { key: 'shop', header: 'Shopify', align: 'right', render: (x) => num(stockByBucket(x).SHOPIFY_LISTED) },
        ...(isOwner ? [{ key: 'act', header: '', render: (x) => <span className="row-actions">
          {x.classification === 'FINISHED_GOOD' && !x.isSellingConfigured && <Button onClick={() => open('selling', x)}>Set up selling</Button>}
          <Button onClick={() => open('edit', x)}>Edit</Button><Button onClick={() => remove(x)}>Delete</Button></span> }] : []),
      ]} />}
    </Panel>
    {dialog && <FormModal title={dialog.kind === 'selling' ? `Set up selling · ${p.name}` : p.id ? 'Edit product' : 'Add product'} onClose={() => setDialog(null)} onSubmit={save} busy={action.busy} error={action.error}>
      {dialog.kind === 'selling'
        ? <>
          <p className="modal-note">Only finished goods can be sold. The SKU must be unique.</p>
          <div className="form-row"><Field label="SKU"><input name="sku" required defaultValue={p.sku} /></Field><Field label="Selling price" hint="Up to 2 decimals"><input name="sellingPrice" type="number" min="0" step="0.01" required defaultValue={first(p.sellingPrice, '')} /></Field></div>
        </>
        : <>
          <Field label="Name"><input name="name" required defaultValue={p.name} /></Field>
          <div className="form-row">
            <Field label="Type"><select name="classification" required defaultValue={p.classification && p.classification !== 'UNRESOLVED' ? p.classification : ''} disabled={Boolean(p.isSellingConfigured)}><option value="" disabled>Select type</option>{CLASSES.map((c) => <option key={c} value={c}>{label(c)}</option>)}</select></Field>
            <Field label="Unit"><select name="unit" required defaultValue={p.unit || ''}><option value="" disabled>Select unit</option>{units.map((u) => <option key={u.value ?? u} value={u.value ?? u}>{u.label ?? u.value ?? u}</option>)}</select></Field>
          </div>
          {p.isSellingConfigured && <div className="form-row"><Field label="SKU"><input name="sku" defaultValue={p.sku} /></Field><Field label="Selling price"><input name="sellingPrice" type="number" min="0" step="0.01" defaultValue={first(p.sellingPrice, '')} /></Field></div>}
        </>}
    </FormModal>}
  </>
}
