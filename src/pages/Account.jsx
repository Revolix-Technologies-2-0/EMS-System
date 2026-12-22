import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import useAction from '../hooks/useAction'
import { authApi, unwrap } from '../utils/api'
import { Field, PageHeader, Panel } from '../components/ui'
import PasswordInput from '../components/auth/PasswordInput'

export default function Account() {
  const { user, role, token } = useApp()
  const action = useAction()
  const [profile, setProfile] = useState(user)
  const [localError, setLocalError] = useState('')
  useEffect(() => {
    let active = true
    authApi.me(token).then((res) => { const u = unwrap(res); const next = u?.user || u; if (active && next && typeof next === 'object') setProfile((p) => ({ ...p, ...next })) }).catch(() => {})
    return () => { active = false }
  }, [token])

  const submit = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const currentPassword = String(data.get('currentPassword'))
    const newPassword = String(data.get('newPassword'))
    if (newPassword !== String(data.get('confirm'))) return setLocalError('New passwords do not match.')
    if (newPassword === currentPassword) return setLocalError('New password must be different from the current one.')
    setLocalError('')
    const res = await action.run(() => authApi.changePassword(token, currentPassword, newPassword), 'Password changed')
    if (res.ok) form.reset()
  }
  const company = profile?.companyName || profile?.company?.name || profile?.company
  const rows = [['Name', profile?.name], ['Email', profile?.email], ['Role', role], ...(company && typeof company === 'string' ? [['Company', company]] : [])]
  const error = localError || action.error
  return <>
    <PageHeader title="Account" description="Your profile and password." />
    <div className="two-col">
      <Panel title="Profile">
        <dl className="pad" style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '10px 18px', margin: 0 }}>
          {rows.map(([k, v]) => <div key={k} style={{ display: 'contents' }}><dt style={{ color: '#5d6a63' }}>{k}</dt><dd style={{ margin: 0, fontWeight: 600 }}>{v || '—'}</dd></div>)}
        </dl>
      </Panel>
      <Panel title="Change password">
        <form className="modal-form pad" onSubmit={submit}>
          <Field label="Current password"><PasswordInput className="" name="currentPassword" required autoComplete="current-password" /></Field>
          <Field label="New password" hint="At least 8 characters."><PasswordInput className="" name="newPassword" required minLength={8} maxLength={72} autoComplete="new-password" /></Field>
          <Field label="Confirm new password"><PasswordInput className="" name="confirm" required autoComplete="new-password" /></Field>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div><button type="submit" className="primary-button" disabled={action.busy}>{action.busy ? 'Saving…' : 'Change password'}</button></div>
        </form>
      </Panel>
    </div>
  </>
}
