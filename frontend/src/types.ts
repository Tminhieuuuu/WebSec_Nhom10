import type { Role } from './auth/auth-context'

export interface DocumentItem {
  _id?: string
  id?: string
  title: string
  description: string
  ownerId: string
  departmentId: string | null
  folderId: string | null
  classification: 'INTERNAL' | 'CONFIDENTIAL' | 'RESTRICTED'
  status: 'DRAFT' | 'ACTIVE' | 'DELETED'
  file: { originalName: string; mimeType: string; size: number } | null
  createdAt: string
  updatedAt: string
}
export interface FolderItem {
  _id?: string
  id?: string
  name: string
  parentId: string | null
  ownerId: string
  createdAt: string
}
export interface DepartmentItem {
  _id?: string
  id?: string
  name: string
  code: string
  managerId: string | null
  status: 'ACTIVE' | 'ARCHIVED'
}
export interface DirectoryUser { _id?: string; id?: string; name: string; email: string; role: Role; status: 'ACTIVE' | 'DISABLED'; departmentId: string | null }
export interface Paginated<T> { items: T[]; page: number; limit: number; total: number; pages: number }
export const itemId = (item: { _id?: string; id?: string }) => item.id ?? item._id ?? ''
