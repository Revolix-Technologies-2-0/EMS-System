export const money = (value) => {
  const n = Number(value)
  return Number.isFinite(n) ? `Rs ${n.toLocaleString('en-PK', { maximumFractionDigits: 2 })}` : '—'
}
export const num = (value) => {
  const n = Number(value)
  return Number.isFinite(n) ? n.toLocaleString('en-PK') : '—'
}
export const date = (value) => {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}
export const dateTime = (value) => {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}
export const label = (value) => String(value ?? '').replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) || '—'
export const first = (...values) => values.find((v) => v !== undefined && v !== null && v !== '')
