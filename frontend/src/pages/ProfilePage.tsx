import { Building2, Mail, ShieldCheck, UserRound } from 'lucide-react'
import { useState, useEffect } from 'react'
import { useAuth } from '../auth/auth-context'
import { PageHeader } from '../components/Ui'
import { api } from '../lib/api'
import { displayLabel } from '../lib/labels'
import type { DepartmentItem } from '../types'

function DepartmentName({ id }: { id: string }) {
  const [name, setName] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    api.get<DepartmentItem>('/departments/' + id, { signal: controller.signal })
      .then(({ data }) => setName(data.name))
      .catch(() => { /* Keep the assigned ID if the department cannot be read. */ })
    return () => controller.abort()
  }, [id])
  return <>{name || id}</>
}

export function ProfilePage() {
  const { user } = useAuth()
  if (!user) return null
  const fields = [
    ['Họ và tên', user.name, UserRound],
    ['Email', user.email, Mail],
    ['Vai trò', displayLabel(user.role), ShieldCheck],
    ['Phòng ban', user.departmentId ? <DepartmentName key={user.departmentId} id={user.departmentId} /> : 'Chưa được gán', Building2],
  ] as const
  return <>
    <PageHeader title="Hồ sơ" description="Thông tin của tài khoản đang đăng nhập." />
    <section className="profile-card">
      <div className="profile-avatar">{user.name[0]?.toUpperCase()}</div>
      <div><h2>{user.name}</h2><p>Thông tin tài khoản do quản trị viên quản lý.</p></div>
    </section>
    <section className="profile-grid">
      {fields.map(([label, value, Icon]) => <article key={label}>
        <Icon size={19} /><div><span>{label}</span><strong>{value}</strong></div>
      </article>)}
    </section>
  </>
}
