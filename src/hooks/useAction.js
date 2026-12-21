import { useCallback, useState } from 'react'
import { useApp } from '../context/AppContext'
import { getApiErrorMessage } from '../utils/api'

// Wraps a write request: tracks busy/error, shows a toast on success.
export default function useAction() {
  const { notify } = useApp()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = useCallback(async (fn, success) => {
    setBusy(true); setError('')
    try {
      const result = await fn()
      if (success) notify(success)
      return { ok: true, result }
    } catch (err) {
      const message = getApiErrorMessage(err)
      setError(message)
      return { ok: false, message }
    } finally { setBusy(false) }
  }, [notify])
  return { run, busy, error, clearError: () => setError('') }
}
