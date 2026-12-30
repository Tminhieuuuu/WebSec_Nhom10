import type { Role } from './auth/auth-context'

export interface DepartmentItem { _id?: string; id?: string; name: string; code: string; status: 'ACTIVE' | 'ARCHIVED' }
export interface DirectoryUser { _id?: string; id?: string; name: string; email: string; role: Role; status: 'ACTIVE' | 'DISABLED'; departmentId: string | null }
export interface Paginated<T> { items: T[]; page: number; limit: number; total: number; pages: number }
export const itemId = (item: { _id?: string; id?: string }) => item.id ?? item._id ?? ''
