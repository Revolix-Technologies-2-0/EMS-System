import { useState } from 'react'
import { useApp } from '../context/AppContext'
import useResource from '../hooks/useResource'
import useAction from '../hooks/useAction'
import { asList } from '../utils/api'
import { Button, DataTable, ErrorBox, Field, FormModal, Loading, PageHeader, Panel } from '../components/ui'

export default function Vendors() {
  const { api, isOwner } = useApp()
  const { data, loading, error, reload } = useResource('/vendors')
  const [editing, setEditing] = useState(null)
  const [query, setQuery] = useState('')
  const action = useAction()
  const rows = asList(data).filter((v) => `${v.name} ${v.phone || ''} ${v.email || ''}`.toLowerCase().includes(query.toLowerCase()))
  const save = async (form) => {
    const body = Object.fromEntries(['name', 'phone', 'email', 'address'].map((k) => [k, String(form.get(k) || '').trim()]).filter(([, v]) => v))
    const res = await action.run(() => (editing.id ? api.put(`/vendors/${editing.id}`, body) : api.post('/vendors', body)), editing.id ? 'Vendor updated' : 'Vendor added')
    if (res.ok) { setEditing(null); reload() }
  }
  const remove = async (v) => {
    if (!window.confirm(`Delete vendor “${v.name}”?`)) return
    const res = await action.run(() => api.del(`/vendors/${v.id}`), 'Vendor deleted')
    if (res.ok) reload()
  }
  return <>
    <PageHeader title="Vendors" description="Suppliers you buy materials from." actions={isOwner && <Button variant="primary" onClick={() => { action.clearError(); setEditing({}) }}>Add vendor</Button>} />
    <Panel title="All vendors" toolbar={<label className="table-search"><input placeholder="Search vendors" aria-label="Search vendors" value={query} onChange={(e) => setQuery(e.target.value)} /></label>}>
      {loading ? <Loading /> : error ? <ErrorBox message={error} onRetry={reload} /> : <DataTable rows={rows} empty="No vendors yet" columns={[
        { key: 'name', header: 'Vendor', render: (v) => <strong>{v.name}</strong> },
        { key: 'phone', header: 'Phone', render: (v) => v.phone || '—' },
        { key: 'email', header: 'Email', render: (v) => v.email || '—' },
        { key: 'address', header: 'Address', render: (v) => v.address || '—' },
        ...(isOwner ? [{ key: 'act', header: '', render: (v) => <span className="row-actions"><Button onClick={() => { action.clearError(); setEditing(v) }}>Edit</Button><Button onClick={() => remove(v)}>Delete</Button></span> }] : []),
      ]} />}
    </Panel>
    {editing && <FormModal title={editing.id ? 'Edit vendor' : 'Add vendor'} onClose={() => setEditing(null)} onSubmit={save} busy={action.busy} error={action.error}>
      <Field label="Name"><input name="name" required defaultValue={editing.name} /></Field>
      <div className="form-row"><Field label="Phone"><input name="phone" type="tel" defaultValue={editing.phone} /></Field><Field label="Email"><input name="email" type="email" defaultValue={editing.email} /></Field></div>
      <Field label="Address"><input name="address" defaultValue={editing.address} /></Field>
    </FormModal>}
  </>
}
