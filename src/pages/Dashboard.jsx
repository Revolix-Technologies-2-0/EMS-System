import { useMemo, useState } from 'react'
import useResource from '../hooks/useResource'
import { qs, unwrap, asList } from '../utils/api'
import { DataTable, ErrorBox, Loading, PageHeader, Panel, Pill, Stat } from '../components/ui'
import { dateTime, first, label, money, num } from '../utils/format'

const iso = (d) => d.toISOString().slice(0, 10)
const isNum = (v) => typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)))
const MONEY_HINT = /amount|payable|outstanding|revenue|paid|cost|value|purchase/i

// Flatten nested objects into { label, value } scalars so unknown response shapes still render.
function scalars(obj, prefix = '') {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return []
  return Object.entries(obj).flatMap(([k, v]) => {
    const name = prefix ? `${prefix} ${k}` : k
    if (isNum(v)) return [{ name: label(name.replace(/([A-Z])/g, ' $1')), value: MONEY_HINT.test(k) ? money(v) : num(v) }]
    if (v && typeof v === 'object' && !Array.isArray(v)) return scalars(v, k)
    return []
  })
}

export default function Dashboard() {
  const [range, setRange] = useState(() => ({ from: iso(new Date(Date.now() - 29 * 864e5)), to: iso(new Date()) }))
  const { data, loading, error, reload } = useResource(`/dashboard${qs(range)}`)
  const body = unwrap(data) || {}
  const stats = useMemo(() => scalars(Object.fromEntries(Object.entries(body).filter(([k]) => !/recent|daily|feed|activity|summar(y|ies)$/i.test(k) || typeof body[k] === 'object' && !Array.isArray(body[k])))), [body])
  const orders = asList(first(body.recentOrders, body.orders))
  const moves = asList(first(body.recentMovements, body.recentInventoryActivity, body.movements, body.activity))

  return <>
    <PageHeader title="Dashboard" description="Stock, purchases and orders for the selected period." actions={<>
      <label className="inline-field">From<input type="date" value={range.from} max={range.to} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} /></label>
      <label className="inline-field">To<input type="date" value={range.to} min={range.from} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} /></label>
    </>} />
    {loading && <Loading />}
    {error && <ErrorBox message={error} onRetry={reload} />}
    {!loading && !error && <>
      {stats.length > 0 && <section className="stat-grid" aria-label="Key figures">{stats.map((s) => <Stat key={s.name} title={s.name} value={s.value} />)}</section>}
      <div className="two-col">
        <Panel title="Recent orders"><DataTable rows={orders} empty="No orders in this period" columns={[
          { key: 'n', header: 'Order', render: (o) => first(o.orderNumber, o.name, o.id) },
          { key: 'c', header: 'Customer', render: (o) => first(o.customerName, o.customer, '—') },
          { key: 'ch', header: 'Channel', render: (o) => label(first(o.channel, o.source)) },
          { key: 's', header: 'Status', render: (o) => <Pill value={first(o.fulfillmentStatus, o.status)} /> },
          { key: 'a', header: 'Amount', align: 'right', render: (o) => money(first(o.totalAmount, o.amount, o.total)) },
        ]} /></Panel>
        <Panel title="Inventory activity"><DataTable rows={moves} empty="No stock movement yet" columns={[
          { key: 'p', header: 'Product', render: (m) => first(m.productName, m.product?.name, m.productId, '—') },
          { key: 't', header: 'Type', render: (m) => label(first(m.type, m.movementType)) },
          { key: 'q', header: 'Qty', align: 'right', render: (m) => num(first(m.quantityChange, m.quantity)) },
          { key: 'd', header: 'When', render: (m) => dateTime(first(m.createdAt, m.date)) },
        ]} /></Panel>
      </div>
    </>}
  </>
}
