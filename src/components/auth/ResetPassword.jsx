import { useEffect, useState } from 'react'
import AuthLayout from './AuthLayout'
import PasswordInput from './PasswordInput'
import { passwordProblem } from '../../utils/validate'

export default function ResetPassword({ email, onSubmit, onResend, busy, error, onBack }) {
  const [otp, setOtp] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [localError, setLocalError] = useState('')
  const [wait, setWait] = useState(60)
  useEffect(() => {
    if (wait <= 0) return undefined
    const t = window.setTimeout(() => setWait((w) => w - 1), 1000)
    return () => window.clearTimeout(t)
  }, [wait])
  const submit = (event) => {
    event.preventDefault()
    const problem = passwordProblem(password)
    if (problem) return setLocalError(problem)
    if (password !== confirm) return setLocalError('Passwords do not match.')
    setLocalError('')
    onSubmit(otp, password)
  }
  const resend = async () => { setWait(60); setOtp(''); await onResend() }
  const message = localError || error
  return <AuthLayout title="Reset your password" subtitle={<>If an account exists for <strong>{email}</strong>, a 6-digit code was sent. Enter it and choose a new password.</>}
    footer={<button type="button" className="auth-link" onClick={onBack}>Back to log in</button>}>
    {message && <p role="alert" className="auth-error">{message}</p>}
    <form onSubmit={submit} className="auth-form">
      <div className="auth-field"><label htmlFor="rp-otp">Verification code</label>
        <input id="rp-otp" className="auth-input otp-input" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required />
      </div>
      <label className="auth-field">New password<PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} maxLength={72} autoComplete="new-password" /></label>
      <label className="auth-field">Confirm new password<PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} required autoComplete="new-password" /></label>
      <button disabled={busy || otp.length !== 6} className="auth-btn">{busy ? 'Resetting…' : 'Reset password'}</button>
      <p className="auth-foot" style={{ margin: 0 }}><button type="button" className="auth-link" disabled={wait > 0 || busy} onClick={resend}>{wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}</button></p>
    </form>
  </AuthLayout>
}
