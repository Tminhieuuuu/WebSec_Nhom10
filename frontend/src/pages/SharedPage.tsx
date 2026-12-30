import { useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Download, Share2, RefreshCw, UsersRound } from 'lucide-react'
import { ShareDialog } from '../components/ShareDialog'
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
import { api, combinedApi, getApiError } from '../lib/api'
import { useResource } from '../lib/useResource'
import { active, useDownload, useExpiryClock, type Received } from '../lib/shares'
import { itemId, type DocumentItem, type Paginated } from '../types'

function Grants({ close }: { close: () => void }) {
  const [doc, setDoc] = useState<{ id: string; title?: string; ownerId?: string }>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function open(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const id = String(new FormData(e.currentTarget).get('documentId')).trim().toLowerCase()
    if (!/^[\da-f]{24}$/.test(id))
      return setError('Mã tài liệu phải gồm 24 ký tự từ 0 đến 9 hoặc từ a đến f.')
    if (!combinedApi) {
      setDoc({ id })
      return
    }
    setBusy(true)
    setError('')
    try {
      const { data } = await api.get<DocumentItem>('/documents/' + id)
      setDoc({ id, title: data.title, ownerId: data.ownerId })
    } catch (reason) {
      setError(getApiError(reason, 'Không thể mở tài liệu này.'))
    } finally {
      setBusy(false)
    }
  }
  if (doc)
    return <ShareDialog documentId={doc.id} title={doc.title} ownerId={doc.ownerId} close={close} />
  return (
    <Modal title="Quản lý chia sẻ" close={close} error={error}>
      <form className="modal-form" onSubmit={open}>
        <label>
          Mã tài liệu
          <input
            required
            autoComplete="off"
            name="documentId"
            placeholder="Nhập mã tài liệu cần chia sẻ"
          />
        </label>
        <small>Nhập mã tài liệu bạn sở hữu hoặc có quyền quản lý để xem, cấp hay thu hồi quyền.</small>
        <button className="primary-button" disabled={busy}>
          Xem quyền đã cấp
        </button>
      </form>
    </Modal>
  )
}

function useInbox() {
  const [search, setSearch] = useSearchParams()
  const n = Number(search.get('page'))
  const page = Number.isInteger(n) && n > 0 && n <= 1000000 ? n : 1
  const resource = useResource<Paginated<Received>>(
    '/shares/received?page=' + page + '&limit=15',
    'Không thể tải tài liệu được chia sẻ.',
  )
  const now = useExpiryClock(resource.data?.items)
  const items =
    resource.data?.items.filter(
      (s): s is Received & { documentId: DocumentItem } => !!s.documentId && active(s, now),
    ) ?? []
  return { ...resource, items, page, setPage: (p: number) => setSearch({ page: String(p) }) }
}

export function SharedPage() {
  const { loading, error, retry, data, items, page, setPage } = useInbox()
  const [managing, setManaging] = useState(false)
  const file = useDownload(retry)
  return (
    <>
      <PageHeader
        title="Được chia sẻ với tôi"
        description="Tài liệu được cấp quyền trực tiếp cho tài khoản của bạn."
        action={
          <button className="primary-button" onClick={() => setManaging(true)}>
            <Share2 size={17} />
            Quản lý chia sẻ
          </button>
        }
      />
      <div className="inbox-tools">
        <button className="text-button" disabled={loading} onClick={retry}>
          <RefreshCw size={15} />
          Làm mới
        </button>
      </div>
      <Notice message={file.error} error />
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} retry={retry} />
      ) : !items.length ? (
        <EmptyState
          title={page > 1 ? 'Trang này không còn tài liệu' : 'Chưa có tài liệu được chia sẻ'}
          text="Tài liệu có quyền truy cập còn hiệu lực sẽ xuất hiện tại đây."
          action={
            page > 1 || (data?.pages && data.pages > 1) ? (
              <button className="secondary-button" onClick={() => setPage(page > 1 ? 1 : 2)}>
                {page > 1 ? 'Về trang đầu' : 'Trang sau'}
              </button>
            ) : (
              <UsersRound size={28} />
            )
          }
        />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tài liệu</th>
                <th>Quyền</th>
                <th>Hết hạn</th>
                {combinedApi && <th>Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {items.map((s) => {
                const doc = s.documentId
                return (
                  <tr key={itemId(s)}>
                    <td>
                      <Link
                        className="document-link"
                        to={'/app/documents/' + itemId(doc) + '?page=' + page}
                      >
                        {doc.title}
                      </Link>
                      <small>{doc.description || 'Chưa có mô tả'}</small>
                    </td>
                    <td>
                      <Badge tone={s.permission === 'EDIT' ? 'good' : 'neutral'}>
                        {displayLabel(s.permission)}
                      </Badge>
                    </td>
                    <td>{s.expiresAt ? formatDate(s.expiresAt) : 'Không hết hạn'}</td>
                    {combinedApi && (
                      <td>
                        {s.permission === 'VIEW' ? (
                          <span className="muted">Chỉ xem thông tin</span>
                        ) : !doc.file ? (
                          'Chưa có tệp'
                        ) : (
                          <button
                            className="text-button"
                            disabled={file.pending}
                            onClick={() => void file.download(doc)}
                          >
                            <Download size={16} />
                            Tải xuống
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
          <Pagination page={page} pages={data?.pages ?? 0} setPage={setPage} />
        </div>
      )}
      {managing && <Grants close={() => setManaging(false)} />}
    </>
  )
}

// Only show information returned for a current grant. Do not trust permission values in a link.
export function SharedDetail() {
  const { id } = useParams()
  const { items, error, retry, loading, page } = useInbox()
  const file = useDownload(retry)
  const share = items.find((s) => itemId(s.documentId) === id)
  const doc = share?.documentId
  return (
    <>
      <Link className="back-link" to={'/app/shared?page=' + page}>
        <ArrowLeft size={16} />
        Được chia sẻ với tôi
      </Link>
      <Notice message={file.error} error />
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} retry={retry} />
      ) : !doc || !share ? (
        <EmptyState
          title="Tài liệu không còn trong danh sách này"
          text="Hãy trở về danh sách để kiểm tra lại quyền chia sẻ."
        />
      ) : (
        <>
          <PageHeader
            title={doc.title}
            description={doc.description || 'Chưa có mô tả'}
            action={
              combinedApi && doc.file && share.permission !== 'VIEW' ? (
                <button
                  className="primary-button"
                  disabled={file.pending}
                  onClick={() => void file.download(doc)}
                >
                  <Download size={16} />
                  Tải xuống
                </button>
              ) : null
            }
          />
          <section className="document-detail">
            <dl>
              <div>
                <dt>Quyền truy cập</dt>
                <dd>{displayLabel(share.permission)}</dd>
              </div>
              <div>
                <dt>Hết hạn</dt>
                <dd>{share.expiresAt ? formatDate(share.expiresAt) : 'Không hết hạn'}</dd>
              </div>
              <div>
                <dt>Phân loại</dt>
                <dd>{displayLabel(doc.classification)}</dd>
              </div>
              <div>
                <dt>Tên tệp</dt>
                <dd>{doc.file?.originalName ?? 'Chưa có tệp'}</dd>
              </div>
              <div>
                <dt>Mã tài liệu</dt>
                <dd>{itemId(doc)}</dd>
              </div>
              <div>
                <dt>Cập nhật</dt>
                <dd>{formatDate(doc.updatedAt)}</dd>
              </div>
            </dl>
          </section>
        </>
      )}
    </>
  )
}
