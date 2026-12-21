import { useState } from 'react'
import AuthLayout from './AuthLayout'

export default function Signup({ onSubmit, busy, error, onLogin }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [localError, setLocalError] = useState('')
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const submit = (event) => {
    event.preventDefault()
    if (form.password.length < 8) return setLocalError('Password must be at least 8 characters.')
    if (form.password !== form.confirm) return setLocalError('Passwords do not match.')
    setLocalError('')
    onSubmit({ name: form.name.trim(), email: form.email.trim(), password: form.password })
  }
  const message = localError || error
  return <AuthLayout title="Create your account" subtitle="We’ll email you a 6-digit code to verify it."
    footer={<>Already have an account? <button type="button" className="auth-link" onClick={onLogin}>Log in</button></>}>
    {message && <p role="alert" className="auth-error">{message}</p>}
    <form onSubmit={submit} className="auth-form">
      <label className="auth-field">Full name<input className="auth-input" value={form.name} onChange={set('name')} required autoComplete="name" /></label>
      <label className="auth-field">Email<input className="auth-input" type="email" value={form.email} onChange={set('email')} required autoComplete="email" /></label>
      <div className="auth-field"><label htmlFor="su-pass">Password</label><input id="su-pass" aria-describedby="su-pass-hint" className="auth-input" type="password" value={form.password} onChange={set('password')} required minLength={8} autoComplete="new-password" /><small id="su-pass-hint">At least 8 characters.</small></div>
      <label className="auth-field">Confirm password<input className="auth-input" type="password" value={form.confirm} onChange={set('confirm')} required autoComplete="new-password" /></label>
      <button disabled={busy} className="auth-btn">{busy ? 'Creating account…' : 'Sign up'}</button>
    </form>
  </AuthLayout>
}
