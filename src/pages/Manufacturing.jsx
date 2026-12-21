import { useState } from 'react'
import { useApp } from '../context/AppContext'
import useResource from '../hooks/useResource'
import useAction from '../hooks/useAction'
import { asList, unwrap } from '../utils/api'
import { Button, DataTable, ErrorBox, Field, FormModal, LineItems, Loading, Modal, PageHeader, Panel, Stat } from '../components/ui'
import { dateTime, first, money, num } from '../utils/format'

const RAW = { productId: '', quantity: '' }
const OUT = { productId: '', quantity: '' }
const MONEY = /cost|amount|value|total/i
const scalar = (v) => typeof v === 'number' || (typeof v === 'string' && v !== '' && Number.isFinite(Number(v)))

export default function Manufacturing() {
  const { api, isOwner } = useApp()
  const cost = useResource('/manufacturing/cost-summary')
  const runs = useResource(isOwner ? '/manufacturing/runs' : null)
  const products = asList(useResource(isOwner ? '/products' : null).data)
  const [creating, setCreating] = useState(false)
  const [materials, setMaterials] = useState([{ ...RAW }])
  const [outputs, setOutputs] = useState([{ ...OUT }])
  const [detail, setDetail] = useState(null)
  const action = useAction()
  const summary = unwrap(cost.data)
  const tiles = summary && typeof summary === 'object' && !Array.isArray(summary) ? Object.entries(summary).filter(([, v]) => scalar(v)) : []

  const create = async (form) => {
    const res = await action.run(() => api.post('/manufacturing/runs', {
      notes: String(form.get('notes') || '').trim() || undefined,
      materials: materials.map((m) => ({ productId: m.productId, quantity: Number(m.quantity) })),
      outputs: outputs.map((o) => ({ productId: o.productId, quantity: Number(o.quantity) })),
    }), 'Manufacturing run recorded')
    if (res.ok) { setCreating(false); runs.reload(); cost.reload() }
  }
  const open = async (r) => { setDetail({ ...r, loading: true }); try { setDetail(unwrap(await api.get(`/manufacturing/runs/${r.id}`))) } catch { setDetail(r) } }

  return <>
    <PageHeader title="Manufacturing" description="Raw materials used and finished goods produced." actions={isOwner && <Button variant="primary" onClick={() => { action.clearError(); setMaterials([{ ...RAW }]); setOutputs([{ ...OUT }]); setCreating(true) }}>New run</Button>} />
    {cost.loading ? <Loading /> : cost.error ? <ErrorBox message={cost.error} onRetry={cost.reload} /> : tiles.length > 0 && <section className="stat-grid" aria-label="Cost summary">
      {tiles.map(([k, v]) => <Stat key={k} title={k.replace(/([A-Z])/g, ' $1').replace(/^\w/, (c) => c.toUpperCase())} value={MONEY.test(k) ? money(v) : num(v)} />)}
    </section>}
    {isOwner
      ? <Panel title="Manufacturing runs">{runs.loading ? <Loading /> : runs.error ? <ErrorBox message={runs.error} onRetry={runs.reload} /> : <DataTable rows={asList(runs.data)} empty="No runs recorded" onRowClick={open} columns={[
          { key: 'd', header: 'Run', render: (r) => first(r.runNumber, r.reference, dateTime(r.createdAt)) },
          { key: 'c', header: 'Created', render: (r) => dateTime(r.createdAt) },
          { key: 'm', header: 'Materials', align: 'right', render: (r) => asList(r.materials).length || '—' },
          { key: 'cost', header: 'Material cost', align: 'right', render: (r) => money(first(r.totalMaterialCost, r.totalCost, r.materialCost)) },
        ]} />}</Panel>
      : <p className="page-description">Run history is available to owners only.</p>}
    {creating && <FormModal wide title="New manufacturing run" onClose={() => setCreating(false)} onSubmit={create} busy={action.busy} error={action.error} submitLabel="Record run">
      <p className="modal-note">Raw materials are taken out of stock and finished goods are added.</p>
      <LineItems items={materials} onChange={setMaterials} products={products.filter((p) => p.classification !== 'FINISHED_GOOD')} blank={RAW} addLabel="Add material" fields={[{ key: 'productId', label: 'Raw material', product: true }, { key: 'quantity', label: 'Quantity used' }]} />
      <LineItems items={outputs} onChange={setOutputs} products={products.filter((p) => p.classification !== 'RAW_MATERIAL')} blank={OUT} addLabel="Add output" fields={[{ key: 'productId', label: 'Finished good', product: true }, { key: 'quantity', label: 'Quantity made' }]} />
      <Field label="Notes"><input name="notes" /></Field>
    </FormModal>}
    {detail && <Modal wide title="Run details" onClose={() => setDetail(null)}>
      {detail.loading ? <Loading /> : <>
        <h3 className="sub-heading">Materials</h3>
        <DataTable rows={asList(detail.materials)} empty="No materials" columns={[
          { key: 'p', header: 'Material', render: (m) => first(m.productName, m.product?.name, m.productId) },
          { key: 'q', header: 'Qty', align: 'right', render: (m) => num(first(m.quantity, m.quantityUsed)) },
          { key: 'u', header: 'Unit cost', align: 'right', render: (m) => money(first(m.unitCost, m.costPerUnit)) },
        ]} />
        <h3 className="sub-heading">Stock movements</h3>
        <DataTable rows={asList(detail.movements)} empty="No movements" columns={[
          { key: 'p', header: 'Product', render: (m) => first(m.productName, m.product?.name, m.productId) },
          { key: 'q', header: 'Change', align: 'right', render: (m) => num(first(m.quantityChange, m.quantity)) },
        ]} />
        <div className="modal-actions"><Button onClick={() => setDetail(null)}>Close</Button></div>
      </>}
    </Modal>}
  </>
}
