import { useEffect, useState } from 'react'
import AdminDashboard from './components/dashboard/AdminDashboard'
import EmployeeDashboard from './components/dashboard/EmployeeDashboard'
import Login from './components/auth/login'
import { authApi, getApiErrorMessage } from './utils/api'

const TOKEN_KEY = 'ems.auth.token'
const userRole = (user) => String(user?.role || user?.userType || '').toLowerCase()
const normalizeUser = (payload) => payload?.user || payload?.data?.user || payload?.data || payload
const normalizeList = (payload, user) => {
  const list = payload?.tasks || payload?.data?.tasks || user?.tasks
  return Array.isArray(list) ? list : []
}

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
  const [tasks, setTasks] = useState(() => {
    const storedUser = sessionStorage.getItem('ems.auth.user')
    try { return storedUser ? normalizeList({ user: JSON.parse(storedUser) }, JSON.parse(storedUser)) : [] } catch { return [] }
  })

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
      const loginTasks = normalizeList(payload, user)
      sessionStorage.setItem(TOKEN_KEY, token)
      sessionStorage.setItem('ems.auth.user', JSON.stringify(user))
      setSession({ token, user })
      setTasks(loginTasks)
    } catch (err) {
      setSession(null)
      sessionStorage.removeItem(TOKEN_KEY)
      sessionStorage.removeItem('ems.auth.user')
      setError(getApiErrorMessage(err))
    } finally { setSubmitting(false) }
  }

  const logout = () => {
    sessionStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem('ems.auth.user')
    setSession(null); setTasks([]); setError('')
  }

  if (loading) return <main className="grid min-h-screen place-items-center bg-[#1c1c1c] text-white">Loading…</main>
  if (!session) return <Login onLogin={handleLogin} loading={submitting} error={error} />
  if (userRole(session.user).includes('admin')) return <AdminDashboard user={session.user} tasks={tasks} onLogout={logout} />
  if (userRole(session.user).includes('employee')) return <EmployeeDashboard data={session.user} tasks={tasks} onLogout={logout} />
  return <main className="min-h-screen bg-[#1c1c1c] p-8 text-white"><p role="alert">Your account role is not supported by this dashboard.</p><button onClick={logout} className="mt-4 rounded bg-red-600 px-4 py-2">Log out</button></main>
}
