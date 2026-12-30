import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useResource } from '../lib/useResource'
import { itemId } from '../types'
import { useAuth } from '../auth/auth-context'
import { api, getApiError } from '../lib/api'
import type { DirectoryUser, DepartmentItem } from '../types'
import { ErrorState, LoadingState } from './Ui'

function DepartmentField({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial)
  const { data } = useResource<DepartmentItem[]>('/departments', 'Không thể tải danh sách phòng ban.')
  const [hint, setHint] = useState('')
  const id = value.trim()
  useEffect(() => {
    if (data || !/^[a-f0-9]{24}$/i.test(id)) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      api.get<DepartmentItem>('/departments/' + id, { signal: controller.signal })
        .then(({ data }) => setHint(data.status === 'ACTIVE' ? data.name : 'Phòng ban đã ngừng hoạt động.'))
        .catch(reason => {
          if (!controller.signal.aborted) setHint(getApiError(reason, 'Không tra được phòng ban.'))
        })
    }, 350)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [id, data])
  return <label>Phòng ban
    {data ? <select name="departmentId" value={value} onChange={event => setValue(event.target.value)}>
      <option value="">Chưa gán</option>
      {initial && !data.some(d => itemId(d) === initial) && <option value={initial}>{initial}</option>}
      {data.filter(d => d.status === 'ACTIVE' || itemId(d) === initial).map(d =>
        <option key={itemId(d)} value={itemId(d)}>
          {d.name} ({d.code}){d.status !== 'ACTIVE' ? ' · Đã lưu trữ' : ''}
        </option>
      )}
    </select> : <input name="departmentId" value={value} onChange={event => { setValue(event.target.value.trim()); setHint('') }}
      pattern="[0-9a-fA-F]{24}" title="Nhập ID phòng ban gồm 24 ký tự hệ thập lục phân."
      autoComplete="off" placeholder="Để trống nếu chưa gán" aria-describedby="department-hint" />}
    {!data && <small className="form-hint" id="department-hint" aria-live="polite">
      {hint || 'Nhập ID phòng ban gồm 24 ký tự để tra tên. Xóa ID để bỏ gán.'}
    </small>}
  </label>
}

interface Props {
  id?: string
  busy: boolean
  save: (event: FormEvent<HTMLFormElement>, original?: DirectoryUser) => Promise<void>
}

export function UserForm({ id, busy, save }: Props) {
  const { user } = useAuth()
  const [original, setOriginal] = useState<DirectoryUser>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const self = Boolean(id && id === user?.id)
  useEffect(() => {
    if (!id) return
    const controller = new AbortController()
    api.get<DirectoryUser>('/admin/users/' + id, { signal: controller.signal })
      .then(({ data }) => setOriginal(data))
      .catch(reason => {
        if (!controller.signal.aborted) setError(getApiError(reason, 'Không thể tải thông tin người dùng.'))
      })
    return () => controller.abort()
  }, [id, attempt])

  if (error) return <ErrorState message={error} retry={() => { setError(''); setAttempt(n => n + 1) }} />
  if (id && !original) return <LoadingState />
  return <form className="modal-form" onSubmit={e => void save(e, original)}>
    <label>Họ và tên<input name="name" required minLength={2} maxLength={100} defaultValue={original?.name} /></label>
    <label>Email<input name="email" type="email" required maxLength={254}
      readOnly={Boolean(id)} autoComplete="off" defaultValue={original?.email} /></label>
    {!id && <label>Mật khẩu tạm thời
      <input name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128}
        pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).*" aria-describedby="password-hint" />
      <small className="form-hint" id="password-hint">Từ 12 đến 128 ký tự, gồm chữ hoa, chữ thường và chữ số.</small>
    </label>}
    <label>Vai trò
      <select name="role" defaultValue={original?.role ?? 'EMPLOYEE'} disabled={self}>
        <option value="EMPLOYEE">Nhân viên</option>
        <option value="MANAGER">Quản lý</option>
        <option value="ADMIN">Quản trị viên</option>
      </select>
    </label>
    <DepartmentField initial={original?.departmentId ?? ''} />
    {original && <label>Trạng thái
      <select name="status" disabled={self} defaultValue={original.status}>
        <option value="ACTIVE">Đang hoạt động</option>
        <option value="DISABLED">Đã vô hiệu hóa</option>
      </select>
    </label>}
    <button className="primary-button" disabled={busy}>{busy ? 'Đang lưu…' : id ? 'Lưu thay đổi' : 'Tạo người dùng'}</button>
  </form>
}
