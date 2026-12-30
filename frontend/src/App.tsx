import { useState, type FormEvent } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { useAuth } from './auth/auth-context'
import { AppLayout } from './components/AppLayout'
import { getApiError } from './lib/api'
import { combinedApi } from './lib/api'
import { ActivityPage } from './pages/ActivityPage'
import { AuditLogsPage } from './pages/AuditLogsPage'
import { DepartmentPage } from './pages/DepartmentPage'
import { AdminDepartmentsPage } from './pages/AdminDepartmentsPage'
import { SharedPage, SharedDetail } from './pages/SharedPage'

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
        <h1>Chia sẻ tài liệu</h1>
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
        <Route index element={<Navigate to="shared" replace />} />
        <Route path="shared" element={<SharedPage />} />
        <Route path="documents/:id" element={<SharedDetail />} />
        <Route path="department" element={<DepartmentPage />} />
        {combinedApi && <Route path="activity" element={<ActivityPage />} />}
        {combinedApi && user.role === 'ADMIN' && (
          <>
            <Route path="admin/audit" element={<AuditLogsPage />} />
            <Route path="admin/departments" element={<AdminDepartmentsPage />} />
          </>
        )}
      </Route>
      <Route path="*" element={<Navigate to="/app" replace />} />
    </Routes>
  )
}
