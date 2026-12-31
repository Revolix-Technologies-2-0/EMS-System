export const money = (value) => {
  const n = Number(value)
  return Number.isFinite(n) ? `Rs ${n.toLocaleString('en-PK', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}` : '—'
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

// Product.stock is [{ bucket, quantity }]; returns { STOCK, SHOPIFY_LISTED } as numbers.
export const stockByBucket = (product) => {
  const out = { STOCK: 0, SHOPIFY_LISTED: 0 }
  for (const s of product?.stock || []) out[s.bucket] = (out[s.bucket] || 0) + Number(s.quantity || 0)
  return out
}
export const subtract = (a, b) => Number(a || 0) - Number(b || 0)
