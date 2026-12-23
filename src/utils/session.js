// Persistent session (localStorage, shared by all tabs): access token + refresh token + user.
// Passwords are never stored. Always read tokens from here right before using them.
const KEYS = { token: 'ems.auth.token', refresh: 'ems.auth.refresh', user: 'ems.auth.user', expiresAt: 'ems.auth.expiresAt' }
const store = typeof window !== 'undefined' ? window.localStorage : null
const listeners = new Set()

// Sessions saved by older versions lived in sessionStorage without a refresh token; drop them.
try { Object.values(KEYS).forEach((k) => window.sessionStorage.removeItem(k)) } catch { /* ignore */ }

const read = (k) => { try { return store?.getItem(k) ?? null } catch { return null } }
const write = (k, v) => { try { if (v == null) store?.removeItem(k); else store?.setItem(k, v) } catch { /* storage full / blocked */ } }
const emit = (event) => listeners.forEach((fn) => fn(event))

export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn) }
export const getToken = () => read(KEYS.token)
export const getRefreshToken = () => read(KEYS.refresh)
export const getExpiresAt = () => Number(read(KEYS.expiresAt)) || 0
export function getUser() { try { return JSON.parse(read(KEYS.user)) } catch { return null } }

// Store a fresh token pair (login / refresh / change-password). Replaces BOTH tokens: the old refresh token is dead.
export function setTokens({ token, refreshToken, expiresIn }) {
  if (token) write(KEYS.token, token)
  if (refreshToken) write(KEYS.refresh, refreshToken)
  write(KEYS.expiresAt, Number(expiresIn) > 0 ? String(Date.now() + Number(expiresIn) * 1000) : null)
  emit({ type: 'change' })
}
export function setUser(user) { write(KEYS.user, user ? JSON.stringify(user) : null); emit({ type: 'change' }) }
export function startSession({ token, refreshToken, expiresIn, user }) {
  write(KEYS.token, token); write(KEYS.refresh, refreshToken || null); write(KEYS.user, JSON.stringify(user))
  write(KEYS.expiresAt, Number(expiresIn) > 0 ? String(Date.now() + Number(expiresIn) * 1000) : null)
  emit({ type: 'change' })
}
export function clearSession() { Object.values(KEYS).forEach((k) => write(k, null)); emit({ type: 'cleared' }) }
// The refresh token itself failed: the session is really over.
export function expireSession(message = 'Session expired, please log in again.') {
  Object.values(KEYS).forEach((k) => write(k, null)); emit({ type: 'expired', message })
}

// Another tab changed the session.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === null || Object.values(KEYS).includes(e.key)) emit({ type: 'change', external: true })
  })
}
