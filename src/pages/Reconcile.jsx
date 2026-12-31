import { useState } from 'react'
import { useApp } from '../context/AppContext'
import useAction from '../hooks/useAction'
import useResource from '../hooks/useResource'
import { asList, unwrap } from '../utils/api'
import { Button, DataTable, Empty, ErrorBox, Loading, PageHeader, Panel, Pill, Stat } from '../components/ui'
import { dateTime, first, label, num } from '../utils/format'

const CASES = {
  missing_order: 'Order never reached EMS',
  missed_cancel: 'Cancellation never reached EMS',
  missed_update: 'Paid / fulfilled update never reached EMS',
}
const RESULT = { applied: 'Fixed', would_apply: 'Needs fixing', failed: 'Failed' }
const TOPIC = (t) => String(t).split('/')[1]
const topicName = (t) => label(String(t).toLowerCase())

function SectionError({ title, message }) {
  return <Panel title={title}><ErrorBox message={message} /></Panel>
}

function Orders({ data, dryRun }) {
  if (data.status === 'error') return <SectionError title="Orders" message={data.error} />
  return <>
    <h2 className="section-title">Orders</h2>
    <section className="stat-grid">
      <Stat title="Checked in Shopify" value={num(data.checked)} />
      <Stat title="Already correct" value={num(data.inSync)} />
      <Stat title="Never reached EMS" value={num(data.missingOrders)} />
      <Stat title="Cancels missed" value={num(data.missedCancels)} />
      <Stat title="Paid / fulfilled missed" value={num(data.missedUpdates)} />
      <Stat title={dryRun ? 'Need fixing' : 'Fixed'} value={num(dryRun ? data.itemsTotal : data.applied)} />
      {data.failed > 0 && <Stat title="Failed" value={num(data.failed)} />}
    </section>
    {data.truncated && <p className="state-box state-error" role="alert">Too many orders in this period; only the first part was checked. Use a shorter look-back.</p>}
    <Panel title="Orders to fix">
      <DataTable rows={data.items} rowKey="shopifyOrderId" empty="Every order in this period already matches Shopify" columns={[
        { key: 'o', header: 'Order', render: (r) => <strong>{r.orderNumber}</strong> },
        { key: 'c', header: 'What was wrong', render: (r) => CASES[r.case] || r.case },
        { key: 's', header: 'Applied', render: (r) => r.steps.map(TOPIC).join(' + ') },
        { key: 'r', header: 'Result', render: (r) => <span title={r.error}>{RESULT[r.result] || r.result}{r.error ? ` — ${r.error}` : ''}</span> },
      ]} />
    </Panel>
    {data.warnings.length > 0 && <Panel title="Needs your attention">
      <DataTable rows={data.warnings} rowKey="shopifyOrderId" columns={[
        { key: 'o', header: 'Order', render: (r) => <strong>{r.orderNumber}</strong> },
        { key: 'm', header: 'Note', render: (r) => r.message },
      ]} />
    </Panel>}
  </>
}

function Inventory({ data, dryRun }) {
  if (data.status === 'error') return <SectionError title="Shopify-listed stock" message={data.error} />
  return <>
    <h2 className="section-title">Shopify-listed stock</h2>
    <section className="stat-grid">
      <Stat title="Checked in Shopify" value={num(data.checked)} />
      <Stat title="Already correct" value={num(data.inSync)} />
      <Stat title="Different from Shopify" value={num(data.differing)} />
      <Stat title={dryRun ? 'Need fixing' : 'Fixed'} value={num(dryRun ? data.changesTotal : data.updated)} />
      <Stat title="Not in EMS" value={num(data.notInEms)} hint="Shopify variants EMS does not have" />
      <Stat title="In EMS, not in Shopify" value={num(data.missingInShopify)} />
    </section>
    {data.truncated && <p className="state-box state-error" role="alert">Too many variants; only the first part was checked.</p>}
    <Panel title="Stock to fix">
      <DataTable rows={data.changes} rowKey="sku" empty="Listed stock already matches Shopify" columns={[
        { key: 'p', header: 'Product', render: (r) => <strong>{r.name}</strong> },
        { key: 'k', header: 'SKU', render: (r) => first(r.sku, '—') },
        { key: 'f', header: 'EMS had', align: 'right', render: (r) => num(r.from) },
        { key: 't', header: 'Shopify has', align: 'right', render: (r) => num(r.to) },
        { key: 'r', header: 'Result', render: (r) => RESULT[r.result] || r.result },
      ]} />
    </Panel>
    {(data.skipped.length > 0 || data.errors.length > 0) && <Panel title="Not changed">
      <DataTable rows={[...data.skipped, ...data.errors.map((e) => ({ ...e, reason: `Failed: ${e.message}` }))]} rowKey="name" columns={[
        { key: 'p', header: 'Product', render: (r) => <strong>{r.name}</strong> },
        { key: 'k', header: 'SKU', render: (r) => first(r.sku, '—') },
        { key: 'r', header: 'Reason', render: (r) => r.reason },
      ]} />
    </Panel>}
  </>
}

function Webhooks({ data }) {
  if (data.status === 'error') return <Panel title="Shopify webhooks"><p className="modal-note">Could not check which webhooks Shopify has registered: {data.error}</p></Panel>
  if (data.missing.length === 0) return <Panel title="Shopify webhooks"><p className="modal-note">All webhooks EMS needs are registered in Shopify.</p></Panel>
  return <Panel title="Shopify webhooks">
    <p className="modal-note">These webhooks were not found for the connected Shopify app, so Shopify never sends those events to EMS: <strong>{data.missing.map(topicName).join(', ')}</strong>. If you added them by hand in Shopify admin (Settings → Notifications), they may not show here.</p>
  </Panel>
}

export default function Reconcile() {
  const { api, isOwner } = useApp()
  const [result, setResult] = useState(null)
  const runs = useResource('/reconcile/runs?limit=10')
  const action = useAction()

  const run = async () => {
    if (!window.confirm('Compare all Shopify orders and stock with EMS and apply only what never reached EMS? Changes that already arrived are left alone. Nothing is written to Shopify.')) return
    const res = await action.run(() => api.post('/reconcile', {}), 'Reconcile finished')
    if (res.ok) { setResult(unwrap(res.result)); runs.reload() }
  }

  if (!isOwner) return <><PageHeader title="Reconcile" /><Empty title="Only the owner can reconcile" /></>

  return <>
    <PageHeader title="Reconcile" description="Reads all your Shopify orders and stock and fixes only what never reached EMS (a failed webhook, server down, webhook removed). Anything that already arrived is left alone. EMS only reads from Shopify and never writes to it." actions={
      <Button variant="primary" busy={action.busy} onClick={run}>Reconcile</Button>
    } />
    {action.error && <p className="state-box state-error" role="alert">{action.error}</p>}
    {!result && !action.error && <Panel><Empty title="Not run yet">Click Reconcile to compare Shopify with EMS and fix what is missing.</Empty></Panel>}
    {result && <>
      <p className="page-description sync-kind">
        Reconcile finished. Run status: <Pill value={result.status === 'SUCCESS' ? 'ACTIVE' : result.status === 'PARTIAL' ? 'DRAFT' : 'ARCHIVED'} /> {label(result.status)}
      </p>
      <Webhooks data={result.webhooks} />
      <Orders data={result.orders} dryRun={result.dryRun} />
      <Inventory data={result.inventory} dryRun={result.dryRun} />
    </>}
    <Panel title="Recent runs">
      {runs.loading ? <Loading /> : runs.error ? <ErrorBox message={runs.error} onRetry={runs.reload} /> : <DataTable rows={asList(runs.data)} empty="No runs yet" columns={[
        { key: 'w', header: 'When', render: (r) => dateTime(r.startedAt) },
        { key: 'm', header: 'Mode', render: (r) => (r.dryRun ? 'Check only' : 'Reconcile') },
        { key: 's', header: 'Status', render: (r) => label(r.status) },
        { key: 'o', header: 'Orders fixed', align: 'right', render: (r) => (r.dryRun ? '—' : num(r.summary?.orders?.applied ?? 0)) },
        { key: 'i', header: 'Stock fixed', align: 'right', render: (r) => (r.dryRun ? '—' : num(r.summary?.inventory?.updated ?? 0)) },
      ]} />}
    </Panel>
  </>
}
