import { useState } from 'react'
import { useApp } from '../context/AppContext'
import useResource from '../hooks/useResource'
import useAction from '../hooks/useAction'
import { asList } from '../utils/api'
import { Button, DataTable, ErrorBox, Field, FormModal, Loading, PageHeader, Panel, Pill, Tabs } from '../components/ui'
import { first, label, num } from '../utils/format'

const CLASSES = ['UNRESOLVED', 'RAW_MATERIAL', 'FINISHED_GOOD']
const PATHS = { all: '/products', buying: '/products/buying', selling: '/products/selling' }

export default function Products() {
  const { api, isOwner } = useApp()
  const [tab, setTab] = useState('all')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null) // null | {} (new) | product
  const { data, loading, error, reload } = useResource(PATHS[tab])
  const units = asList(useResource('/units').data)
  const action = useAction()
  const rows = asList(data).filter((p) => `${p.name} ${p.sku || ''}`.toLowerCase().includes(query.toLowerCase()))

  const save = async (form) => {
    const body = { name: form.get('name').trim(), sku: form.get('sku').trim() || undefined, unit: form.get('unit') || undefined, classification: form.get('classification') || undefined }
    const isNew = !editing.id
    const res = await action.run(() => isNew
      ? (form.get('kind') === 'buying' ? api.post('/products/buying', body) : api.post('/products', body))
      : api.put(`/products/${editing.id}`, body), isNew ? 'Product created' : 'Product updated')
    if (res.ok) { setEditing(null); reload() }
  }
  const remove = async (p) => {
    if (!window.confirm(`Delete “${p.name}”? This can’t be undone.`)) return
    const res = await action.run(() => api.del(`/products/${p.id}`), 'Product deleted')
    if (res.ok) reload()
  }

  return <>
    <PageHeader title="Products" description="Raw materials and finished goods, with their Shopify mapping." actions={isOwner && <Button variant="primary" onClick={() => { action.clearError(); setEditing({}) }}>Add product</Button>} />
    <Panel toolbar={<label className="table-search"><input placeholder="Search name or SKU" aria-label="Search products" value={query} onChange={(e) => setQuery(e.target.value)} /></label>}
      title={<Tabs label="Product type" value={tab} onChange={setTab} tabs={[{ value: 'all', label: 'All' }, { value: 'buying', label: 'Buying' }, { value: 'selling', label: 'Selling' }]} />}>
      {loading ? <Loading /> : error ? <ErrorBox message={error} onRetry={reload} /> : <DataTable rows={rows} empty="No products found" columns={[
        { key: 'name', header: 'Product', render: (p) => <strong>{p.name}</strong> },
        { key: 'sku', header: 'SKU', render: (p) => p.sku || '—' },
        { key: 'class', header: 'Classification', render: (p) => <Pill value={first(p.classification, 'UNRESOLVED')} /> },
        { key: 'unit', header: 'Unit', render: (p) => label(p.unit) },
        { key: 'shop', header: 'Shopify', render: (p) => (p.shopifyInventoryItemId || p.shopifyVariantId ? 'Mapped' : 'Not mapped') },
        { key: 'stock', header: 'In stock', align: 'right', render: (p) => (p.stock !== undefined ? num(p.stock) : '—') },
        ...(isOwner ? [{ key: 'act', header: '', render: (p) => <span className="row-actions"><Button onClick={() => { action.clearError(); setEditing(p) }}>Edit</Button><Button onClick={() => remove(p)}>Delete</Button></span> }] : []),
      ]} />}
    </Panel>
    {editing && <FormModal title={editing.id ? 'Edit product' : 'Add product'} onClose={() => setEditing(null)} onSubmit={save} busy={action.busy} error={action.error}>
      <Field label="Name"><input name="name" required defaultValue={editing.name} /></Field>
      <div className="form-row">
        <Field label="SKU"><input name="sku" defaultValue={editing.sku} /></Field>
        <Field label="Unit"><select name="unit" defaultValue={editing.unit || ''}><option value="">Select unit</option>{units.map((u) => <option key={u.value ?? u} value={u.value ?? u}>{u.label ?? u.value ?? u}</option>)}</select></Field>
      </div>
      <Field label="Classification"><select name="classification" defaultValue={editing.classification || 'UNRESOLVED'}>{CLASSES.map((c) => <option key={c} value={c}>{label(c)}</option>)}</select></Field>
      {!editing.id && <Field label="Create as"><select name="kind" defaultValue="general"><option value="general">General product</option><option value="buying">Buying product</option></select></Field>}
    </FormModal>}
  </>
}
