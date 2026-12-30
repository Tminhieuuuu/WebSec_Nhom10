import { useState, type FormEvent } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { useAuth } from './auth/auth-context'
import { AppLayout } from './components/AppLayout'
import { getApiError } from './lib/api'
import { DashboardPage } from './pages/DashboardPage'
import { FoldersPage } from './pages/FoldersPage'
import { DocumentsPage } from './pages/DocumentsPage'
import { DocumentDetailPage } from './pages/DocumentDetailPage'

function SignIn() {
  const { login } = useAuth()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      await login(String(form.get('email')).trim(), String(form.get('password')))
    } catch (reason) {
      setError(getApiError(reason, 'Không thể đăng nhập. Vui lòng kiểm tra kết nối.'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="auth-panel">
      <section className="auth-form-wrap">
        <div className="brand-lockup">
          <span className="brand-mark">
            <ShieldCheck />
          </span>
          SecureDocs
        </div>
        <h1>Thư viện tài liệu</h1>
        <p className="form-lead">Đăng nhập bằng tài khoản SecureDocs của bạn.</p>
        <form className="auth-form" onSubmit={submit}>
          <label>
            Email
            <input type="email" autoComplete="username" name="email" required />
          </label>
          <label>
            Mật khẩu
            <input type="password" autoComplete="current-password" name="password" required />
          </label>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <button className="primary-button" disabled={busy}>
            {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
          </button>
        </form>
      </section>
    </main>
  )
}

export default function App() {
  const { user } = useAuth()
  if (!user) return <SignIn />
  return (
    <Routes>
      <Route path="/app" element={<AppLayout key={user.id} />}>
        <Route index element={<DashboardPage />} />
        <Route path="folders" element={<FoldersPage />} />
        <Route path="documents" element={<DocumentsPage />} />
        <Route path="documents/:id" element={<DocumentDetailPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/app" replace />} />
    </Routes>
  )
}
