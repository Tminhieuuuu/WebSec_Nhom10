import { useState } from 'react'
import { getApiError, combinedApi } from '../lib/api'
import { Notice } from './Ui'
import { LogOut, ShieldCheck, UsersRound, Building2, Settings2, History, ScrollText } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/auth-context'
import { displayLabel } from '../lib/labels'

export function AppLayout() {
  const { user, logout } = useAuth()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function signOut() {
    setError('')
    setBusy(true)
    try {
      await logout()
    } catch (reason) {
      setError(getApiError(reason, 'Chưa thể đăng xuất. Hãy kiểm tra kết nối và thử lại.'))
    } finally {
      setBusy(false)
    }
  }

  if (!user) return null
  const items = [
    ['Được chia sẻ với tôi', '/app/shared', UsersRound, true],
    ['Phòng ban', '/app/department', Building2, true],
    ['Hoạt động', '/app/activity', History, combinedApi],
    ['Quản lý phòng ban', '/app/admin/departments', Settings2, combinedApi && user.role === 'ADMIN'],
    ['Nhật ký kiểm toán', '/app/admin/audit', ScrollText, combinedApi && user.role === 'ADMIN'],
  ] as const
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup">
          <span className="brand-mark">
            <ShieldCheck size={20} />
          </span>
          <strong>SecureDocs</strong>
        </div>
        <nav aria-label="Điều hướng chính">
          {items
            .filter((item) => item[3])
            .map(([label, to, Icon]) => (
              <NavLink key={to} to={to} end title={label} aria-label={label}>
                <Icon size={19} />
                <span>{label}</span>
              </NavLink>
            ))}
        </nav>
        <div className="sidebar-user">
          <span>{user.name[0].toUpperCase()}</span>
          <div>
            <strong>{user.name}</strong>
            <small>{displayLabel(user.role)}</small>
          </div>
          <button disabled={busy} onClick={() => void signOut()} aria-label="Đăng xuất">
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="topbar-context">
            <ShieldCheck size={17} />
            <span>Chia sẻ và phòng ban</span>
          </div>
          <div className="top-actions">
            <button
              className="mobile-logout"
              disabled={busy}
              onClick={() => void signOut()}
              aria-label="Đăng xuất"
            >
              <LogOut size={18} />
            </button>
            <span className="role-chip">{displayLabel(user.role)}</span>
          </div>
        </header>
        <main className="dashboard-main">
          <Notice message={error} error />
          <Outlet />
        </main>
      </div>
    </div>
  )
}
