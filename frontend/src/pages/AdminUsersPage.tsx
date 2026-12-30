import { useResource } from '../lib/useResource'
import type { DepartmentItem } from '../types'
import { Pencil, Plus, Search, UserX } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../auth/auth-context'
import { api, getApiError } from '../lib/api'
import type { DirectoryUser, Paginated } from '../types'
import { itemId } from '../types'
import { Badge, EmptyState, ErrorState, LoadingState, Modal, Notice, PageHeader, Pagination } from '../components/Ui'
import { displayLabel } from '../lib/labels'
import { UserForm } from '../components/UserForm'

type Dialog = { kind: 'create' } | { kind: 'edit' | 'disable'; target: DirectoryUser }

export function AdminUsersPage() {
  const departments = useResource<DepartmentItem[]>('/departments', 'Không thể tải danh sách phòng ban.')
  const byId = new Map(departments.data?.map(d => [itemId(d), d]))
  const { user, updateProfile } = useAuth()
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [data, setData] = useState<Paginated<DirectoryUser> | null>(null)
  const [version, setVersion] = useState(0)
  const [finished, setFinished] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)

  const retry = () => setVersion(v => v + 1)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1)
      setSearch(query.trim())
    }, 350)
    return () => window.clearTimeout(timer)
  }, [query])

  const requestKey = JSON.stringify([page, search, version])
  const loading = finished !== requestKey
  useEffect(() => {
    const controller = new AbortController()
    api.get<Paginated<DirectoryUser>>('/admin/users', {
      params: { page, limit: 20, search: search || undefined },
      signal: controller.signal,
    }).then(({ data }) => {
      if (controller.signal.aborted) return
      setData(data)
      setError('')
      if (page > 1 && !data.items.length) setPage(1)
    }).catch(reason => {
      if (!controller.signal.aborted) setError(getApiError(reason, 'Không thể tải danh sách người dùng.'))
    }).finally(() => {
      if (!controller.signal.aborted) setFinished(requestKey)
    })
    return () => controller.abort()
  }, [page, search, version, requestKey])

  function open(next: Dialog) {
    setNotice('')
    setActionError('')
    setDialog(next)
  }
  function close() {
    if (!busy) setDialog(null)
  }
  async function save(event: FormEvent<HTMLFormElement>, original?: DirectoryUser) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name')).trim()
    if (name.length < 2) return setActionError('Họ và tên phải có ít nhất 2 ký tự.')
    const departmentId = String(form.get('departmentId') ?? '').trim().toLowerCase() || null
    setActionError('')
    setBusy(true)
    try {
      if (original) {
        const id = itemId(original)
        const changes: Record<string, FormDataEntryValue | null> = {}
        if (name !== original.name) changes.name = name
        if (departmentId !== original.departmentId) changes.departmentId = departmentId
        if (id !== user?.id) {
          for (const field of ['role', 'status'] as const) {
            if (form.get(field) !== original[field]) changes[field] = form.get(field)
          }
        }
        if (!Object.keys(changes).length) return setDialog(null)
        const { data } = await api.patch<DirectoryUser>('/admin/users/' + id, changes)
        if (id === user?.id) updateProfile({ name: data.name, departmentId: data.departmentId })
        setNotice('Đã cập nhật người dùng.')
      } else {
        await api.post('/admin/users', {
          name, email: String(form.get('email')).trim(), role: form.get('role'),
          password: form.get('password'), departmentId,
        })
        setNotice('Đã tạo người dùng.')
        setQuery('')
        setSearch('')
        setPage(1)
      }
      setDialog(null)
      retry()
    } catch (reason) {
      setActionError(getApiError(reason, 'Không thể lưu thông tin người dùng.'))
    } finally {
      setBusy(false)
    }
  }

  async function disableUser(target: DirectoryUser) {
    if (busy || itemId(target) === user?.id) return
    setActionError('')
    setBusy(true)
    try {
      await api.delete('/admin/users/' + itemId(target))
      setNotice('Đã vô hiệu hóa người dùng.')
      setDialog(null)
      retry()
    } catch (reason) {
      setActionError(getApiError(reason, 'Không thể vô hiệu hóa người dùng.'))
    } finally {
      setBusy(false)
    }
  }

  return <>
    <PageHeader title="Người dùng" description="Quản lý tài khoản, vai trò và quyền truy cập của từng thành viên."
      action={<button className="primary-button" onClick={() => open({ kind: 'create' })}>
        <Plus size={18} />Thêm người dùng
      </button>} />
    <Notice message={notice} />
    <div className="toolbar">
      <label><Search size={17} />
        <input type="search" value={query} onChange={e => setQuery(e.target.value)}
          maxLength={100} aria-label="Tìm kiếm người dùng" placeholder="Tìm theo họ tên hoặc email" />
      </label>
    </div>
    {loading ? <LoadingState /> : error ? <ErrorState message={error} retry={retry} /> :
      !data?.items.length ? <EmptyState title={search ? 'Không tìm thấy người dùng' : 'Chưa có người dùng'}
        text={search ? 'Thử một họ tên hoặc địa chỉ email khác.' : 'Tạo tài khoản để bắt đầu.'} /> :
      <div className="table-wrap">
        <table className="users-table">
          <thead><tr>
            <th>Người dùng</th><th>Vai trò</th><th>Trạng thái</th><th>Phòng ban</th><th>Thao tác</th>
          </tr></thead>
          <tbody>{data.items.map(u => <tr key={itemId(u)}>
            <td><strong>{u.name}</strong><small>{u.email}</small></td>
            <td><Badge>{displayLabel(u.role)}</Badge></td>
            <td><Badge tone={u.status === 'ACTIVE' ? 'good' : 'danger'}>{displayLabel(u.status)}</Badge></td>
            <td className="department-id">{u.departmentId ? (byId.get(u.departmentId)?.name ?? u.departmentId) : 'Chưa gán'}</td>
            <td><div className="user-actions">
              <button className="text-button" onClick={() => open({ kind: 'edit', target: u })}>
                <Pencil size={15} />Xem và sửa
              </button>
              {u.status === 'ACTIVE' && itemId(u) !== user?.id &&
                <button className="text-button danger-text" onClick={() => open({ kind: 'disable', target: u })}>
                  <UserX size={16} />Vô hiệu hóa
                </button>}
            </div></td>
          </tr>)}</tbody>
        </table>
        <Pagination page={data.page} pages={data.pages} setPage={setPage} />
      </div>}
    {dialog && dialog.kind !== 'disable' &&
      <Modal title={dialog.kind === 'create' ? 'Tạo người dùng' : 'Chi tiết người dùng'} close={close} error={actionError}>
        <UserForm id={dialog.kind === 'edit' ? itemId(dialog.target) : undefined} busy={busy} save={save} />
      </Modal>}
    {dialog?.kind === 'disable' &&
      <Modal title="Vô hiệu hóa người dùng" close={close} error={actionError}>
        <div className="confirm-copy">
          <p>Vô hiệu hóa đăng nhập của <strong>{dialog.target.name}</strong>? Dữ liệu và lịch sử kiểm toán của tài khoản vẫn được giữ lại.</p>
          <div>
            <button className="secondary-button" disabled={busy} onClick={close}>Hủy</button>
            <button className="danger-button" disabled={busy} onClick={() => void disableUser(dialog.target)}>Vô hiệu hóa truy cập</button>
          </div>
        </div>
      </Modal>}
  </>
}
