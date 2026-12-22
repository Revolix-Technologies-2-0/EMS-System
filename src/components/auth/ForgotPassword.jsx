import { useState } from 'react'
import AuthLayout from './AuthLayout'

export default function ForgotPassword({ onSubmit, busy, error, onBack }) {
  const [email, setEmail] = useState('')
  return <AuthLayout title="Forgot your password?" subtitle="Enter your account email and we’ll send you a 6-digit code to reset it."
    footer={<button type="button" className="auth-link" onClick={onBack}>Back to log in</button>}>
    {error && <p role="alert" className="auth-error">{error}</p>}
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(email.trim()) }} className="auth-form">
      <label className="auth-field">Email<input className="auth-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
      <button disabled={busy} className="auth-btn">{busy ? 'Sending code…' : 'Send reset code'}</button>
    </form>
  </AuthLayout>
}
