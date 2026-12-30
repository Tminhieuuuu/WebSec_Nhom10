import { Edit3, FolderClosed, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { api, getApiError } from '../lib/api'
import type { FolderItem } from '../types'
import { itemId } from '../types'
import { EmptyState, ErrorState, LoadingState, Modal, Notice, PageHeader } from '../components/Ui'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/auth-context'
import { foldersFor } from '../lib/documents'
import { useFolders } from '../components/useFolders'
import { formatDate } from '../lib/format'

export function FoldersPage() {
  const { user } = useAuth()
  const { items, pending: loading, error, retry, saveFolder, removeFolder } = useFolders()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const [dialog, setDialog] = useState<'create' | FolderItem | null>(null)
  const [deleting, setDeleting] = useState<FolderItem | null>(null)
  if (!user) return null
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setActionError('')
    if (busy || !dialog) return
    const form = new FormData(e.currentTarget)
    setBusy(true)
    try {
      const payload = {
        name: String(form.get('name')).trim(),
        parentId: form.get('parentId') || null,
      }
      if (!payload.name) return setActionError('Vui lòng nhập tên thư mục.')
      const result =
        dialog === 'create'
          ? await api.post<FolderItem>('/folders', payload)
          : await api.patch<FolderItem>(`/folders/${itemId(dialog)}`, payload)
      saveFolder(result.data)
      setNotice(dialog === 'create' ? 'Đã tạo thư mục.' : 'Đã cập nhật thư mục.')
      setDialog(null)
    } catch (reason) {
      setActionError(getApiError(reason, 'Không thể lưu thư mục.'))
    } finally {
      setBusy(false)
    }
  }
  async function remove() {
    if (!deleting || busy) return
    setBusy(true)
    setActionError('')
    try {
      await api.delete(`/folders/${itemId(deleting)}`)
      setNotice('Đã xóa thư mục.')
      setDeleting(null)
      removeFolder(itemId(deleting))
    } catch (reason) {
      setActionError(getApiError(reason, 'Thư mục phải trống trước khi xóa.'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <PageHeader
        title="Thư mục"
        description="Sắp xếp tài liệu mà không thay đổi quyền sở hữu."
        action={
          <button
            className="primary-button"
            disabled={loading || !!error}
            onClick={() => {
              setActionError('')
              setDialog('create')
            }}
          >
            <Plus size={18} />
            Tạo thư mục
          </button>
        }
      />
      <Notice message={notice} />
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} retry={retry} />
      ) : !items.length ? (
        <EmptyState title="Chưa có thư mục" text="Tạo thư mục để sắp xếp tài liệu của bạn." />
      ) : (
        <div className="folder-grid">
          {items.map((folder) => (
            <article key={itemId(folder)} className="folder-row">
              <span>
                <FolderClosed size={22} />
              </span>
              <div>
                <Link className="document-link" to={`/app/documents?folderId=${itemId(folder)}`}>
                  {folder.name}
                </Link>
                <small>
                  {items.find((f) => itemId(f) === folder.parentId)?.name ?? 'Cấp cao nhất'} · Đã tạo{' '}
                  {formatDate(folder.createdAt)}
                </small>
              </div>
              <button onClick={() => setDialog(folder)} aria-label={`Chỉnh sửa thư mục ${folder.name}`}>
                <Edit3 size={17} />
              </button>
              <button onClick={() => setDeleting(folder)} aria-label={`Xóa thư mục ${folder.name}`}>
                <Trash2 size={17} />
              </button>
            </article>
          ))}
        </div>
      )}
      {dialog && (
        <Modal
          title={dialog === 'create' ? 'Tạo thư mục' : 'Chỉnh sửa thư mục'}
          close={() => {
            if (busy) return
            setActionError('')
            setDialog(null)
          }}
          error={actionError}
        >
          <form className="modal-form" onSubmit={(e) => void save(e)}>
            <label>
              Tên thư mục
              <input
                name="name"
                required
                maxLength={120}
                defaultValue={dialog === 'create' ? '' : dialog.name}
              />
            </label>
            <label>
              Thư mục cha
              <select name="parentId" defaultValue={dialog === 'create' ? '' : (dialog.parentId ?? '')}>
                <option value="">Cấp cao nhất</option>
                {foldersFor(
                  items,
                  dialog === 'create' ? user.id : dialog.ownerId,
                  dialog === 'create' ? undefined : dialog,
                ).map((f) => (
                  <option key={itemId(f)} value={itemId(f)}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="primary-button" disabled={busy}>
              Lưu thư mục
            </button>
          </form>
        </Modal>
      )}
      {deleting && (
        <Modal
          title="Xóa thư mục"
          close={() => {
            if (busy) return
            setActionError('')
            setDeleting(null)
          }}
          error={actionError}
        >
          <div className="confirm-copy">
            <p>
              Chỉ có thể xóa <strong>{deleting.name}</strong> khi thư mục không chứa tài liệu hoặc thư
              mục con.
            </p>
            <div>
              <button
                className="secondary-button"
                disabled={busy}
                onClick={() => {
                  setActionError('')
                  setDeleting(null)
                }}
              >
                Hủy
              </button>
              <button className="danger-button" disabled={busy} onClick={() => void remove()}>
                Xóa thư mục
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
