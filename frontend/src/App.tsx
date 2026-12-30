import { lazy, Suspense, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ChevronRight, ShieldCheck } from 'lucide-react'
import { Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { useAuth } from './auth/auth-context'
import { AppLayout } from './components/AppLayout'
import { getApiError } from './lib/api'
import { AdminUsersPage } from './pages/AdminUsersPage'
import { ProfilePage } from './pages/ProfilePage'

import { DashboardPage } from './pages/DashboardPage'
import { FoldersPage } from './pages/FoldersPage'
import { DocumentsPage } from './pages/DocumentsPage'
import { DocumentDetailPage } from './pages/DocumentDetailPage'
import { SharedDetail, SharedPage } from './pages/SharedPage'
import { ActivityPage } from './pages/ActivityPage'
import { DepartmentPage } from './pages/DepartmentPage'
import { AdminDepartmentsPage } from './pages/AdminDepartmentsPage'
import { AuditLogsPage } from './pages/AuditLogsPage'

const SecurityCenterPage = lazy(() => import('./pages/SecurityCenterPage').then((module) => ({ default: module.SecurityCenterPage })))

const authSlides = [
  {
    src: '/images/auth-office-collaboration.png',
    alt: 'Hai đồng nghiệp cùng rà soát tài liệu trong phòng họp hiện đại',
    title: 'Tài liệu đúng chỗ, quyền truy cập đúng người.',
    text: 'Cùng làm việc trên một không gian rõ ràng, nơi mỗi thao tác đều được xác minh.',
  },
  {
    src: '/images/auth-office-archive.png',
    alt: 'Nhân viên sắp xếp hồ sơ tại một văn phòng hiện đại',
    title: 'Sắp xếp công việc mà không đánh đổi sự an toàn.',
    text: 'Quản lý hồ sơ, thư mục và phiên bản tài liệu trong một quy trình thống nhất.',
  },
  {
    src: '/images/auth-office-team.png',
    alt: 'Nhóm đồng nghiệp phối hợp xử lý tài liệu trong phòng họp',
    title: 'Chia sẻ để cộng tác, kiểm soát để an tâm.',
    text: 'Quyền xem, tải xuống và chỉnh sửa luôn được thực thi tại máy chủ.',
  },
] as const

function App() {
  const { user, loading } = useAuth()
  if (loading) return <main className="loading-screen"><span className="brand-mark"><ShieldCheck size={22} /></span><p>Đang mở không gian làm việc an toàn...</p></main>
  const admin = user?.role === 'ADMIN'
  return <Routes>
    <Route path="/login" element={user ? <Navigate to="/app" replace /> : <LoginPage />} />
    <Route path="/register" element={user ? <Navigate to="/app" replace /> : <RegisterPage />} />
    <Route path="/app" element={user ? <AppLayout key={user.id} /> : <Navigate to="/login" replace />}>
      <Route index element={<DashboardPage />} />
      <Route path="folders" element={<FoldersPage />} />
      <Route path="documents" element={<DocumentsPage />} />
      <Route path="documents/:id" element={<DocumentDetailPage />} />
      <Route path="shared" element={<SharedPage />} />
      <Route path="shared/:id" element={<SharedDetail />} />
      <Route path="activity" element={<ActivityPage />} />
      <Route path="department" element={<DepartmentPage />} />
      <Route path="admin/departments" element={admin ? <AdminDepartmentsPage /> : <Navigate to="/app" replace />} />
      <Route path="admin/audit" element={admin ? <AuditLogsPage /> : <Navigate to="/app" replace />} />
      <Route path="profile" element={<ProfilePage />} />
      <Route path="admin/users" element={admin ? <AdminUsersPage /> : <Navigate to="/app" replace />} />
      <Route path="admin/security" element={admin ? <Suspense fallback={<main className="loading-screen"><p>Đang tải dữ liệu phân tích bảo mật...</p></main>}><SecurityCenterPage /></Suspense> : <Navigate to="/app" replace />} />
    </Route>
    <Route path="*" element={<Navigate to={user ? '/app' : '/login'} replace />} />
  </Routes>
}

function AuthVisual() {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setTimeout(() => {
      if (!document.hidden) setActive((current) => (current + 1) % authSlides.length)
    }, 2_000)
    return () => window.clearTimeout(timer)
  }, [active, paused])

  const slide = authSlides[active]
  return <section
    className="auth-story"
    aria-label="Không gian làm việc SecureDocs"
    onMouseEnter={() => setPaused(true)}
    onMouseLeave={() => setPaused(false)}
    onFocus={() => setPaused(true)}
    onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false)
    }}
  >
    <div className="auth-slides" aria-live="off">
      {authSlides.map((item, index) => <img
        key={item.src}
        className={index === active ? 'auth-slide active' : 'auth-slide'}
        src={item.src}
        alt={item.alt}
        aria-hidden={index !== active}
        loading={index === 0 ? 'eager' : 'lazy'}
        decoding="async"
      />)}
    </div>
    <div className="auth-shade" />
    <div className="brand-lockup"><span className="brand-mark"><ShieldCheck size={22} /></span><strong>SecureDocs</strong></div>
    <div className="auth-message" key={slide.src}><h1>{slide.title}</h1><p>{slide.text}</p></div>
    <div className="auth-slide-controls" aria-label="Chọn ảnh giới thiệu">
      <div>{authSlides.map((item, index) => <button
        type="button"
        key={item.src}
        className={index === active ? 'active' : ''}
        aria-label={`Hiển thị ảnh ${index + 1}: ${item.title}`}
        aria-current={index === active ? 'true' : undefined}
        onClick={() => setActive(index)}
      />)}</div>
    </div>
  </section>
}

function AuthFrame({ children, title, lead }: { children: React.ReactNode; title: string; lead: string }) {
  return <main className="auth-page"><AuthVisual /><section className="auth-panel"><div className="auth-form-wrap"><div className="mobile-brand"><span className="brand-mark"><ShieldCheck size={20} /></span><strong>SecureDocs</strong></div><h2>{title}</h2><p className="form-lead">{lead}</p>{children}</div></section></main>
}

function LoginPage() {
  const { login } = useAuth(); const navigate = useNavigate(); const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const data = new FormData(e.currentTarget); setBusy(true); setError(''); try { await login(String(data.get('email')), String(data.get('password'))); navigate('/app') } catch (reason) { setError(getApiError(reason, 'Đăng nhập thất bại. Hãy kiểm tra thông tin và thử lại.')) } finally { setBusy(false) } }
  return <AuthFrame title="Chào mừng bạn trở lại" lead="Đăng nhập để tiếp tục làm việc với tài liệu."><form className="auth-form" onSubmit={(e) => void submit(e)}>{error && <div className="form-error" role="alert">{error}</div>}<label>Địa chỉ email<input name="email" type="email" autoComplete="email" required placeholder="ban@congty.vn" /></label><label>Mật khẩu<input name="password" type="password" autoComplete="current-password" required /></label><button className="primary-button" disabled={busy}>{busy ? 'Đang đăng nhập...' : 'Đăng nhập'}<ChevronRight size={18} /></button></form><p className="form-switch">Chưa có tài khoản? <NavLink to="/register">Đăng ký</NavLink></p></AuthFrame>
}

function RegisterPage() {
  const { register } = useAuth(); const navigate = useNavigate(); const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const name = String(data.get('name')).trim()
    const email = String(data.get('email')).trim()
    const password = String(data.get('password'))
    if (name.length < 2) return setError('Họ và tên phải có ít nhất 2 ký tự.')
    if (password.length < 12 || password.length > 128) return setError('Mật khẩu phải có từ 12 đến 128 ký tự.')
    if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) return setError('Mật khẩu phải có chữ hoa, chữ thường và chữ số.')
    if (password !== String(data.get('confirmPassword'))) return setError('Mật khẩu xác nhận không khớp.')
    setBusy(true)
    setError('')
    try { await register(name, email, password); navigate('/app') } catch (reason) { setError(getApiError(reason, 'Không thể tạo tài khoản. Hãy kiểm tra thông tin và thử lại.')) } finally { setBusy(false) }
  }
  return <AuthFrame title="Tạo tài khoản SecureDocs" lead="Tài khoản tự đăng ký có vai trò Nhân viên. Quản trị viên sẽ phân quyền khi cần."><form className="auth-form" onSubmit={(e) => void submit(e)}>{error && <div className="form-error" role="alert">{error}</div>}<label>Họ và tên<input name="name" autoComplete="name" required minLength={2} maxLength={100} /></label><label>Email công việc<input name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required maxLength={254} /></label><label>Mật khẩu<input name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} aria-describedby="password-requirements" /><small className="form-hint" id="password-requirements">Từ 12 đến 128 ký tự, gồm chữ hoa, chữ thường và chữ số.</small></label><label>Xác nhận mật khẩu<input name="confirmPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={128} /></label><button className="primary-button" disabled={busy}>{busy ? 'Đang tạo tài khoản...' : 'Tạo tài khoản'}<ChevronRight size={18} /></button></form><p className="form-switch">Đã có tài khoản? <NavLink to="/login">Đăng nhập</NavLink></p></AuthFrame>
}

export default App
