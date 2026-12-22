const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function apiRequest(path, { token, ...options } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })
  const payload = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiError(payload?.message || payload?.error || `Request failed (${response.status})`, response.status)
  }
  return payload
}

export const authApi = {
  login: (email, password) => apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  }),
}

export function getApiErrorMessage(error) {
  if (error instanceof ApiError && error.status === 401 && /^Request failed/.test(error.message)) return 'Login rejected. Check that this email and password belong to an account in the backend.'
  if (error instanceof TypeError) return 'Could not reach the API. Check the API URL and server.'
  return error?.message || 'Something went wrong.'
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

export function createApi(token, onUnauthorized) {
  const call = async (path, method, body) => {
    try {
      return await apiRequest(path, { token, method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401 && token) onUnauthorized?.()
      throw error
    }
  }
  return {
    get: (path) => call(path, 'GET'),
    post: (path, body = {}) => call(path, 'POST', body),
    put: (path, body = {}) => call(path, 'PUT', body),
    patch: (path, body = {}) => call(path, 'PATCH', body),
    del: (path) => call(path, 'DELETE'),
  }
}

/* ---------- Sign-up + OTP (endpoints must exist on the backend) ---------- */
Object.assign(authApi, {
  signup: (data) => apiRequest('/auth/signup', { method: 'POST', body: JSON.stringify(data) }),
  verifyOtp: (email, otp) => apiRequest('/auth/verify-otp', { method: 'POST', body: JSON.stringify({ email, otp }) }),
  resendOtp: (email) => apiRequest('/auth/resend-otp', { method: 'POST', body: JSON.stringify({ email }) }),
})

/* ---------- Password recovery, session ---------- */
Object.assign(authApi, {
  forgotPassword: (email) => apiRequest('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (email, otp, newPassword) => apiRequest('/auth/reset-password', { method: 'POST', body: JSON.stringify({ email, otp, newPassword }) }),
  me: (token) => apiRequest('/auth/me', { token }),
  logout: (token) => apiRequest('/auth/logout', { token, method: 'POST', body: JSON.stringify({}) }),
  changePassword: (token, currentPassword, newPassword) => apiRequest('/auth/change-password', { token, method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) }),
})
