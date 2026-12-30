import { useEffect, useState } from 'react'
import { isAxiosError } from 'axios'
import { api, getApiError } from './api'
import { itemId, type DirectoryUser, type DocumentItem } from '../types'

export type Permission = 'VIEW' | 'DOWNLOAD' | 'EDIT'
type Grant = { id?: string; _id?: string; permission: Permission; expiresAt: string | null }
export type Outgoing = Grant & { sharedWithUserId: DirectoryUser | string | null }
export type Received = Grant & { documentId: DocumentItem | null }

export function person(share: Outgoing) {
  const user = share.sharedWithUserId
  if (typeof user === 'string') return { id: user, name: user, email: '' }
  return user
    ? { id: itemId(user), name: user.name, email: user.email }
    : { id: '', name: 'Tài khoản không khả dụng', email: '' }
}

export function active(share: Grant, now: number) {
  return !share.expiresAt || Date.parse(share.expiresAt) > now
}

// Hide expired actions even when the page stays open.
export function useExpiryClock(items?: Grant[]) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!items?.some((item) => item.expiresAt)) return
    function tick() {
      setNow(Date.now())
    }
    const next = items.reduce((time, s) => {
      const expiry = Date.parse(s.expiresAt ?? '')
      return expiry > now ? Math.min(expiry, time) : time
    }, Infinity)
    const timer = Number.isFinite(next)
      ? window.setTimeout(tick, Math.min(2_147_483_647, Math.max(0, next - Date.now() + 1)))
      : undefined
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [items, now])
  return now
}

export function useDownload(onLost: () => void) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function download(doc: DocumentItem) {
    if (pending || !doc.file) return
    setPending(true)
    setError('')
    try {
      const { data } = await api.get<Blob>('/documents/' + itemId(doc) + '/download', {
        responseType: 'blob',
      })
      const url = URL.createObjectURL(data)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = doc.file.originalName
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (reason) {
      if (isAxiosError(reason) && [403, 404].includes(reason.response?.status ?? 0)) onLost()
      setError(getApiError(reason, 'Không thể tải tệp. Hãy kiểm tra quyền truy cập và thử lại.'))
    } finally {
      setPending(false)
    }
  }
  return { error, pending, download }
}
