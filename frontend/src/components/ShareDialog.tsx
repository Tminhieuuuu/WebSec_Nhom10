import { useState, type FormEvent } from 'react'
import { Pencil, UserPlus, Trash2 } from 'lucide-react'
import { api, getApiError } from '../lib/api'
import { useResource } from '../lib/useResource'
import { formatDate } from '../lib/format'
import { displayLabel } from '../lib/labels'
import { active, person, useExpiryClock, type Outgoing } from '../lib/shares'
import { itemId, type DirectoryUser } from '../types'
import { Badge, ErrorState, LoadingState, Modal, Notice } from './Ui'

type Props = { documentId: string; close: () => void; title?: string; ownerId?: string }
type Action = { kind: 'create' } | { kind: 'edit' | 'revoke'; share: Outgoing }

function localDate(iso?: string | null) {
  if (!iso) return ''
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export function ShareDialog(props: Props) {
  return <Manage key={props.documentId} {...props} />
}

function Manage({ documentId, title, ownerId, close }: Props) {
  const path = '/shares/document/' + documentId
  const list = useResource<Outgoing[]>(path, 'Không thể tải các quyền đã cấp.')
  const [action, choose] = useState<Action | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const now = useExpiryClock(list.data)
  const current = action && 'share' in action ? action.share : undefined
  const recipients = useResource<DirectoryUser[]>(
    action?.kind === 'create' ? '/shares/recipients' : null,
    'Không thể tải người nhận.',
  )
  const assigned = new Set(list.data?.map((s) => person(s).id))
  const available =
    recipients.data?.filter((u) => itemId(u) !== ownerId && !assigned.has(itemId(u))) ?? []
  function select(next: Action | null) {
    if (busy) return
    setError('')
    setNotice('')
    choose(next)
  }
  function dismiss() {
    if (!busy) {
      if (action) select(null)
      else close()
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!action || busy) return
    const f = new FormData(e.currentTarget)
    const until = String(f.get('expiresAt') ?? '')
    const same = !!current && until === localDate(current.expiresAt)
    const expiresAt = same ? current?.expiresAt : until ? new Date(until).toISOString() : null
    if (action.kind !== 'revoke' && expiresAt && Date.parse(expiresAt) <= Date.now())
      return setError('Thời gian hết hạn phải ở tương lai.')
    setError('')
    setBusy(true)
    try {
      const permission = f.get('permission')
      if (action.kind === 'create') {
        await api.post(path, { permission, expiresAt, sharedWithUserId: f.get('sharedWithUserId') })
        setNotice('Đã cấp quyền truy cập.')
      } else {
        const endpoint = '/shares/' + itemId(action.share)
        if (action.kind === 'revoke') {
          await api.delete(endpoint)
          setNotice('Đã thu hồi quyền chia sẻ trực tiếp.')
        } else {
          await api.patch(endpoint, { permission, ...(!same ? { expiresAt } : {}) })
          setNotice('Đã cập nhật quyền truy cập.')
        }
      }
      choose(null)
      list.retry()
    } catch (reason) {
      setError(getApiError(reason, 'Không thể thay đổi quyền. Hãy kiểm tra và thử lại.'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      title={
        action?.kind === 'create'
          ? 'Cấp quyền truy cập'
          : action?.kind === 'revoke'
            ? 'Thu hồi quyền'
            : action
              ? 'Cập nhật quyền'
              : 'Quyền đã cấp'
      }
      close={dismiss}
      error={error}
    >
      {!action ? (
        <section className="grants">
          <p className="resource-name">
            {title || 'Mã tài liệu'}
            <small>{documentId}</small>
          </p>
          <Notice message={notice} />
          {list.loading ? (
            <LoadingState />
          ) : list.error ? (
            <ErrorState message={list.error} retry={list.retry} />
          ) : (
            <>
              {!list.data?.length ? (
                <p className="muted">Chưa cấp quyền cho ai.</p>
              ) : (
                list.data.map((share) => {
                  const recipient = person(share)
                  return (
                    <article key={itemId(share)}>
                      <div>
                        <strong>{recipient.name}</strong>
                        <small>{recipient.email}</small>
                        <Badge tone={active(share, now) ? 'neutral' : 'danger'}>
                          {displayLabel(share.permission)}
                        </Badge>
                        <small>
                          {!active(share, now)
                            ? 'Đã hết hạn'
                            : share.expiresAt
                              ? 'Hết hạn ' + formatDate(share.expiresAt)
                              : 'Không hết hạn'}
                        </small>
                      </div>
                      <div className="row-actions">
                        <button
                          title="Sửa quyền"
                          aria-label={'Sửa quyền của ' + recipient.name}
                          onClick={() => select({ kind: 'edit', share })}
                        >
                          <Pencil size={17} />
                        </button>
                        <button
                          title="Thu hồi quyền"
                          aria-label={'Thu hồi quyền của ' + recipient.name}
                          onClick={() => select({ kind: 'revoke', share })}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </article>
                  )
                })
              )}
              <button className="primary-button" onClick={() => select({ kind: 'create' })}>
                <UserPlus size={17} />
                Thêm người nhận
              </button>
            </>
          )}
        </section>
      ) : (
        <form className="modal-form" onSubmit={submit}>
          {action.kind === 'revoke' ? (
            <>
              <p>
                Thu hồi quyền trực tiếp của <strong>{person(action.share).name}</strong> đối với tài liệu
                này? Người nhận vẫn có thể truy cập nếu có quyền từ nguồn khác.
              </p>
              <button className="danger-button" disabled={busy}>
                Xác nhận thu hồi
              </button>
            </>
          ) : (
            <>
              {current ? (
                <p className="resource-name">
                  {person(current).name}
                  <small>{person(current).email}</small>
                </p>
              ) : recipients.loading ? (
                <LoadingState />
              ) : recipients.error ? (
                <ErrorState message={recipients.error} retry={recipients.retry} />
              ) : !available.length ? (
                <p>Không còn người nhận phù hợp.</p>
              ) : (
                <label>
                  Người nhận
                  <select name="sharedWithUserId" required>
                    <option value="">Chọn người dùng</option>
                    {available.map((u) => (
                      <option key={itemId(u)} value={itemId(u)}>
                        {u.name} — {u.email}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Quyền truy cập
                <select name="permission" defaultValue={current?.permission ?? 'VIEW'}>
                  <option value="VIEW">Chỉ xem</option>
                  <option value="DOWNLOAD">Xem và tải xuống</option>
                  <option value="EDIT">Chỉnh sửa</option>
                </select>
              </label>
              <label>
                Hết hạn vào
                <input
                  name="expiresAt"
                  type="datetime-local"
                  defaultValue={localDate(current?.expiresAt)}
                />
                <small>Để trống nếu không giới hạn thời gian.</small>
              </label>
              <button className="primary-button" disabled={busy || (!current && !available.length)}>
                Lưu quyền chia sẻ
              </button>
            </>
          )}
          <button
            type="button"
            className="secondary-button"
            disabled={busy}
            onClick={() => select(null)}
          >
            Hủy
          </button>
        </form>
      )}
    </Modal>
  )
}
