import { useEffect, useState } from 'react'
import { api, getApiError } from './api'

export function useResource<T>(path: string | null, fallback: string) {
  const [version, refresh] = useState(0)
  const [result, setResult] = useState<{ path: string; version: number; data?: T; error?: string }>()
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    const { signal } = controller
    void api
      .get<T>(path, { signal })
      .then(({ data }) => {
        if (!signal.aborted) setResult({ path, version, data })
      })
      .catch((reason) => {
        if (!signal.aborted) setResult({ path, version, error: getApiError(reason, fallback) })
      })
    return () => controller.abort()
  }, [path, version, fallback])
  const current = result?.path === path && result.version === version ? result : undefined
  return {
    data: current?.data,
    error: current?.error,
    loading: !!path && !current,
    retry: () => refresh((n) => n + 1),
  }
}
