import { expireSession, getRefreshToken, getToken, getExpiresAt, setTokens, subscribe } from './session'

const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(message, status, errorCode) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errorCode = errorCode
  }
}

const parse = async (response) => (response.status === 204 ? null : response.json().catch(() => null))

// Connection state: flips to offline when fetch itself fails (no network / server unreachable), back online on any response.
let online = true
const connListeners = new Set()
const setOnline = (value) => { if (online !== value) { online = value; connListeners.forEach((fn) => fn(value)) } }
export const isOnline = () => online
export const subscribeConnection = (fn) => { connListeners.add(fn); return () => connListeners.delete(fn) }

async function send(path, { token, ...options }) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  }).catch((error) => { setOnline(false); throw error })
  setOnline(true)
  return { response, payload: await parse(response) }
}
const toError = ({ response, payload }) => new ApiError(payload?.message || payload?.error || `Request failed (${response.status})`, response.status, payload?.errorCode)
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/* ---------- Refresh flow (single-flight) ---------- */
let refreshing = null
async function doRefresh(attempt = 0) {
  const sent = getRefreshToken() // read right before use: another tab may have rotated it
  if (!sent) { expireSession(); throw new ApiError('Session expired, please log in again.', 401, 'INVALID_REFRESH_TOKEN') }
  const result = await send('/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken: sent }) }) // network errors propagate and do NOT end the session
  const { response, payload } = result
  if (response.ok) {
    const data = unwrap(payload) || {}
    setTokens({ token: data.token || data.accessToken, refreshToken: data.refreshToken, expiresIn: data.expiresIn }) // store BOTH new tokens immediately
    return true
  }
  if (response.status === 409 && payload?.errorCode === 'REFRESH_TOKEN_ROTATED') {
    if (getRefreshToken() !== sent) return true // another tab already refreshed: use the stored access token
    if (attempt === 0) { await wait(250); return doRefresh(1) }
  }
  if (response.status === 401) { expireSession(); throw new ApiError('Session expired, please log in again.', 401, 'INVALID_REFRESH_TOKEN') }
  throw toError(result) // 400 / 429 / 503 / 5xx: keep the session, surface the error
}
export function refreshSession() {
  if (!refreshing) refreshing = doRefresh().finally(() => { refreshing = null })
  return refreshing
}

/* Proactive refresh ~30 s before the access token expires, so users rarely hit a failed request. */
let timer = null
function schedule() {
  window.clearTimeout(timer)
  const expiresAt = getExpiresAt()
  if (!expiresAt || !getRefreshToken()) return
  const delay = Math.max(expiresAt - Date.now() - 30000, 10000)
  timer = window.setTimeout(() => { refreshSession().catch(() => {}) }, delay)
}
if (typeof window !== 'undefined') {
  subscribe((event) => { if (event.type === 'change') schedule(); else window.clearTimeout(timer) })
  schedule()
}

// auth: true -> attach the stored access token and, on a 401, refresh once and retry once.
// Never intercepted: login, signup, refresh, OTP and password-reset calls (they are not authenticated calls).
export async function apiRequest(path, { auth = false, noRefresh = false, ...options } = {}) {
  const used = auth ? getToken() : null
  let result = await send(path, { ...options, token: used })
  if (result.response.status === 401 && auth && !noRefresh && result.payload?.errorCode !== 'INVALID_CREDENTIALS') {
    const current = getToken()
    if (current && current !== used) { /* another request or tab already refreshed */ } else await refreshSession()
    result = await send(path, { ...options, token: getToken() }) // retry exactly once
  }
  if (!result.response.ok) throw toError(result)
  return result.payload
}

// Downloads a file (e.g. CSV) from an authenticated endpoint. Same 401 -> refresh once -> retry flow as apiRequest.
export async function downloadFile(path, filename) {
  const fetchOnce = (token) => fetch(`${API_BASE_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } }).catch((error) => { setOnline(false); throw error })
  const used = getToken()
  let response = await fetchOnce(used)
  if (response.status === 401) {
    const current = getToken()
    if (!(current && current !== used)) await refreshSession()
    response = await fetchOnce(getToken())
  }
  setOnline(true)
  if (!response.ok) {
    const payload = await response.json().catch(() => null)
    throw new ApiError(payload?.message || `Download failed (${response.status})`, response.status, payload?.errorCode)
  }
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export const authApi = {
  login: (email, password, role) => apiRequest('/auth/login', { method: 'POST', body: JSON.stringify({ email, password, role }) }),
  signup: (data) => apiRequest('/auth/signup', { method: 'POST', body: JSON.stringify(data) }),
  verifyOtp: (email, otp) => apiRequest('/auth/verify-otp', { method: 'POST', body: JSON.stringify({ email, otp }) }),
  resendOtp: (email) => apiRequest('/auth/resend-otp', { method: 'POST', body: JSON.stringify({ email }) }),
  forgotPassword: (email) => apiRequest('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (email, otp, newPassword) => apiRequest('/auth/reset-password', { method: 'POST', body: JSON.stringify({ email, otp, newPassword }) }),
  me: () => apiRequest('/auth/me', { auth: true }),
  // Ends only this device. Never refreshes: an expired token must not block logging out.
  logout: (refreshToken) => apiRequest('/auth/logout', { auth: true, noRefresh: true, method: 'POST', body: JSON.stringify({ refreshToken }) }),
  changePassword: (currentPassword, newPassword) => apiRequest('/auth/change-password', { auth: true, method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) }),
}

const MESSAGES = {
  MAIL_UNAVAILABLE: 'Email service unavailable, try again later.',
  SHOPIFY_CONFIGURATION_ERROR: 'Shopify is not configured yet.',
  INVALID_REFRESH_TOKEN: 'Session expired, please log in again.',
}
// Turns an error into text for the screen. Never decides whether to log out.
export function getApiErrorMessage(error) {
  if (error instanceof TypeError) return 'Could not reach the server. Check your connection and try again.'
  if (!(error instanceof ApiError)) return error?.message || 'Something went wrong.'
  if (MESSAGES[error.errorCode]) return MESSAGES[error.errorCode]
  if (error.status === 403 && (!error.message || error.errorCode === 'FORBIDDEN')) return 'You do not have permission to do this.'
  if (error.status === 429) return error.message && !/^Request failed/.test(error.message) ? error.message : 'Too many attempts. Please wait a little and try again.'
  if (error.status >= 500) return error.message && !/^Request failed/.test(error.message) ? error.message : 'Something went wrong on the server. Please try again.'
  return error.message || 'Something went wrong.'
}

/* ---------- Shared helpers ---------- */
export const unwrap = (payload) => (payload && typeof payload === 'object' && 'data' in payload && !Array.isArray(payload) ? payload.data : payload)

// Backend lists may arrive as [..], {data:[..]}, {items:[..]} or {orders:[..]}; always return an array.
export function asList(payload) {
  const data = unwrap(payload)
  if (Array.isArray(data)) return data
  if (data && typeof data === 'object') {
    for (const key of ['items', 'results', 'rows', 'records']) if (Array.isArray(data[key])) return data[key]
    const firstArray = Object.values(data).find(Array.isArray)
    if (firstArray) return firstArray
  }
  return []
}

export function asPage(payload) {
  const data = unwrap(payload)
  const pagination = payload?.pagination || payload?.meta || data?.pagination || data?.meta || null
  return { list: asList(payload), pagination }
}

export const qs = (params = {}) => {
  const entries = Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  return entries.length ? `?${new URLSearchParams(entries).toString()}` : ''
}

export function createApi() {
  const call = (path, method, body) => apiRequest(path, { auth: true, method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) })
  return {
    get: (path) => call(path, 'GET'),
    post: (path, body = {}) => call(path, 'POST', body),
    put: (path, body = {}) => call(path, 'PUT', body),
    patch: (path, body = {}) => call(path, 'PATCH', body),
    del: (path) => call(path, 'DELETE'),
  }
}

