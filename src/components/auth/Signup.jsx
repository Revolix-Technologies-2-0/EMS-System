import { useState } from 'react'
import AuthLayout from './AuthLayout'
import PasswordInput from './PasswordInput'
import RolePicker from './RolePicker'
import { passwordProblem } from '../../utils/validate'

export default function Signup({ onSubmit, busy, error, errorCode, onLogin }) {
  const [form, setForm] = useState({ role: '', companyName: '', name: '', email: '', password: '', confirm: '' })
  const [localError, setLocalError] = useState('')
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const submit = (event) => {
    event.preventDefault()
    const problem = passwordProblem(form.password)
    if (problem) return setLocalError(problem)
    if (form.password !== form.confirm) return setLocalError('Passwords do not match.')
    setLocalError('')
    const isOwner = form.role === 'OWNER'
    const company = form.companyName.trim()
    if (isOwner && (company.length < 2 || company.length > 100)) return setLocalError('Company name must be 2–100 characters.')
    onSubmit({ name: form.name.trim(), email: form.email.trim(), password: form.password, role: form.role, ...(isOwner ? { companyName: company } : {}) })
  }
  const message = localError || error
  return <AuthLayout title="Create your account" subtitle="We’ll email you a 6-digit code to verify it."
    footer={<>Already have an account? <button type="button" className="auth-link" onClick={onLogin}>Log in</button></>}>
    {message && <p role="alert" className="auth-error">{message}{!localError && errorCode === 'EMAIL_ALREADY_REGISTERED' && <> <button type="button" className="auth-link" onClick={onLogin}>Log in instead</button></>}</p>}
    <form onSubmit={submit} className="auth-form">
      <RolePicker value={form.role} onChange={(role) => setForm((f) => ({ ...f, role }))} legend="Sign up as" name="su-role" />
      {form.role === 'OWNER' && <label className="auth-field">Company name<input className="auth-input" value={form.companyName} onChange={set('companyName')} required minLength={2} maxLength={100} autoComplete="organization" /></label>}
      <label className="auth-field">Full name<input className="auth-input" value={form.name} onChange={set('name')} required autoComplete="name" /></label>
      <label className="auth-field">Email<input className="auth-input" type="email" value={form.email} onChange={set('email')} required autoComplete="email" /></label>
      <div className="auth-field"><label htmlFor="su-pass">Password</label><PasswordInput id="su-pass" aria-describedby="su-pass-hint" value={form.password} onChange={set('password')} required minLength={8} maxLength={72} autoComplete="new-password" /><small id="su-pass-hint">At least 8 characters.</small></div>
      <label className="auth-field">Confirm password<PasswordInput value={form.confirm} onChange={set('confirm')} required autoComplete="new-password" /></label>
      <button disabled={busy} className="auth-btn">{busy ? 'Creating account…' : 'Sign up'}</button>
    </form>
  </AuthLayout>
}
