import { useState } from 'react'
import Login from './login'
import Signup from './Signup'
import VerifyOtp from './VerifyOtp'
import ForgotPassword from './ForgotPassword'
import ResetPassword from './ResetPassword'
import { authApi, getApiErrorMessage } from '../../utils/api'

// Set VITE_ENABLE_SIGNUP=false to hide the sign-up link.
const SIGNUP_ENABLED = import.meta.env.VITE_ENABLE_SIGNUP !== 'false'
// The backend may not expose these routes yet; a 404 means exactly that.
const friendly = (err) => (err?.status === 404 ? 'Sign-up isn’t available on the server yet. Please ask an owner to create your account.' : getApiErrorMessage(err))

// view: 'login' | 'signup' | 'verify' | 'forgot' | 'reset'. Sign-up -> email OTP -> back to log in; forgot -> reset -> log in.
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
    catch (err) { setError(friendly(err)) }
    finally { setBusy(false) }
  }
  const verify = async (otp) => {
    setBusy(true); setError('')
    try { await authApi.verifyOtp(pending.email, otp); setNotice('Email verified. You can log in now.'); go('login') }
    catch (err) { setError(friendly(err)) }
    finally { setBusy(false) }
  }
  const resend = async () => {
    setError('')
    try { await authApi.resendOtp(pending.email); setNotice('') } catch (err) { setError(getApiErrorMessage(err)) }
  }

  const forgot = async (email) => {
    setBusy(true); setError('')
    try { await authApi.forgotPassword(email); setPending({ email }); go('reset') }
    catch (err) { setError(getApiErrorMessage(err)) }
    finally { setBusy(false) }
  }
  const reset = async (otp, newPassword) => {
    setBusy(true); setError('')
    try { await authApi.resetPassword(pending.email, otp, newPassword); setNotice('Password reset. You can log in with your new password.'); go('login') }
    catch (err) { setError(getApiErrorMessage(err)) }
    finally { setBusy(false) }
  }
  const resendReset = async () => {
    setError('')
    try { await authApi.forgotPassword(pending.email) } catch (err) { setError(getApiErrorMessage(err)) }
  }

  if (view === 'forgot') return <ForgotPassword onSubmit={forgot} busy={busy} error={error} onBack={() => go('login')} />
  if (view === 'reset') return <ResetPassword email={pending.email} onSubmit={reset} onResend={resendReset} busy={busy} error={error} onBack={() => go('login')} />
  if (view === 'signup') return <Signup onSubmit={signup} busy={busy} error={error} onLogin={() => go('login')} />
  if (view === 'verify') return <VerifyOtp email={pending.email} onVerify={verify} onResend={resend} busy={busy} error={error} onBack={() => go('signup')} />
  return <Login onLogin={onLogin} loading={loading} error={loginError} notice={notice} onSignup={SIGNUP_ENABLED ? () => go('signup') : undefined} onForgot={() => go('forgot')} />
}
