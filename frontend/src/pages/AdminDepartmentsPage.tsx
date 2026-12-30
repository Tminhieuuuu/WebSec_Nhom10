import { Archive, Pencil, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { api, getApiError } from '../lib/api'
import { useResource } from '../lib/useResource'
import { displayLabel } from '../lib/labels'
import { itemId, type DepartmentItem, type DirectoryUser, type Paginated } from '../types'
import {
  Badge,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  Notice,
  PageHeader,
  Pagination,
} from '../components/Ui'

type Action = { kind: 'create' } | { kind: 'edit' | 'archive'; item: DepartmentItem }

export function AdminDepartmentsPage() {
  const list = useResource<DepartmentItem[]>('/departments', 'Không thể tải danh sách phòng ban.')
  const [action, setAction] = useState<Action | null>(null)
  const [notice, setNotice] = useState('')
  const [page, setPage] = useState(1)
  const managers = useResource<Paginated<DirectoryUser>>(
    '/admin/users?role=MANAGER&status=ACTIVE&limit=100&page=' + page,
    'Không thể tải danh sách quản lý.',
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const target = action && 'item' in action ? action.item : null
  const detail = useResource<DepartmentItem>(
    action?.kind === 'edit' ? '/departments/' + itemId(action.item) : null,
    'Không thể tải chi tiết phòng ban.',
  )
  const current = detail.data
  function choose(next: Action | null) {
    if (busy) return
    setAction(next)
    setError('')
    setNotice('')
    setPage(1)
    if (next?.kind === 'edit') detail.retry()
  }
  function managerName(id: string | null) {
    if (!id) return 'Chưa phân công'
    return managers.data?.items.find((u) => itemId(u) === id)?.name ?? id
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy || !action) return
    const form = new FormData(e.currentTarget)
    const name = String(form.get('name') ?? '').trim()
    const code = String(form.get('code') ?? '')
      .trim()
      .toUpperCase()
    const managerId = String(form.get('managerId') ?? '') || null
    const endpoint = '/departments'
    if (action.kind !== 'archive' && name.length < 2)
      return setError('Tên phòng ban phải có ít nhất 2 ký tự.')
    setBusy(true)
    setError('')
    try {
      if (action.kind === 'archive') {
        await api.delete(endpoint + '/' + itemId(action.item))
        setNotice('Đã lưu trữ phòng ban.')
      } else if (action.kind === 'create') {
        await api.post(endpoint, { name, code, managerId })
        setNotice('Đã tạo phòng ban.')
      } else if (current && current.status === 'ACTIVE') {
        await api.patch(endpoint + '/' + itemId(current), {
          name,
          code,
          ...(managerId !== current.managerId ? { managerId } : {}),
        })
        setNotice('Đã cập nhật phòng ban.')
      } else return
      setAction(null)
      list.retry()
      setPage(1)
    } catch (reason) {
      setError(getApiError(reason, 'Không thể lưu thay đổi. Hãy kiểm tra lại dữ liệu.'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <PageHeader
        title="Quản lý phòng ban"
        description="Tạo phòng ban, chọn người phụ trách và lưu trữ phòng ngừng hoạt động."
        action={
          <button className="primary-button" onClick={() => choose({ kind: 'create' })}>
            <Plus size={18} />
            Tạo phòng ban
          </button>
        }
      />
      <Notice message={notice} />
      {list.loading ? (
        <LoadingState />
      ) : list.error ? (
        <ErrorState message={list.error} retry={list.retry} />
      ) : !list.data?.length ? (
        <EmptyState title="Chưa có phòng ban" text="Tạo phòng ban đầu tiên để phân công quản lý." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Phòng ban</th>
                <th>Mã</th>
                <th>Người phụ trách</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((d) => (
                <tr key={itemId(d)}>
                  <td>
                    <strong>{d.name}</strong>
                  </td>
                  <td>{d.code}</td>
                  <td>{managerName(d.managerId)}</td>
                  <td>
                    <Badge tone={d.status === 'ACTIVE' ? 'good' : 'neutral'}>
                      {displayLabel(d.status)}
                    </Badge>
                  </td>
                  <td>
                    {d.status === 'ACTIVE' && (
                      <div className="row-actions">
                        <button
                          title="Sửa phòng ban"
                          aria-label={'Sửa phòng ban ' + d.name}
                          onClick={() => choose({ kind: 'edit', item: d })}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          title="Lưu trữ"
                          aria-label={'Lưu trữ ' + d.name}
                          onClick={() => choose({ kind: 'archive', item: d })}
                        >
                          <Archive size={16} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {action && (
        <Modal
          title={
            action.kind === 'archive'
              ? 'Lưu trữ phòng ban'
              : action.kind === 'edit'
                ? 'Sửa phòng ban'
                : 'Tạo phòng ban'
          }
          close={() => choose(null)}
          error={error}
        >
          {action.kind === 'archive' ? (
            <form className="modal-form" onSubmit={submit}>
              <p>
                Lưu trữ phòng <strong>{target?.name}</strong>? Các tài liệu liên quan vẫn được giữ lại.
              </p>
              <button className="danger-button" disabled={busy}>
                Xác nhận lưu trữ
              </button>
              <button
                type="button"
                className="secondary-button"
                disabled={busy}
                onClick={() => choose(null)}
              >
                Hủy
              </button>
            </form>
          ) : detail.loading ? (
            <LoadingState />
          ) : detail.error ? (
            <ErrorState message={detail.error} retry={detail.retry} />
          ) : current?.status === 'ARCHIVED' ? (
            <p className="confirm-copy">Phòng ban đã lưu trữ.</p>
          ) : (
            <form className="modal-form" onSubmit={submit}>
              <label>
                Tên phòng ban
                <input name="name" minLength={2} maxLength={100} required defaultValue={current?.name} />
              </label>
              <label>
                Mã phòng ban
                <input
                  name="code"
                  pattern="[A-Za-z0-9_\-]+"
                  maxLength={20}
                  title="Chữ cái không dấu, chữ số, gạch ngang hoặc gạch dưới"
                  required
                  defaultValue={current?.code}
                />
              </label>
              {managers.loading ? (
                <LoadingState />
              ) : managers.error ? (
                <ErrorState message={managers.error} retry={managers.retry} />
              ) : (
                <>
                  <label>
                    Người phụ trách
                    <select name="managerId" defaultValue={current?.managerId ?? ''}>
                      <option value="">Chưa phân công</option>
                      {current?.managerId &&
                        !managers.data?.items.some((m) => itemId(m) === current.managerId) && (
                          <option value={current.managerId}>{current.managerId}</option>
                        )}
                      {managers.data?.items.map((m) => (
                        <option
                          value={itemId(m)}
                          key={itemId(m)}
                          disabled={list.data?.some(
                            (d) =>
                              d.managerId === itemId(m) &&
                              d.status === 'ACTIVE' &&
                              itemId(d) !== itemId(current ?? {}),
                          )}
                        >
                          {m.name} — {m.email}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Pagination page={page} pages={managers.data?.pages ?? 0} setPage={setPage} />
                  <button className="primary-button" disabled={busy}>
                    {current ? 'Lưu thay đổi' : 'Tạo phòng ban'}
                  </button>
                </>
              )}
            </form>
          )}
        </Modal>
      )}
    </>
  )
}
