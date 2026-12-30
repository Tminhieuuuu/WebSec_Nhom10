import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, setAccessToken, setUnauthorizedHandler } from '../lib/api'
import { AuthContext, type User } from './auth-context'

// The standalone documents API supports login and logout, but has no refresh endpoint.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const navigate = useNavigate()
  function clear() {
    setAccessToken(null)
    setUser(null)
  }
  useEffect(() => {
    setUnauthorizedHandler(clear)
    return () => setUnauthorizedHandler(null)
  }, [])
  async function login(email: string, password: string) {
    const { data } = await api.post<{ accessToken: string; user: User }>('/auth/login', {
      email,
      password,
    })
    setAccessToken(data.accessToken)
    setUser(data.user)
  }
  async function logout() {
    await api.post('/auth/logout')
    clear()
    navigate('/app', { replace: true })
  }
  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>
}
