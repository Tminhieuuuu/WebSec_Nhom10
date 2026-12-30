import { createContext, useContext } from 'react'

export type Role = 'ADMIN' | 'MANAGER' | 'EMPLOYEE'
export interface User { id: string; name: string; email: string; role: Role; departmentId: string | null }
export interface AuthContextValue {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  updateProfile: (profile: Pick<User, 'name' | 'departmentId'>) => void
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
