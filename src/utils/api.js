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
  me: (token) => apiRequest('/auth/me', { token }),
}

export const tasksApi = {
  list: (token) => apiRequest('/tasks', { token }),
  create: (token, task) => apiRequest('/tasks', {
    method: 'POST', token, body: JSON.stringify(task),
  }),
}

export function getApiErrorMessage(error) {
  if (error instanceof ApiError && error.status === 401) return 'Session expired. Please log in again.'
  if (error instanceof TypeError) return 'Could not reach the API. Check the API URL and server.'
  return error?.message || 'Something went wrong.'
}
