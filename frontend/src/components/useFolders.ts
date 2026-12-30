import { useCallback, useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { api, getApiError } from '../lib/api'
import { itemId, type FolderItem } from '../types'

export function useFolderStore() {
  const [items, setItems] = useState<FolderItem[] | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const pending = items === null && !error
  const request = useCallback((signal: AbortSignal) => {
    void api
      .get<FolderItem[]>('/folders', { signal })
      .then(({ data }) => {
        if (!signal.aborted) setItems(data)
      })
      .catch((reason) => {
        if (!signal.aborted) setError(getApiError(reason, 'Không thể tải danh sách thư mục.'))
      })
  }, [])
  function retry() {
    setError('')
    setItems(null)
    setAttempt((value) => value + 1)
  }
  function saveFolder(folder: FolderItem) {
    setItems((old) =>
      [...(old ?? []).filter((f) => itemId(f) !== itemId(folder)), folder].sort((a, b) =>
        a.name.localeCompare(b.name, 'vi'),
      ),
    )
  }
  function removeFolder(id: string) {
    setItems((old) => old?.filter((f) => itemId(f) !== id) ?? null)
  }
  return { items: items ?? [], pending, error, retry, attempt, request, saveFolder, removeFolder }
}

export function useFolders() {
  const store = useOutletContext<ReturnType<typeof useFolderStore>>()
  const { pending, attempt, request } = store
  useEffect(() => {
    if (!pending) return
    const controller = new AbortController()
    request(controller.signal)
    return () => controller.abort()
  }, [pending, attempt, request])
  return store
}
