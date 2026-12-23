import { useState } from 'react'
import { useApp } from '../context/AppContext'
import useResource from '../hooks/useResource'
import useAction from '../hooks/useAction'
import { asList, unwrap } from '../utils/api'
import { Button, DataTable, ErrorBox, Field, FormModal, LineItems, Loading, Modal, PageHeader, Panel } from '../components/ui'
import { date, dateTime, first, label, money, num } from '../utils/format'

const RAW = { productId: '', quantity: '' }

export default function Manufacturing() {
  const { api, isOwner } = useApp()
  const cost = useResource('/manufacturing/cost-summary')
  const runs = useResource(isOwner ? '/manufacturing/runs' : null)
  const products = asList(useResource(isOwner ? '/products' : null).data)
  const [creating, setCreating] = useState(false)
  const [materials, setMaterials] = useState([{ ...RAW }])
  const [detail, setDetail] = useState(null)
  const action = useAction()
  const nameOf = (id) => products.find((p) => p.id === id)?.name

  const create = async (form) => {
    const res = await action.run(() => api.post('/manufacturing/runs', {
      finishedProductId: form.get('finishedProductId'),
      outputQuantity: String(form.get('outputQuantity')),
      materials: materials.map((m) => ({ productId: m.productId, quantity: String(m.quantity) })),
    }), 'Manufacturing run recorded')
    if (res.ok) { setCreating(false); runs.reload(); cost.reload() }
  }
  const open = async (r) => { setDetail({ ...r, loading: true }); try { setDetail(unwrap(await api.get(`/manufacturing/runs/${r.id}`))) } catch { setDetail(r) } }

  return <>
    <PageHeader title="Manufacturing" description="Raw materials used and finished goods produced. Finished goods are added to Warehouse stock." actions={isOwner && <Button variant="primary" onClick={() => { action.clearError(); setMaterials([{ ...RAW }]); setCreating(true) }}>New run</Button>} />
    <Panel title="Latest material cost per product">
      {cost.loading ? <Loading /> : cost.error ? <ErrorBox message={cost.error} onRetry={cost.reload} /> : <DataTable rows={asList(cost.data)} rowKey="productId" empty="No manufacturing runs yet" columns={[
        { key: 'p', header: 'Product', render: (c) => <strong>{first(c.productName, c.product?.name, nameOf(c.productId), c.productId)}</strong> },
        { key: 'u', header: 'Cost per unit', align: 'right', render: (c) => <>{money(c.perUnitMaterialCost)}{c.perUnitMaterialCostRounded ? ' ≈' : ''} <small>/ {label(c.outputUnit)}</small></> },
        { key: 's', header: 'Scope', render: (c) => label(c.costScope) },
        { key: 'd', header: 'Last run', render: (c) => date(c.runDate) },
      ]} />}
    </Panel>
    {isOwner
      ? <Panel title="Manufacturing runs">{runs.loading ? <Loading /> : runs.error ? <ErrorBox message={runs.error} onRetry={runs.reload} /> : <DataTable rows={asList(runs.data)} empty="No runs recorded" onRowClick={open} columns={[
          { key: 'p', header: 'Finished product', render: (r) => <strong>{first(r.finishedProduct?.name, '—')}</strong> },
          { key: 'q', header: 'Output', align: 'right', render: (r) => `${num(r.outputQuantity)} ${label(r.outputUnit)}` },
          { key: 'c', header: 'Material cost', align: 'right', render: (r) => (r.costingComplete ? money(r.totalMaterialCost) : <span title="No purchase line is linked to this material, so its cost can’t be worked out">Cost not linked</span>) },
          { key: 'a', header: 'By', render: (r) => first(r.actor?.name, '—') },
          { key: 'd', header: 'When', render: (r) => dateTime(r.createdAt) },
        ]} />}</Panel>
      : <p className="page-description">Run history is available to owners only.</p>}

    {creating && <FormModal wide title="New manufacturing run" onClose={() => setCreating(false)} onSubmit={create} busy={action.busy} error={action.error} submitLabel="Record run">
      <p className="modal-note">Raw materials are taken out of Buying stock, and the finished goods go straight into Warehouse stock.</p>
      <div className="form-row">
        <Field label="Finished product"><select name="finishedProductId" required defaultValue=""><option value="" disabled>Select product</option>{products.filter((p) => p.classification === 'FINISHED_GOOD').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        <Field label="Quantity produced"><input name="outputQuantity" type="number" min="0.000001" step="any" required /></Field>
      </div>
      <LineItems items={materials} onChange={setMaterials} products={products.filter((p) => p.classification === 'RAW_MATERIAL')} blank={RAW} addLabel="Add material" fields={[{ key: 'productId', label: 'Raw material', product: true }, { key: 'quantity', label: 'Quantity used' }]} />
    </FormModal>}

    {detail && <Modal wide title="Run details" onClose={() => setDetail(null)}>
      {detail.loading ? <Loading /> : <>
        <dl className="detail-list">
          <div><dt>Finished product</dt><dd>{first(detail.finishedProduct?.name, '—')}</dd></div>
          <div><dt>Output</dt><dd>{num(detail.outputQuantity)} {label(detail.outputUnit)}</dd></div>
          <div><dt>Total material cost</dt><dd>{detail.costingComplete ? money(detail.totalMaterialCost) : detail.knownMaterialCostSubtotal != null ? `Cost not linked (known ${money(detail.knownMaterialCostSubtotal)})` : 'Cost not linked'}</dd></div>
          <div><dt>Cost per unit</dt><dd>{detail.costingComplete ? money(detail.perUnitMaterialCost) : '—'}</dd></div>
        </dl>
        <h3 className="sub-heading">Materials</h3>
        <DataTable rows={asList(detail.materials)} empty="No materials" columns={[
          { key: 'p', header: 'Material', render: (m) => first(m.product?.name, '—') },
          { key: 'q', header: 'Used', align: 'right', render: (m) => `${num(first(m.consumedQuantity, m.enteredQuantity))} ${label(m.unit)}` },
          { key: 'c', header: 'Cost', align: 'right', render: (m) => (m.materialCost == null ? 'Cost not linked' : money(m.materialCost)) },
        ]} />
        <div className="modal-actions"><Button onClick={() => setDetail(null)}>Close</Button></div>
      </>}
    </Modal>}
  </>
}
