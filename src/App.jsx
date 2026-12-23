import { useCallback, useEffect, useState } from 'react'
import './styles/app.css'
import AppShell from './components/layout/AppShell'
import { AppProvider, roleOf } from './context/AppContext'
import AuthFlow from './components/auth/AuthFlow'
import { authApi, refreshSession, unwrap } from './utils/api'
import { clearSession, getRefreshToken, getToken, getUser, setUser, startSession, subscribe } from './utils/session'

const SUPPORTED_ROLES = ['OWNER', 'WORKER']
const normalizeUser = (payload) => { const data = unwrap(payload); return data?.user || data }
const stored = () => { const token = getToken(); const user = getUser(); return token && user ? { user } : null }

export default function App() {
  const [session, setSession] = useState(stored)
  // While a stored session is being verified with GET /auth/me we show a loading state, never the login page.
  const [checking, setChecking] = useState(() => Boolean(stored()))
  const [notice, setNotice] = useState('')

  // Keep React in step with the session store: refreshes, logout in another tab, and "refresh token failed".
  useEffect(() => subscribe((event) => {
    if (event.type === 'expired') { setSession(null); setNotice(event.message); return }
    if (event.type === 'cleared') { setSession(null); return }
    const next = stored()
    setSession((prev) => (!next ? null : prev && JSON.stringify(prev.user) === JSON.stringify(next.user) ? prev : next))
  }), [])

  // App start: GET /auth/me. 200 restores the session; 401 runs the refresh flow inside apiRequest; only a failed refresh signs out.
  useEffect(() => {
    if (!getToken() || !getUser()) { setChecking(false); return undefined }
    let active = true
    authApi.me()
      .then((payload) => {
        const fresh = normalizeUser(payload)
        if (active && fresh && roleOf(fresh)) setUser({ ...getUser(), ...fresh })
      })
      .catch(() => { /* network / 5xx: keep the session; a dead refresh token already emitted "expired" */ })
      .finally(() => { if (active) setChecking(false) })
    return () => { active = false }
  }, [])

  const onSession = useCallback((payload) => {
    const data = unwrap(payload) || {}
    const user = data.user || normalizeUser(payload)
    const token = data.token || data.accessToken
    if (!user || !roleOf(user)) throw new Error('Login response must include a user with a role.')
    if (!token) throw new Error('Login response must include a token.')
    setNotice('')
    startSession({ token, refreshToken: data.refreshToken, expiresIn: data.expiresIn, user })
  }, [])

  // Log out of THIS device: POST /auth/logout with { refreshToken }, then clear storage even if the call fails.
  const logout = useCallback(async () => {
    try {
      try { await authApi.logout(getRefreshToken()) } catch (e) {
        // Access token had just expired: get a fresh one, then revoke the new refresh token on the server.
        if (e?.status !== 401) throw e
        await refreshSession(); await authApi.logout(getRefreshToken())
      }
    } catch { /* offline or already invalid: never block the user from logging out */ }
    clearSession()
  }, [])

  if (checking) return <main className="grid min-h-screen place-items-center bg-[#1c1c1c] text-white">Loading…</main>
  if (!session) return <AuthFlow onSession={onSession} sessionNotice={notice} />
  if (!SUPPORTED_ROLES.includes(roleOf(session.user))) return <AuthFlow onSession={onSession} sessionNotice={`Your account role (${roleOf(session.user) || 'none'}) is not supported. Expected OWNER or WORKER.`} />
  return <AppProvider session={session} onLogout={logout}><AppShell /></AppProvider>
}
