import axios from 'axios'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, getApiError, refreshSession, setSession, setSessionHandler } from '../lib/api'
import type { AuthResult } from '../lib/api'
import { AuthContext } from './auth-context'
import type { User } from './auth-context'
import { ErrorState } from '../components/Ui'

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setSessionHandler(setUser)
    refreshSession().catch(reason => {
      if (!active || (axios.isAxiosError(reason) && reason.response?.status === 401)) return
      setError(getApiError(reason, 'Không thể kết nối để khôi phục phiên đăng nhập.'))
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => {
      active = false
      setSessionHandler(null)
    }
  }, [attempt])

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await api.post<AuthResult>('/auth/login', { email: email.trim(), password })
    setSession(data)
  }, [])
  const register = useCallback(async (name: string, email: string, password: string) => {
    const { data } = await api.post<AuthResult>('/auth/register', { name, email, password })
    setSession(data)
  }, [])
  const logout = useCallback(async () => {
    await api.post('/auth/logout')
    setSession(null)
  }, [])
  const updateProfile = useCallback((profile: Pick<User, 'name' | 'departmentId'>) => {
    setUser(current => current && { ...current, ...profile })
  }, [])
  const value = useMemo(() => ({ user, loading, login, register, logout, updateProfile }),
    [user, loading, login, register, logout, updateProfile])

  if (error) return <ErrorState message={error} retry={() => {
    setError('')
    setLoading(true)
    setAttempt(n => n + 1)
  }} />
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
