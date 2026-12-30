import { useFolderStore } from './useFolders'
import { useState } from 'react'
import { getApiError } from '../lib/api'
import { Notice } from './Ui'
import { LogOut, ShieldCheck, LayoutDashboard, FolderClosed, Files } from 'lucide-react'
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
    ['Tài liệu của tôi', '/app/documents', Files],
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
            <NavLink key={to} to={to} end={to !== '/app/documents'} aria-label={label}>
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
