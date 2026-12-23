import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import { ApiError, asList, getApiErrorMessage, unwrap } from '../utils/api'
import { DataTable, Loading, Pill } from './ui'
import { dateTime, first, money } from '../utils/format'

// Owner-only payment history for an order or invoice: GET /orders/:id/payments or /invoices/:id/payments.
// `version` changes after a payment is recorded so the list reloads.
export default function PaymentHistory({ path, version }) {
  const { api } = useApp()
  const [state, setState] = useState({ loading: true, data: null, error: '' })
  useEffect(() => {
    let active = true
    setState((s) => ({ ...s, loading: true, error: '' }))
    api.get(path)
      .then((res) => active && setState({ loading: false, data: unwrap(res), error: '' }))
      .catch((err) => active && setState({ loading: false, data: null, error: err instanceof ApiError && err.status === 404 ? 'Payment history is not available yet.' : getApiErrorMessage(err) }))
    return () => { active = false }
  }, [api, path, version])

  const d = state.data
  const rows = asList(d?.payments)
  const balance = Number(d?.balance)
  return <section aria-label="Payment history">
    <h3 className="sub-heading">Payment history</h3>
    {state.loading ? <Loading /> : state.error ? <p className="form-error" role="alert">{state.error}</p> : <>
      <dl className="detail-list">
        <div><dt>Total</dt><dd>{money(d?.totalAmount)}</dd></div>
        <div><dt>Paid</dt><dd>{money(d?.paidAmount)}</dd></div>
        <div><dt>Balance</dt><dd style={balance < 0 ? { color: '#b42318', fontWeight: 700 } : undefined}>{money(d?.balance)}{balance < 0 ? ' (overpaid)' : ''}</dd></div>
        <div><dt>Status</dt><dd><Pill value={d?.status} /></dd></div>
      </dl>
      <DataTable rows={rows} empty="No payments recorded" columns={[
        { key: 'd', header: 'Date', render: (p) => dateTime(first(p.paidAt, p.createdAt)) },
        { key: 'a', header: 'Amount', align: 'right', render: (p) => money(p.amount) },
        { key: 'm', header: 'Method', render: (p) => p.paymentMethod || '—' },
        { key: 'n', header: 'Note', render: (p) => p.notes || '—' },
        { key: 'r', header: 'Recorded by', render: (p) => first(p.recordedBy?.name, '—') },
      ]} />
    </>}
  </section>
}
