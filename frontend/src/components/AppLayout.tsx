import { useFolderStore } from './useFolders'
import { useState } from 'react'
import { getApiError } from '../lib/api'
import { Notice } from './Ui'
import { LogOut, ShieldCheck, LayoutDashboard, FolderClosed, Files, Share2, Building2, History, UserRound, Users, Shield, ScrollText, Settings2 } from 'lucide-react'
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
  const folders = useFolderStore()
  if (!user) return null
  const items = [
    ['Tổng quan', '/app', LayoutDashboard],
    ['Thư mục', '/app/folders', FolderClosed],
    ['Tài liệu', '/app/documents', Files],
    ['Được chia sẻ', '/app/shared', Share2],
    ['Phòng ban', '/app/department', Building2],
    ['Hoạt động', '/app/activity', History],
    ['Hồ sơ', '/app/profile', UserRound],
    ...(user.role === 'ADMIN' ? [
      ['Người dùng', '/app/admin/users', Users] as const,
      ['Quản lý phòng ban', '/app/admin/departments', Settings2] as const,
      ['Nhật ký kiểm toán', '/app/admin/audit', ScrollText] as const,
      ['Trung tâm bảo mật', '/app/admin/security', Shield] as const,
    ] : []),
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
          {items.map(([label, to, Icon]) => (
            <NavLink key={to} to={to} end={to === '/app'} aria-label={label} title={label}>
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
            <span>Không gian tài liệu</span>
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
          <Outlet context={folders} />
        </main>
      </div>
    </div>
  )
}
