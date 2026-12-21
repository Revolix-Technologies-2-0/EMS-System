import { useState } from 'react'
import useResource from '../hooks/useResource'
import { qs, unwrap, asList } from '../utils/api'
import { DataTable, ErrorBox, Loading, PageHeader, Panel, Pill, Stat } from '../components/ui'
import { dateTime, first, label, money, num } from '../utils/format'

const iso = (d) => d.toISOString().slice(0, 10)

export default function Dashboard() {
  const [range, setRange] = useState(() => ({ from: iso(new Date(Date.now() - 29 * 864e5)), to: iso(new Date()) }))
  const { data, loading, error, reload } = useResource(`/dashboard${qs(range)}`)
  const d = unwrap(data) || {}
  const stock = d.currentStock || {}
  const orders = d.orders || {}
  const orderRows = asList(orders.recent)
  const moves = asList(d.recentMovements)

  return <>
    <PageHeader title="Dashboard" description="Stock, purchases and orders for the selected period." actions={<>
      <label className="inline-field">From<input type="date" value={range.from} max={range.to} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} /></label>
      <label className="inline-field">To<input type="date" value={range.to} min={range.from} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} /></label>
    </>} />
    {loading && <Loading />}
    {error && <ErrorBox message={error} onRetry={reload} />}
    {!loading && !error && <>
      <section className="stat-grid" aria-label="Key figures">
        <Stat title="Total tracked stock" value={num(stock.overallTracked)} hint="Warehouse + Shopify listed" />
        <Stat title="Warehouse stock" value={num(stock.warehouse)} />
        <Stat title="Shopify listed" value={num(stock.shopifyListed)} />
        <Stat title="Buying (not received)" value={num(stock.buying)} />
        <Stat title="Purchases this period" value={money(d.periodPurchases?.value)} hint={`${num(d.periodPurchases?.count)} purchases`} />
        <Stat title="Owed to vendors" value={money(d.vendorPayables?.total)} />
        <Stat title="Shopify orders" value={num(orders.shopify?.total)} hint={`${num(orders.shopify?.unfulfilled)} unfulfilled`} />
        <Stat title="App orders" value={num(orders.inventoryApp?.total)} hint={`${num(orders.inventoryApp?.unfulfilled)} unfulfilled`} />
      </section>
      <div className="two-col">
        <Panel title="Recent orders"><DataTable rows={orderRows} empty="No orders in this period" columns={[
          { key: 'n', header: 'Order', render: (o) => o.orderNumber },
          { key: 'c', header: 'Customer', render: (o) => first(o.customerName, '—') },
          { key: 'ch', header: 'Channel', render: (o) => label(o.channel) },
          { key: 's', header: 'Status', render: (o) => <Pill value={first(o.fulfillmentStatus, o.status)} /> },
          { key: 'a', header: 'Amount', align: 'right', render: (o) => money(o.totalAmount) },
        ]} /></Panel>
        <Panel title="Inventory activity"><DataTable rows={moves} empty="No stock movement yet" columns={[
          { key: 'p', header: 'Product', render: (m) => first(m.product?.name, m.productName, '—') },
          { key: 't', header: 'Type', render: (m) => label(m.type) },
          { key: 'b', header: 'Bucket', render: (m) => label(m.bucket) },
          { key: 'q', header: 'Change', align: 'right', render: (m) => num(m.quantityChange) },
          { key: 'd', header: 'When', render: (m) => dateTime(m.createdAt) },
        ]} /></Panel>
      </div>
    </>}
  </>
}
