import { useState } from 'react'
import Login from './login'
import Signup from './Signup'
import VerifyOtp from './VerifyOtp'
import ForgotPassword from './ForgotPassword'
import ResetPassword from './ResetPassword'
import { authApi, getApiErrorMessage, unwrap } from '../../utils/api'

// Set VITE_ENABLE_SIGNUP=false to hide the sign-up link.
const SIGNUP_ENABLED = import.meta.env.VITE_ENABLE_SIGNUP !== 'false'
const ROLE_KEY = 'ems.lastRole'

const otpMessage = (err) => {
  if (err?.errorCode === 'INVALID_OTP' || err?.errorCode === 'EXPIRED_OTP') return 'Invalid or expired code. Check the code or request a new one.'
  if (err?.status === 429) return err.message && !/^Request failed/.test(err.message) ? err.message : 'Too many attempts. Please request a new code.'
  return getApiErrorMessage(err)
}

// view: 'login' | 'signup' | 'verify' | 'forgot' | 'reset'.
// Sign-up -> email OTP -> log in; forgot -> reset -> log in. Login with an unverified email opens the OTP screen.
export default function AuthFlow({ onSession, sessionNotice }) {
  const [view, setView] = useState('login')
  const [pending, setPending] = useState(null) // { email, from }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [errorCode, setErrorCode] = useState('')
  const [suggestRole, setSuggestRole] = useState('')
  const [notice, setNotice] = useState('')
  const [lastRole, setLastRole] = useState(() => { try { return window.localStorage.getItem(ROLE_KEY) || '' } catch { return '' } })
  const fail = (err, map = getApiErrorMessage) => { setError(map(err)); setErrorCode(err?.errorCode || '') }
  const go = (next) => { setView(next); setError(''); setErrorCode(''); setSuggestRole(''); if (next !== 'login') setNotice('') }

  const login = async (email, password, role) => {
    setBusy(true); setError(''); setErrorCode(''); setSuggestRole('')
    try {
      const payload = await authApi.login(email, password, role)
      try { window.localStorage.setItem(ROLE_KEY, role) } catch { /* ignore */ }
      setLastRole(role)
      onSession(payload)
    } catch (err) {
      if (err?.errorCode === 'EMAIL_NOT_VERIFIED') { setPending({ email, from: 'login' }); setNotice(''); setView('verify'); setError(''); return }
      if (err?.errorCode === 'ROLE_MISMATCH') setSuggestRole((/registered as (OWNER|WORKER)/i.exec(err.message || '') || [])[1]?.toUpperCase() || '')
      fail(err, (e) => (e?.errorCode === 'INVALID_CREDENTIALS' ? 'Wrong email or password.' : e?.status === 429 ? 'Too many attempts, try again in 15 minutes.' : getApiErrorMessage(e)))
    } finally { setBusy(false) }
  }

  const signup = async (data) => {
    setBusy(true); setError(''); setErrorCode('')
    try {
      const res = unwrap(await authApi.signup(data))
      setPending({ email: res?.email || data.email, from: 'signup' }); go('verify')
    } catch (err) { fail(err, (e) => (e?.errorCode === 'EMAIL_ALREADY_REGISTERED' ? 'This email is already registered.' : getApiErrorMessage(e))) }
    finally { setBusy(false) }
  }
  const verify = async (otp) => {
    setBusy(true); setError('')
    try { await authApi.verifyOtp(pending.email, otp); setNotice('Email verified. You can log in now.'); go('login') }
    catch (err) { fail(err, otpMessage) }
    finally { setBusy(false) }
  }
  const resend = async () => {
    setError('')
    try { await authApi.resendOtp(pending.email) } catch (err) { fail(err, otpMessage) }
  }

  const forgot = async (email) => {
    setBusy(true); setError('')
    try { await authApi.forgotPassword(email); setPending({ email, from: 'forgot' }); go('reset') } // always the same answer: never reveal whether the email exists
    catch (err) { fail(err) }
    finally { setBusy(false) }
  }
  const reset = async (otp, newPassword) => {
    setBusy(true); setError('')
    try { await authApi.resetPassword(pending.email, otp, newPassword); setNotice('Password reset. Log in with your new password.'); go('login') }
    catch (err) { fail(err, otpMessage) }
    finally { setBusy(false) }
  }
  const resendReset = async () => {
    setError('')
    try { await authApi.forgotPassword(pending.email) } catch (err) { fail(err) }
  }

  if (view === 'signup') return <Signup onSubmit={signup} busy={busy} error={error} errorCode={errorCode} onLogin={() => go('login')} />
  if (view === 'verify') return <VerifyOtp email={pending.email} onVerify={verify} onResend={resend} busy={busy} error={error}
    initialWait={pending.from === 'login' ? 0 : 60} backLabel={pending.from === 'login' ? 'Back to log in' : 'Back to sign up'} onBack={() => go(pending.from === 'login' ? 'login' : 'signup')} />
  if (view === 'forgot') return <ForgotPassword onSubmit={forgot} busy={busy} error={error} onBack={() => go('login')} />
  if (view === 'reset') return <ResetPassword email={pending.email} onSubmit={reset} onResend={resendReset} busy={busy} error={error} onBack={() => go('login')} />
  return <Login onLogin={login} loading={busy} error={error} notice={notice || sessionNotice} initialRole={lastRole} suggestRole={suggestRole}
    onSignup={SIGNUP_ENABLED ? () => go('signup') : undefined} onForgot={() => go('forgot')} />
}
