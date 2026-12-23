import { useEffect, useState } from 'react'
import AuthLayout from './AuthLayout'

export default function VerifyOtp({ email, onVerify, onResend, busy, error, onBack, backLabel = 'Back to sign up', initialWait = 60 }) {
  const [otp, setOtp] = useState('')
  const [wait, setWait] = useState(initialWait)
  useEffect(() => {
    if (wait <= 0) return undefined
    const t = window.setTimeout(() => setWait((w) => w - 1), 1000)
    return () => window.clearTimeout(t)
  }, [wait])
  const submit = (event) => { event.preventDefault(); onVerify(otp) }
  const resend = async () => { setWait(60); setOtp(''); await onResend() }
  return <AuthLayout title="Verify your email" subtitle={<>Enter the 6-digit code sent to <strong>{email}</strong>.</>}
    footer={<button type="button" className="auth-link" onClick={onBack}>{backLabel}</button>}>
    {error && <p role="alert" className="auth-error">{error}</p>}
    <form onSubmit={submit} className="auth-form">
      <div className="auth-field"><label htmlFor="otp">Verification code</label>
        <input id="otp" className="auth-input otp-input" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required aria-describedby="otp-help" />
        <small id="otp-help">Didn’t get it? Check spam, or resend below.</small>
      </div>
      <button disabled={busy || otp.length !== 6} className="auth-btn">{busy ? 'Verifying…' : 'Verify'}</button>
      <p className="auth-foot" style={{ margin: 0 }}><button type="button" className="auth-link" disabled={wait > 0 || busy} onClick={resend}>{wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}</button></p>
    </form>
  </AuthLayout>
}
