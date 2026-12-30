import { Download, Edit3, Eye, Search, Share2, Trash2, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/auth-context'
import { useFolders } from '../components/useFolders'
import { downloadDocument, foldersFor, lostAccess, rights, useGrants } from '../lib/documents'
import { api, getApiError } from '../lib/api'
import type { DirectoryUser, DocumentItem, Paginated } from '../types'
import { itemId } from '../types'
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
import { formatDate } from '../lib/format'
import { displayLabel } from '../lib/labels'

type DialogState =
  { kind: 'upload' } | { kind: 'edit' | 'share' | 'delete'; document: DocumentItem } | null

export function DocumentsPage() {
  const [params, setParams] = useSearchParams()
  const { user } = useAuth()
  const folderStore = useFolders()
  const { items: folders } = folderStore
  const folderId = params.get('folderId') ?? ''
  const page = Math.max(1, Number.parseInt(params.get('page') ?? '1', 10) || 1)
  const search = params.get('search') ?? ''
  const [term, setTerm] = useState(search)
  const [revision, reload] = useState(0)
  const requestKey = JSON.stringify([page, search, folderId, revision])
  const [result, setResult] = useState<{ key: string; data?: Paginated<DocumentItem>; error?: string }>()
  const loading = result?.key !== requestKey
  const { data, error } = loading ? {} : result
  const needGrants = !!user && !!data?.items.some((doc) => !rights(doc, user).edit)
  const grants = useGrants(needGrants, revision)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [noticeError, setNoticeError] = useState(false)
  const [actionError, setActionError] = useState('')
  const [dialog, setDialog] = useState<DialogState>(params.get('upload') ? { kind: 'upload' } : null)
  const recipientsFor = dialog?.kind === 'share' ? itemId(dialog.document) : ''
  const [directory, setDirectory] = useState<{
    id: string
    items: DirectoryUser[]
    error?: string
  }>()
  const recipients = directory?.id === recipientsFor ? directory.items : []
  const directoryError = directory?.id === recipientsFor ? directory.error : ''
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    void api
      .get<Paginated<DocumentItem>>('/documents', {
        params: { page, limit: 15, search: search || undefined, folderId: folderId || undefined },
        signal,
      })
      .then(({ data }) => {
        if (signal.aborted) return
        if (!data.items.length && page > 1) {
          setParams(
            (current) => {
              current.set('page', String(Math.max(1, data.pages)))
              return current
            },
            { replace: true },
          )
        } else setResult({ key: requestKey, data })
      })
      .catch((reason) => {
        if (!signal.aborted)
          setResult({ key: requestKey, error: getApiError(reason, 'Không thể tải danh sách tài liệu.') })
      })
    return () => controller.abort()
  }, [requestKey, page, search, folderId, setParams])
  useEffect(() => {
    if (term.trim() === search) return
    const timer = window.setTimeout(() => {
      setParams(
        (current) => {
          if (term.trim()) current.set('search', term.trim())
          else current.delete('search')
          current.delete('page')
          return current
        },
        { replace: true },
      )
    }, 400)
    return () => window.clearTimeout(timer)
  }, [term, search, setParams])
  useEffect(() => {
    if (!recipientsFor) return
    const controller = new AbortController()
    const { signal } = controller
    void api
      .get<DirectoryUser[]>('/shares/recipients', { signal })
      .then(({ data }) => {
        if (!signal.aborted) setDirectory({ id: recipientsFor, items: data })
      })
      .catch((reason) => {
        if (!signal.aborted)
          setDirectory({
            id: recipientsFor,
            items: [],
            error: getApiError(reason, 'Không thể tải danh sách người nhận.'),
          })
      })
    return () => controller.abort()
  }, [recipientsFor])
  if (!user) return null
  const uploadFolders = foldersFor(folders, user.id)
  const editFolders = dialog?.kind === 'edit' ? foldersFor(folders, dialog.document.ownerId) : []
  function setPage(value: number) {
    const next = new URLSearchParams(params)
    next.set('page', String(value))
    setParams(next)
  }
  function selectFolder(value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set('folderId', value)
    else next.delete('folderId')
    next.delete('page')
    setParams(next)
  }
  function close() {
    if (busy) return
    setDialog(null)
    setDirectory(undefined)
    setActionError('')
    if (params.has('upload')) {
      const next = new URLSearchParams(params)
      next.delete('upload')
      setParams(next, { replace: true })
    }
  }
  async function act(message: string, operation: () => Promise<unknown>) {
    if (busy) return
    setBusy(true)
    setActionError('')
    try {
      await operation()
      setNotice(message)
      setNoticeError(false)
      close()
      reload((prev) => prev + 1)
    } catch (reason) {
      const message = getApiError(reason, 'Không thể hoàn tất thao tác.')
      if (lostAccess(reason)) {
        close()
        setNotice(message)
        setNoticeError(true)
        reload((prev) => prev + 1)
      } else setActionError(message)
    } finally {
      setBusy(false)
    }
  }
  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const file = form.get('file')
    if (!String(form.get('title')).trim()) return setActionError('Hãy nhập tiêu đề tài liệu.')
    if (!(file instanceof File) || !file.size || !/\.(pdf|docx|png|jpe?g)$/i.test(file.name))
      return setActionError('Hãy chọn tệp PDF, DOCX, PNG hoặc JPEG có nội dung.')
    if (file.size > 10 * 1024 * 1024) return setActionError('Tệp vượt quá giới hạn 10 MB.')
    if (!form.get('folderId')) form.delete('folderId')
    await act('Đã tải tài liệu lên.', () => api.post('/documents', form))
  }
  async function edit(e: FormEvent<HTMLFormElement>, doc: DocumentItem) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const title = String(form.get('title')).trim()
    if (!title) return setActionError('Hãy nhập tiêu đề tài liệu.')
    const target = form.get('folderId') || null
    const move = user && rights(doc, user).move && form.has('folderId') && target !== doc.folderId
    await act('Đã cập nhật thông tin tài liệu.', () =>
      api.patch(`/documents/${itemId(doc)}`, {
        title,
        description: form.get('description'),
        classification: form.get('classification'),
        ...(move ? { folderId: target } : {}),
      }),
    )
  }
  async function share(e: FormEvent<HTMLFormElement>, doc: DocumentItem) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const until = String(form.get('expiresAt') ?? '')
    if (until && !(Date.parse(until) > Date.now()))
      return setActionError('Thời gian hết hạn phải ở tương lai.')
    await act('Đã lưu quyền chia sẻ.', () =>
      api.post(`/shares/document/${itemId(doc)}`, {
        sharedWithUserId: form.get('sharedWithUserId'),
        permission: form.get('permission'),
        expiresAt: until ? new Date(until).toISOString() : undefined,
      }),
    )
  }
  async function download(doc: DocumentItem) {
    try {
      await downloadDocument(doc)
    } catch (reason) {
      if (lostAccess(reason)) reload((prev) => prev + 1)
      setNotice(getApiError(reason, 'Bạn không có quyền tải xuống hoặc tệp hiện không khả dụng.'))
      setNoticeError(true)
    }
  }
  return (
    <>
      <PageHeader
        title="Tài liệu của tôi"
        description="Tài liệu bạn sở hữu, được phòng ban cho phép hoặc được chia sẻ trực tiếp."
        action={
          <button
            className="primary-button"
            onClick={() => {
              setActionError('')
              setDialog({ kind: 'upload' })
            }}
          >
            <Upload size={18} />
            Tải tài liệu lên
          </button>
        }
      />
      <Notice message={notice} error={noticeError} />
      <div className="toolbar">
        <label>
          <Search size={17} />
          <input
            type="search"
            maxLength={100}
            aria-label="Tìm tài liệu"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Tìm theo tiêu đề hoặc mô tả"
          />
        </label>
        <select
          aria-label="Lọc theo thư mục"
          value={folderId}
          onChange={(event) => selectFolder(event.target.value)}
        >
          <option value="">Tất cả thư mục</option>
          {folderId && !folders.some((f) => itemId(f) === folderId) && (
            <option value={folderId}>Thư mục đã chọn</option>
          )}
          {folders.map((f) => (
            <option key={itemId(f)} value={itemId(f)}>
              {f.name}
            </option>
          ))}
        </select>
      </div>
      {folderStore.error && (
        <div className="folder-warning" role="alert">
          {folderStore.error}
          <button className="text-button" onClick={folderStore.retry}>
            Tải lại thư mục
          </button>
        </div>
      )}
      <Notice message={grants?.error ?? ''} error />
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} retry={() => reload((prev) => prev + 1)} />
      ) : !data?.items.length ? (
        <EmptyState
          title="Không tìm thấy tài liệu"
          text="Hãy tải tệp lên hoặc thay đổi nội dung tìm kiếm."
        />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tài liệu</th>
                <th>Phân loại</th>
                <th>Tệp</th>
                <th>Cập nhật</th>
                <th>
                  <span className="sr-only">Thao tác</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((doc) => {
                const can = rights(doc, user, grants?.grants)
                return (
                  <tr key={itemId(doc)}>
                    <td>
                      <Link
                        className="document-link"
                        state={{ list: params.toString() }}
                        to={`/app/documents/${itemId(doc)}`}
                      >
                        {doc.title}
                      </Link>
                      <small>{doc.description || 'Chưa có mô tả'}</small>
                    </td>
                    <td>
                      <Badge
                        tone={
                          doc.classification === 'RESTRICTED'
                            ? 'danger'
                            : doc.classification === 'CONFIDENTIAL'
                              ? 'warn'
                              : 'neutral'
                        }
                      >
                        {displayLabel(doc.classification)}
                      </Badge>
                    </td>
                    <td>
                      {doc.file ? (
                        `${Math.ceil(doc.file.size / 1024)} KB`
                      ) : (
                        <Badge tone="warn">{displayLabel('DRAFT')}</Badge>
                      )}
                    </td>
                    <td>{formatDate(doc.updatedAt)}</td>
                    <td>
                      <div className="row-actions">
                        {can.download && (
                          <button
                            onClick={() => void download(doc)}
                            title="Tải xuống"
                            aria-label={`Tải xuống ${doc.title}`}
                          >
                            <Download size={17} />
                          </button>
                        )}
                        {can.edit && (
                          <button
                            onClick={() => setDialog({ kind: 'edit', document: doc })}
                            title="Chỉnh sửa"
                            aria-label={`Chỉnh sửa ${doc.title}`}
                          >
                            <Edit3 size={17} />
                          </button>
                        )}
                        {can.share && (
                          <button
                            onClick={() => setDialog({ kind: 'share', document: doc })}
                            title="Chia sẻ"
                            aria-label={`Chia sẻ ${doc.title}`}
                          >
                            <Share2 size={17} />
                          </button>
                        )}
                        {can.remove && (
                          <button
                            onClick={() => setDialog({ kind: 'delete', document: doc })}
                            title="Xóa"
                            aria-label={`Xóa ${doc.title}`}
                          >
                            <Trash2 size={17} />
                          </button>
                        )}
                        <Link
                          state={{ list: params.toString() }}
                          to={`/app/documents/${itemId(doc)}`}
                          title="Xem chi tiết"
                          aria-label={`Xem chi tiết ${doc.title}`}
                        >
                          <Eye size={17} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <Pagination page={data.page} pages={data.pages} setPage={setPage} />
        </div>
      )}
      {dialog?.kind === 'upload' && (
        <Modal title="Tải tài liệu lên" close={close} error={actionError}>
          <form className="modal-form" onSubmit={(e) => void upload(e)}>
            <label>
              Tiêu đề
              <input name="title" required maxLength={180} />
            </label>
            <label>
              Mô tả
              <textarea name="description" maxLength={2000} />
            </label>
            <label>
              Thư mục
              <select
                key={folderStore.pending ? 'pending' : 'folders'}
                name="folderId"
                defaultValue={uploadFolders.some((f) => itemId(f) === folderId) ? folderId : ''}
                disabled={folderStore.pending}
              >
                <option value="">Không chọn thư mục</option>
                {uploadFolders.map((f) => (
                  <option key={itemId(f)} value={itemId(f)}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Phân loại
              <select name="classification">
                <option value="INTERNAL">Nội bộ</option>
                <option value="CONFIDENTIAL">Mật</option>
                <option value="RESTRICTED">Hạn chế</option>
              </select>
            </label>
            <label>
              Tệp đính kèm (PDF, DOCX, PNG, JPEG · tối đa 10 MB)
              <input name="file" type="file" accept=".pdf,.docx,.png,.jpg,.jpeg" required />
            </label>
            <button className="primary-button" disabled={busy || folderStore.pending}>
              Tải lên an toàn
            </button>
          </form>
        </Modal>
      )}
      {dialog?.kind === 'edit' && (
        <Modal title="Chỉnh sửa tài liệu" close={close} error={actionError}>
          <form className="modal-form" onSubmit={(e) => void edit(e, dialog.document)}>
            <label>
              Tiêu đề
              <input name="title" maxLength={180} defaultValue={dialog.document.title} required />
            </label>
            <label>
              Mô tả
              <textarea name="description" maxLength={2000} defaultValue={dialog.document.description} />
            </label>
            {rights(dialog.document, user).move && !folderStore.pending && !folderStore.error && (
              <label>
                Thư mục
                <select name="folderId" defaultValue={dialog.document.folderId ?? ''}>
                  <option value="">Không chọn thư mục</option>
                  {dialog.document.folderId &&
                    !editFolders.some((f) => itemId(f) === dialog.document.folderId) && (
                      <option value={dialog.document.folderId}>Thư mục hiện tại</option>
                    )}
                  {editFolders.map((f) => (
                    <option key={itemId(f)} value={itemId(f)}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Phân loại
              <select name="classification" defaultValue={dialog.document.classification}>
                <option value="INTERNAL">Nội bộ</option>
                <option value="CONFIDENTIAL">Mật</option>
                <option value="RESTRICTED">Hạn chế</option>
              </select>
            </label>
            <button className="primary-button" disabled={busy}>
              Lưu thay đổi
            </button>
          </form>
        </Modal>
      )}
      {dialog?.kind === 'share' && (
        <Modal
          title={`Chia sẻ “${dialog.document.title}”`}
          close={close}
          error={actionError || directoryError}
        >
          <form className="modal-form" onSubmit={(e) => void share(e, dialog.document)}>
            <label>
              Người nhận
              <select name="sharedWithUserId" required>
                <option value="">Chọn người dùng</option>
                {recipients.map((u) => (
                  <option key={itemId(u)} value={itemId(u)}>
                    {u.name} — {u.email}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Quyền truy cập
              <select name="permission">
                <option value="VIEW">Chỉ xem</option>
                <option value="DOWNLOAD">Xem và tải xuống</option>
                <option value="EDIT">Chỉnh sửa</option>
              </select>
            </label>
            <label>
              Hết hạn vào
              <input name="expiresAt" type="datetime-local" />
            </label>
            <button className="primary-button" disabled={busy || !recipients.length}>
              Lưu quyền chia sẻ
            </button>
          </form>
        </Modal>
      )}
      {dialog?.kind === 'delete' && (
        <Modal title="Xóa tài liệu" close={close} error={actionError}>
          <div className="confirm-copy">
            <p>
              Tài liệu <strong>{dialog.document.title}</strong> sẽ bị ẩn khỏi mọi danh sách. Nhật ký kiểm
              toán vẫn được giữ lại.
            </p>
            <div>
              <button className="secondary-button" onClick={close}>
                Hủy
              </button>
              <button
                className="danger-button"
                disabled={busy}
                onClick={() =>
                  void act('Đã xóa tài liệu.', () => api.delete(`/documents/${itemId(dialog.document)}`))
                }
              >
                Xóa tài liệu
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
