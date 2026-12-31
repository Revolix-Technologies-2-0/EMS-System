import { useApp } from '../context/AppContext'
import useAction from '../hooks/useAction'
import { asList } from '../utils/api'
import { Field, FormModal } from './ui'
import { first, num } from '../utils/format'

// Makes the invoice for one order. Customer and items come from the order; stock is not touched
// again because the order already took it. Only an owner can record a payment.
export default function OrderInvoiceForm({ order, onClose, onCreated }) {
  const { api, isOwner } = useApp()
  const action = useAction()

  const submit = async (form) => {
    const str = (k) => String(form.get(k) || '').trim() || undefined
    const amount = (k) => (form.get(k) ? Number(form.get(k)) : undefined)
    const body = {
      orderId: order.id, customerAddress: str('customerAddress'), notes: str('notes'),
      items: asList(order.items).map((i) => ({ orderItemId: i.id, unitPrice: Number(form.get('price-' + i.id) || 0) })),
      serviceCharges: amount('serviceCharges'), discount: amount('discount'),
      ...(isOwner ? { paymentMethod: str('paymentMethod'), paidAmount: amount('paidAmount') } : {}),
    }
    const res = await action.run(() => api.post('/invoices', body), 'Invoice created')
    if (res.ok) onCreated()
  }

  return <FormModal wide title={`Invoice for ${first(order.orderNumber, 'order')}`} onClose={onClose} onSubmit={submit} busy={action.busy} error={action.error} submitLabel="Create invoice">
    <p className="modal-note">Customer and items come from this order. Stock was already taken when the order was made, so it is not taken again.</p>
    <dl className="detail-list"><div><dt>Customer</dt><dd>{order.customerName}<br /><small>{order.customerPhone}</small></dd></div></dl>
    <h3 className="sub-heading">Items</h3>
    {asList(order.items).map((i) => <div className="form-row" key={i.id}>
      <Field label="Product"><input value={`${first(i.productName, i.product?.name)} × ${num(i.quantity)}`} disabled readOnly /></Field>
      <Field label="Price (each)"><input name={'price-' + i.id} type="number" min="0" step="0.01" required defaultValue={first(Number(i.unitPrice) > 0 ? i.unitPrice : undefined, i.product?.sellingPrice, '')} /></Field>
    </div>)}
    <Field label="Customer address"><input name="customerAddress" defaultValue={order.shippingAddress || ''} /></Field>
    <div className="form-row">{isOwner && <Field label="Payment method"><input name="paymentMethod" placeholder="Cash" /></Field>}<Field label="Service charges"><input name="serviceCharges" type="number" min="0" step="0.01" /></Field></div>
    <div className="form-row"><Field label="Discount"><input name="discount" type="number" min="0" step="any" /></Field>{isOwner && <Field label="Paid now" hint="Optional. Cannot be more than the total."><input name="paidAmount" type="number" min="0" step="any" /></Field>}</div>
    {!isOwner && <p className="modal-note">Payments are recorded by an owner after the invoice is created.</p>}
    <Field label="Notes"><input name="notes" defaultValue={order.notes || ''} /></Field>
  </FormModal>
}
