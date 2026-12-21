import { useCallback, useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import { getApiErrorMessage } from '../utils/api'

// Loads `path` (null skips the request). Returns { data, loading, error, reload }.
export default function useResource(path) {
  const { api } = useApp()
  const [state, setState] = useState({ data: null, loading: Boolean(path), error: '' })
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!path) { setState({ data: null, loading: false, error: '' }); return undefined }
    let active = true
    setState((s) => ({ ...s, loading: true, error: '' }))
    api.get(path)
      .then((data) => active && setState({ data, loading: false, error: '' }))
      .catch((err) => active && setState({ data: null, loading: false, error: getApiErrorMessage(err) }))
    return () => { active = false }
  }, [api, path, tick])
  const reload = useCallback(() => setTick((t) => t + 1), [])
  return { ...state, reload }
}
