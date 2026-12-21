import { useCallback, useEffect, useState } from 'react'
import './styles/app.css'
import AppShell from './components/layout/AppShell'
import { AppProvider, roleOf } from './context/AppContext'
import AuthFlow from './components/auth/AuthFlow'
import { authApi, getApiErrorMessage } from './utils/api'

const TOKEN_KEY = 'ems.auth.token'
const SUPPORTED_ROLES = ['OWNER', 'WORKER']
const userRole = (user) => String(user?.role || user?.userType || '').toLowerCase()
const normalizeUser = (payload) => payload?.user || payload?.data?.user || payload?.data || payload
export default function App() {
  const [session, setSession] = useState(() => {
    const token = sessionStorage.getItem(TOKEN_KEY)
    const storedUser = sessionStorage.getItem('ems.auth.user')
    if (!token || !storedUser) return null
    try { return { token, user: JSON.parse(storedUser) } } catch { return null }
  })
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const token = sessionStorage.getItem(TOKEN_KEY)
    if (!token || !sessionStorage.getItem('ems.auth.user')) {
      sessionStorage.removeItem(TOKEN_KEY)
      sessionStorage.removeItem('ems.auth.user')
    }
    setLoading(false)
    return () => { active = false }
  }, [])

  const handleLogin = async (email, password) => {
    setSubmitting(true); setError('')
    try {
      const payload = await authApi.login(email, password)
      const user = normalizeUser(payload)
      const token = payload?.token || payload?.accessToken || payload?.data?.token || payload?.data?.accessToken
      if (!user || !userRole(user)) throw new Error('Login response must include a user with a role.')
      if (!token) throw new Error('Login response must include a token.')
      sessionStorage.setItem(TOKEN_KEY, token)
      sessionStorage.setItem('ems.auth.user', JSON.stringify(user))
      setSession({ token, user })
    } catch (err) {
      setSession(null)
      sessionStorage.removeItem(TOKEN_KEY)
      sessionStorage.removeItem('ems.auth.user')
      setError(getApiErrorMessage(err))
    } finally { setSubmitting(false) }
  }

  const logout = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem('ems.auth.user')
    setSession(null); setError('')
  }, [])

  if (loading) return <main className="grid min-h-screen place-items-center bg-[#1c1c1c] text-white">Loading…</main>
  if (!session) return <AuthFlow onLogin={handleLogin} loading={submitting} error={error} />
  if (!SUPPORTED_ROLES.includes(roleOf(session.user))) return <AuthFlow onLogin={handleLogin} loading={submitting} error={`Your account role (${roleOf(session.user) || 'none'}) is not supported. Expected OWNER or WORKER.`} />
  return <AppProvider session={session} onLogout={logout}><AppShell /></AppProvider>
}
