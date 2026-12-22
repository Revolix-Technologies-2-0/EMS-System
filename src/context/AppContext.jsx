import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { createApi } from '../utils/api'

const AppContext = createContext(null)
export const useApp = () => useContext(AppContext)

export const roleOf = (user) => String(user?.role || user?.userType || '').toUpperCase()

export function AppProvider({ session, onLogout, onSessionExpired, children }) {
  const api = useMemo(() => createApi(session.token, onSessionExpired || onLogout), [session.token, onSessionExpired, onLogout])
  const role = roleOf(session.user)
  const [toast, setToast] = useState(null)
  const timer = useRef()
  const notify = useCallback((message, tone = 'success') => {
    window.clearTimeout(timer.current)
    setToast({ message, tone })
    timer.current = window.setTimeout(() => setToast(null), 3500)
  }, [])
  const value = useMemo(() => ({ api, user: session.user, role, isOwner: role === 'OWNER', notify, onLogout, token: session.token }), [api, session.user, role, notify, onLogout, session.token])
  return <AppContext.Provider value={value}>
    {children}
    {toast && <div className={`toast-message toast-${toast.tone}`} role="status"><span>{toast.tone === 'error' ? '!' : '✓'}</span>{toast.message}</div>}
  </AppContext.Provider>
}
