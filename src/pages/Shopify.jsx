import { useState } from 'react'
import { useApp } from '../context/AppContext'
import useAction from '../hooks/useAction'
import { unwrap } from '../utils/api'
import { Button, DataTable, PageHeader, Panel, Stat } from '../components/ui'
import { first, label, num } from '../utils/format'

const isScalarNum = (v) => typeof v === 'number'

export default function Shopify() {
  const { api } = useApp()
  const [result, setResult] = useState(null) // { kind, data }
  const action = useAction()
  const run = async (kind) => {
    if (kind === 'apply' && !window.confirm('Apply Shopify quantities to listed stock? Warehouse stock is not changed.')) return
    const res = await action.run(() => api.post(`/shopify/sync/${kind}`), kind === 'apply' ? 'Shopify stock synced' : undefined)
    if (res.ok) setResult({ kind, data: unwrap(res.result) })
  }
  const data = result?.data
  const counts = data && typeof data === 'object' ? Object.entries(data).flatMap(([k, v]) => (isScalarNum(v) ? [[k, v]] : Array.isArray(v) ? [[k, v.length]] : v && typeof v === 'object' ? Object.entries(v).filter(([, n]) => isScalarNum(n)).map(([kk, n]) => [`${k} ${kk}`, n]) : [])) : []
  const lists = data && typeof data === 'object' ? Object.entries(data).filter(([, v]) => Array.isArray(v) && v.length && typeof v[0] === 'object') : []

  return <>
    <PageHeader title="Shopify sync" description="Pull Shopify’s available quantities into listed stock. Preview first; nothing is written until you apply." actions={<>
      <Button busy={action.busy} onClick={() => run('preview')}>Preview sync</Button>
      <Button variant="primary" busy={action.busy} disabled={result?.kind !== 'preview'} onClick={() => run('apply')}>Apply sync</Button>
    </>} />
    {action.error && <p className="state-box state-error" role="alert">{action.error}</p>}
    {!result && !action.error && <Panel><div className="empty-state"><strong>No preview yet</strong><p>Run a preview to see matched, missing and duplicate SKUs.</p></div></Panel>}
    {result && <>
      <p className="page-description sync-kind">{result.kind === 'apply' ? 'Sync applied.' : 'Preview only — no changes made.'}</p>
      {counts.length > 0 && <section className="stat-grid">{counts.map(([k, v]) => <Stat key={k} title={label(k.replace(/([A-Z])/g, '_$1'))} value={num(v)} />)}</section>}
      {lists.map(([k, rows]) => {
        const cols = Object.keys(rows[0]).filter((c) => typeof rows[0][c] !== 'object').slice(0, 5)
        return <Panel key={k} title={label(k.replace(/([A-Z])/g, '_$1'))}><DataTable rows={rows} rowKey={cols[0]} columns={cols.map((c) => ({ key: c, header: label(c.replace(/([A-Z])/g, '_$1')), render: (r) => String(first(r[c], '—')) }))} /></Panel>
      })}
    </>}
  </>
}
