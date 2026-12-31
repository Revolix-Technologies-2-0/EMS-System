import { useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import useResource from '../hooks/useResource'
import useAction from '../hooks/useAction'
import { asList } from '../utils/api'
import { Button, DataTable, ErrorBox, Field, FormModal, Loading, PageHeader, Panel, Pill, Tabs } from '../components/ui'
import { first, label, money, num, stockByBucket } from '../utils/format'

const CLASSES = ['RAW_MATERIAL', 'FINISHED_GOOD']
const STATUSES = ['ACTIVE', 'DRAFT', 'ARCHIVED']
const WEIGHT_UNITS = ['kg', 'g', 'lb', 'oz']
const DIMENSION_UNITS = ['cm', 'in']
const PATHS = { all: '/products', buying: '/products/buying', selling: '/products/selling' }
const str = (form, k) => String(form.get(k) || '').trim()
// An unticked checkbox is missing from the form data, so the hidden marker tells "unticked" apart from "no such option" (product already has a SKU).
const generateFlag = (form) => (form.has('skuOption') ? form.get('generateSku') === 'on' : undefined)

// Country list for "Country/Region of origin", built from the browser's own region names.
const COUNTRIES = (() => {
  try {
    const names = new Intl.DisplayNames(['en'], { type: 'region' })
    const out = []
    for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b)
      let name
      try { name = names.of(code) } catch { continue }
      if (name && name !== code) out.push({ code, name })
    }
    return out.sort((x, y) => x.name.localeCompare(y.name))
  } catch { return [] }
})()

// Fields modelled on Shopify's "Add product" form. They are stored in EMS only and never sent to Shopify.
const detailsBody = (form) => ({
  description: str(form, 'description'),
  status: form.get('status') || 'ACTIVE',
  category: str(form, 'category'),
  productType: str(form, 'productType'),
  vendor: str(form, 'vendor'),
  tags: str(form, 'tags'),
  compareAtPrice: str(form, 'compareAtPrice'),
  costPerItem: str(form, 'costPerItem'),
  barcode: str(form, 'barcode'),
  weight: str(form, 'weight'),
  weightUnit: form.get('weightUnit') || 'kg',
  length: str(form, 'length'),
  width: str(form, 'width'),
  height: str(form, 'height'),
  dimensionUnit: form.get('dimensionUnit') || 'cm',
  originCountry: str(form, 'originCountry'),
  hsCode: str(form, 'hsCode'),
  seoTitle: str(form, 'seoTitle'),
  seoDescription: str(form, 'seoDescription'),
})

function Section({ title, hint, children }) {
  return <fieldset className="form-section"><legend>{title}</legend>{hint && <p className="section-hint">{hint}</p>}{children}</fieldset>
}

function Counter({ name, max, defaultValue, children }) {
  const [len, setLen] = useState(String(defaultValue || '').length)
  return <div className="counter-field" onInput={(e) => { if (e.target.name === name) setLen(e.target.value.length) }}>
    {children}<small className={len > max ? 'char-count over' : 'char-count'}>{len} of {max} characters used</small>
  </div>
}

// SKU box with Shopify-style optional behaviour: type your own, tick "Generate" to get a unique SKU-000123 on save, or untick and leave it empty for no SKU.
function SkuField({ sku, disabled, hint }) {
  const [auto, setAuto] = useState(true)
  return <div>
    <Field label="SKU (Stock keeping unit)" hint={hint}><input name="sku" disabled={disabled || (auto && !sku)} defaultValue={sku || ''} placeholder={auto && !sku ? 'Created when you save' : ''} /></Field>
    {!sku && <input type="hidden" name="skuOption" value="1" />}
    {!sku && <label className="check-row"><input type="checkbox" name="generateSku" checked={auto} disabled={disabled} onChange={(e) => setAuto(e.target.checked)} /> Generate SKU automatically</label>}
  </div>
}

export default function Products() {
  const { api, isOwner } = useApp()
  const [tab, setTab] = useState('all')
  const [query, setQuery] = useState('')
  const [dialog, setDialog] = useState(null) // { kind: 'edit' | 'selling', product }
  const [kind, setKind] = useState('') // RAW_MATERIAL | FINISHED_GOOD, drives whether Price/SKU can be used
  const { data, loading, error, reload } = useResource(PATHS[tab])
  const units = asList(useResource('/units').data)
  const everything = asList(useResource('/products').data)
  const action = useAction()
  const rows = asList(data).filter((p) => `${p.name} ${p.sku || ''} ${p.vendor || ''}`.toLowerCase().includes(query.toLowerCase()))
  const open = (k, product = {}) => { action.clearError(); setKind(product.classification && product.classification !== 'UNRESOLVED' ? product.classification : ''); setDialog({ kind: k, product }) }
  // Suggestions for the free-text organisation fields come from values already used on other products.
  const suggestions = useMemo(() => {
    const pick = (key) => [...new Set(everything.map((x) => x[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b))
    return { category: pick('category'), productType: pick('productType'), vendor: pick('vendor') }
  }, [everything])

  const save = async (form) => {
    const p = dialog.product
    if (dialog.kind === 'selling') {
      const res = await action.run(() => api.put(`/products/${p.id}/selling`, { sku: str(form, 'sku'), sellingPrice: str(form, 'sellingPrice'), generateSku: generateFlag(form) }), 'Product set up for selling')
      if (res.ok) { setDialog(null); reload() }
      return
    }
    const sku = str(form, 'sku')
    const price = str(form, 'sellingPrice')
    const generateSku = generateFlag(form)
    if (p.id) {
      const body = { name: str(form, 'name'), unit: form.get('unit') || undefined, ...(p.isSellingConfigured ? {} : { classification: form.get('classification') }), ...detailsBody(form) }
      const res = await action.run(async () => {
        const updated = await api.put(`/products/${p.id}`, body)
        // SKU and price are saved through the selling endpoint.
        if (price && ((sku && sku !== p.sku) || Number(price) !== Number(p.sellingPrice) || !p.isSellingConfigured)) await api.put(`/products/${p.id}/selling`, { sku, sellingPrice: price, generateSku })
        return updated
      }, 'Product updated')
      if (res.ok) { setDialog(null); reload() }
      return
    }
    const body = { name: str(form, 'name'), classification: form.get('classification'), unit: form.get('unit'), ...detailsBody(form), sku, sellingPrice: price, generateSku, openingStock: str(form, 'openingStock') }
    const res = await action.run(() => api.post('/products', body), 'Product created')
    if (res.ok) { setDialog(null); reload() }
  }
  const remove = async (p) => {
    if (!window.confirm(`Delete “${p.name}”? Products with stock or history can’t be deleted.`)) return
    const res = await action.run(() => api.del(`/products/${p.id}`), 'Product deleted')
    if (res.ok) reload()
  }
  const p = dialog?.product || {}
  const sellable = kind === 'FINISHED_GOOD'
  const hasShipping = Boolean(p.weight || p.length || p.width || p.height || p.originCountry || p.hsCode)
  const hasSeo = Boolean(p.seoTitle || p.seoDescription)

  return <>
    <PageHeader title="Products" description="Raw materials and finished goods, with their stock and details." actions={isOwner && <Button variant="primary" onClick={() => open('edit')}>Add product</Button>} />
    <Panel toolbar={<label className="table-search"><input placeholder="Search name, SKU or vendor" aria-label="Search products" value={query} onChange={(e) => setQuery(e.target.value)} /></label>}
      title={<Tabs label="Product type" value={tab} onChange={setTab} tabs={[{ value: 'all', label: 'All' }, { value: 'buying', label: 'Buying' }, { value: 'selling', label: 'Selling' }]} />}>
      {loading ? <Loading /> : error ? <ErrorBox message={error} onRetry={reload} /> : <DataTable rows={rows} empty="No products found" columns={[
        { key: 'name', header: 'Product', render: (x) => <strong>{x.name}</strong> },
        { key: 'sku', header: 'SKU', render: (x) => x.sku || '—' },
        { key: 'class', header: 'Kind', render: (x) => <Pill value={x.classification} /> },
        { key: 'unit', header: 'Unit', render: (x) => label(x.unit) },
        { key: 'price', header: 'Price', align: 'right', render: (x) => (x.isSellingConfigured ? money(x.sellingPrice) : '—') },
        { key: 'stock', header: 'Stock', align: 'right', render: (x) => num(stockByBucket(x).STOCK) },
        { key: 'shop', header: 'Shopify', align: 'right', render: (x) => num(stockByBucket(x).SHOPIFY_LISTED) },
        ...(isOwner ? [{ key: 'act', header: '', render: (x) => <span className="row-actions">
          {x.classification === 'FINISHED_GOOD' && !x.isSellingConfigured && <Button onClick={() => open('selling', x)}>Set up selling</Button>}
          <Button onClick={() => open('edit', x)}>Edit</Button><Button onClick={() => remove(x)}>Delete</Button></span> }] : []),
      ]} />}
    </Panel>
    {dialog && <FormModal wide title={dialog.kind === 'selling' ? `Set up selling · ${p.name}` : p.id ? 'Edit product' : 'Add product'} onClose={() => setDialog(null)} onSubmit={save} busy={action.busy} error={action.error}>
      {dialog.kind === 'selling'
        ? <>
          <p className="modal-note">Only finished goods can be sold. Set a price; the SKU is optional and is created automatically if you leave it empty.</p>
          <div className="form-row"><SkuField sku={p.sku} hint="Tick Generate for an automatic one, or untick to type your own or leave it empty" /><Field label="Selling price" hint="Up to 2 decimals"><input name="sellingPrice" type="number" min="0" step="0.01" required defaultValue={first(p.sellingPrice, '')} /></Field></div>
        </>
        : <>
          <p className="modal-note">These details follow Shopify’s Add product form. They are saved in EMS only; nothing is sent to Shopify.</p>
          <Field label="Title"><input name="name" required maxLength={255} placeholder="e.g. Short sleeve t-shirt" defaultValue={p.name} /></Field>
          <Field label="Description"><textarea name="description" rows={4} maxLength={5000} defaultValue={p.description || ''} /></Field>

          <Section title="Product">
            <div className="form-row three">
              <Field label="Kind" hint="Decides where it is used: purchases, manufacturing, selling"><select name="classification" required value={kind} onChange={(e) => setKind(e.target.value)} disabled={Boolean(p.isSellingConfigured)}><option value="" disabled>Select kind</option>{CLASSES.map((c) => <option key={c} value={c}>{label(c)}</option>)}</select></Field>
              <Field label="Unit"><select name="unit" required defaultValue={p.unit || ''}><option value="" disabled>Select unit</option>{units.map((u) => <option key={u.value ?? u} value={u.value ?? u}>{u.label ?? u.value ?? u}</option>)}</select></Field>
              <Field label="Status"><select name="status" defaultValue={p.status || 'ACTIVE'}>{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
            </div>
          </Section>

          <Section title="Pricing" hint={sellable ? undefined : 'Price and SKU are only for finished goods. Choose the kind first.'}>
            <div className="form-row three">
              <Field label="Price" hint={sellable ? 'Up to 2 decimals' : 'Set Kind to Finished good to enter a price'}><input name="sellingPrice" type="number" min="0" step="0.01" placeholder={sellable ? '0.00' : 'Finished good only'} disabled={!sellable} defaultValue={first(p.sellingPrice, '')} /></Field>
              <Field label="Compare-at price"><input name="compareAtPrice" type="number" min="0" step="0.01" placeholder="0.00" defaultValue={first(p.compareAtPrice, '')} /></Field>
              <Field label="Cost per item" hint="Customers won’t see this"><input name="costPerItem" type="number" min="0" step="0.01" placeholder="0.00" defaultValue={first(p.costPerItem, '')} /></Field>
            </div>
          </Section>

          <Section title="Inventory" hint={p.id ? 'To change the quantity, use Add stock on the Inventory page.' : undefined}>
            <div className="form-row three">
              <SkuField sku={p.sku} disabled={!sellable} hint="Tick Generate for an automatic one, or untick to type your own or leave it empty. Must be unique" />
              <Field label="Barcode (ISBN, UPC, GTIN, etc.)"><input name="barcode" maxLength={255} defaultValue={p.barcode || ''} /></Field>
              {!p.id && <Field label="Available" hint="Starting stock, saved as a movement"><input name="openingStock" type="number" min="0" step="any" placeholder="0" /></Field>}
            </div>
          </Section>

          <details className="form-section" open={hasShipping}>
            <summary>Shipping</summary>
            <div className="form-row">
              <Field label="Product weight"><span className="input-pair"><input name="weight" type="number" min="0" step="any" placeholder="0.0" defaultValue={first(p.weight, '')} /><select name="weightUnit" defaultValue={p.weightUnit || 'kg'} aria-label="Weight unit">{WEIGHT_UNITS.map((u) => <option key={u}>{u}</option>)}</select></span></Field>
              <Field label="Packed dimensions"><span className="input-pair dims"><input name="length" type="number" min="0" step="any" placeholder="L" aria-label="Length" defaultValue={first(p.length, '')} /><input name="width" type="number" min="0" step="any" placeholder="W" aria-label="Width" defaultValue={first(p.width, '')} /><input name="height" type="number" min="0" step="any" placeholder="H" aria-label="Height" defaultValue={first(p.height, '')} /><select name="dimensionUnit" defaultValue={p.dimensionUnit || 'cm'} aria-label="Dimension unit">{DIMENSION_UNITS.map((u) => <option key={u}>{u}</option>)}</select></span></Field>
            </div>
            <div className="form-row">
              <Field label="Country/Region of origin"><select name="originCountry" defaultValue={p.originCountry || ''}><option value="">Select country</option>{COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></Field>
              <Field label="HS (Harmonized System) code" hint="6 to 13 digits"><input name="hsCode" inputMode="numeric" maxLength={20} defaultValue={p.hsCode || ''} /></Field>
            </div>
          </details>

          <Section title="Product organization">
            <div className="form-row">
              <Field label="Category"><input name="category" list="dl-category" maxLength={255} defaultValue={p.category || ''} /></Field>
              <Field label="Product type"><input name="productType" list="dl-type" maxLength={255} defaultValue={p.productType || ''} /></Field>
            </div>
            <div className="form-row">
              <Field label="Vendor"><input name="vendor" list="dl-vendor" maxLength={255} defaultValue={p.vendor || ''} /></Field>
              <Field label="Tags" hint="Separate with commas"><input name="tags" defaultValue={(p.tags || []).join(', ')} /></Field>
            </div>
            <datalist id="dl-category">{suggestions.category.map((v) => <option key={v} value={v} />)}</datalist>
            <datalist id="dl-type">{suggestions.productType.map((v) => <option key={v} value={v} />)}</datalist>
            <datalist id="dl-vendor">{suggestions.vendor.map((v) => <option key={v} value={v} />)}</datalist>
          </Section>

          <details className="form-section" open={hasSeo}>
            <summary>Search engine listing</summary>
            <Counter name="seoTitle" max={70} defaultValue={p.seoTitle}><Field label="Page title"><input name="seoTitle" maxLength={70} defaultValue={p.seoTitle || ''} /></Field></Counter>
            <Counter name="seoDescription" max={160} defaultValue={p.seoDescription}><Field label="Meta description"><textarea name="seoDescription" rows={3} maxLength={160} defaultValue={p.seoDescription || ''} /></Field></Counter>
          </details>
        </>}
    </FormModal>}
  </>
}
