import { useState } from 'react'
import AuthLayout from './AuthLayout'
import PasswordInput from './PasswordInput'
import RolePicker from './RolePicker'

export default function Login({ onLogin, loading, error, notice, onSignup, onForgot, initialRole = '', suggestRole = '' }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState(initialRole)
  const submit = (event) => {
    event.preventDefault()
    onLogin(email.trim(), password, role)
  }
  return <AuthLayout title="Log in" subtitle="Use your work account to continue."
    footer={onSignup && <>New here? <button type="button" className="auth-link" onClick={onSignup}>Create an account</button></>}>
    {notice && <p className="auth-notice" role="status">{notice}</p>}
    {error && <p role="alert" className="auth-error">{error}{suggestRole && suggestRole !== role && <> <button type="button" className="auth-link" onClick={() => setRole(suggestRole)}>Log in as {suggestRole === 'OWNER' ? 'Owner' : 'Worker'} instead</button></>}</p>}
    <form onSubmit={submit} className="auth-form">
      <RolePicker value={role} onChange={setRole} legend="Log in as" name="login-role" />
      <label className="auth-field">Email
        <input className="auth-input" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" type="email" />
      </label>
      <label className="auth-field">Password
        <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
      </label>
      {onForgot && <p className="auth-foot" style={{ margin: 0, textAlign: 'right' }}><button type="button" className="auth-link" onClick={onForgot}>Forgot password?</button></p>}
      <button disabled={loading} className="auth-btn">{loading ? 'Logging in…' : 'Log in'}</button>
    </form>
  </AuthLayout>
}
