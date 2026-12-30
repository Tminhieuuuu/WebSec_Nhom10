import { useEffect, useState } from 'react'
import { isAxiosError } from 'axios'
import { api, getApiError } from './api'
import type { User } from '../auth/auth-context'
import { itemId, type DocumentItem, type FolderItem, type Paginated } from '../types'

export const sharesEnabled = import.meta.env.VITE_SHARES_ENABLED === 'true'
type Grant = {
  permission: 'VIEW' | 'DOWNLOAD' | 'EDIT'
  expiresAt: string | null
  documentId: DocumentItem | string
}
type GrantMap = Map<string, Grant>

export function rights(doc: DocumentItem, user: User, grants?: GrantMap) {
  const owner = doc.ownerId === user.id || user.role === 'ADMIN'
  const manager =
    user.role === 'MANAGER' &&
    !!user.departmentId &&
    user.departmentId === doc.departmentId &&
    doc.classification !== 'RESTRICTED'
  const manage = owner || manager
  const grant = grants?.get(itemId(doc))
  const active = grant && (!grant.expiresAt || Date.parse(grant.expiresAt) > Date.now())
  const edit = manage || !!(active && grant.permission === 'EDIT')
  const download = !!doc.file && (edit || !!(active && grant.permission === 'DOWNLOAD'))
  return { edit, download, move: owner, remove: manage, share: manage && sharesEnabled }
}

// Load grants only when the combined API is configured and a document needs them.
export function useGrants(needed: boolean, revision: number) {
  const [result, setResult] = useState<{ revision: number; grants?: GrantMap; error?: string }>()
  useEffect(() => {
    if (!sharesEnabled || !needed) return
    const controller = new AbortController()
    const { signal } = controller
    async function read() {
      const grants: GrantMap = new Map()
      for (let page = 1; !signal.aborted; page++) {
        const { data } = await api.get<Paginated<Grant>>('/shares/received', {
          params: { page, limit: 100 },
          signal,
        })
        for (const grant of data.items) {
          const id = typeof grant.documentId === 'string' ? grant.documentId : itemId(grant.documentId)
          grants.set(id, grant)
        }
        if (!data.items.length || page >= data.pages || !data.pages) break
      }
      if (!signal.aborted) setResult({ revision, grants })
    }
    void read().catch((reason) => {
      if (!signal.aborted)
        setResult({ revision, error: getApiError(reason, 'Không thể kiểm tra quyền chia sẻ.') })
    })
    return () => controller.abort()
  }, [needed, revision])
  return needed && result?.revision === revision ? result : undefined
}

export function lostAccess(reason: unknown) {
  return isAxiosError(reason) && [403, 404].includes(reason.response?.status ?? 0)
}

export async function downloadDocument(doc: DocumentItem) {
  const { data } = await api.get<Blob>(`/documents/${itemId(doc)}/download`, { responseType: 'blob' })
  const url = URL.createObjectURL(data)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = doc.file?.originalName ?? doc.title
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function foldersFor(items: FolderItem[], ownerId: string, moving?: FolderItem) {
  const excluded = new Set(moving ? [itemId(moving)] : [])
  const children = new Map<string, string[]>()
  for (const folder of items) {
    if (folder.parentId) {
      const ids = children.get(folder.parentId) ?? []
      ids.push(itemId(folder))
      children.set(folder.parentId, ids)
    }
  }
  for (const id of excluded) {
    for (const child of children.get(id) ?? []) excluded.add(child)
  }
  return items.filter((folder) => folder.ownerId === ownerId && !excluded.has(itemId(folder)))
}
