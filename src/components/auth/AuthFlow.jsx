import { useState } from 'react'
import Login from './login'
import Signup from './Signup'
import VerifyOtp from './VerifyOtp'
import { authApi, getApiErrorMessage } from '../../utils/api'

// The backend has no sign-up/OTP routes yet; the link stays hidden until VITE_ENABLE_SIGNUP=true.
const SIGNUP_ENABLED = import.meta.env.VITE_ENABLE_SIGNUP === 'true'

// view: 'login' | 'signup' | 'verify'. Sign-up -> email OTP -> back to log in.
export default function AuthFlow({ onLogin, loading, error: loginError }) {
  const [view, setView] = useState('login')
  const [pending, setPending] = useState(null) // { email }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const go = (next) => { setView(next); setError(''); if (next !== 'login') setNotice('') }

  const signup = async (data) => {
    setBusy(true); setError('')
    try { await authApi.signup(data); setPending({ email: data.email }); go('verify') }
    catch (err) { setError(getApiErrorMessage(err)) }
    finally { setBusy(false) }
  }
  const verify = async (otp) => {
    setBusy(true); setError('')
    try { await authApi.verifyOtp(pending.email, otp); setNotice('Email verified. You can log in now.'); go('login') }
    catch (err) { setError(getApiErrorMessage(err)) }
    finally { setBusy(false) }
  }
  const resend = async () => {
    setError('')
    try { await authApi.resendOtp(pending.email); setNotice('') } catch (err) { setError(getApiErrorMessage(err)) }
  }

  if (view === 'signup') return <Signup onSubmit={signup} busy={busy} error={error} onLogin={() => go('login')} />
  if (view === 'verify') return <VerifyOtp email={pending.email} onVerify={verify} onResend={resend} busy={busy} error={error} onBack={() => go('signup')} />
  return <Login onLogin={onLogin} loading={loading} error={loginError} notice={notice} onSignup={SIGNUP_ENABLED ? () => go('signup') : undefined} />
}
