import { useState } from 'react'
import { useApp } from '../context/AppContext'
import useAction from '../hooks/useAction'
import { Field, PageHeader, Panel } from '../components/ui'

export default function Workers() {
  const { api } = useApp()
  const action = useAction()
  const [created, setCreated] = useState([])
  const submit = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const body = { name: String(data.get('name')).trim(), email: String(data.get('email')).trim(), password: String(data.get('password')) }
    const res = await action.run(() => api.post('/users/workers', body), 'Worker account created')
    if (res.ok) { setCreated((c) => [{ name: body.name, email: body.email }, ...c]); form.reset() }
  }
  return <>
    <PageHeader title="Workers" description="Create accounts for staff. Workers can view data and take orders, but can’t record payments, cancel or sync Shopify." />
    <div className="two-col">
      <Panel title="New worker account">
        <form className="modal-form pad" onSubmit={submit}>
          <Field label="Full name"><input name="name" required autoComplete="off" /></Field>
          <Field label="Email"><input name="email" type="email" required autoComplete="off" /></Field>
          <Field label="Temporary password" hint="8–72 characters. Share it securely."><input name="password" type="password" minLength={8} maxLength={72} required autoComplete="new-password" /></Field>
          {action.error && <p className="form-error" role="alert">{action.error}</p>}
          <div><button type="submit" className="primary-button" disabled={action.busy}>{action.busy ? 'Creating…' : 'Create worker'}</button></div>
        </form>
      </Panel>
      <Panel title="Created this session">
        {created.length ? <ul className="plain-list">{created.map((w) => <li key={w.email}><strong>{w.name}</strong><span>{w.email}</span></li>)}</ul>
          : <div className="empty-state"><strong>No accounts yet</strong><p>Accounts you create here will be listed for this session.</p></div>}
      </Panel>
    </div>
  </>
}
