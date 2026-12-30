import { ArrowLeft, Download, FileText } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { Badge, ErrorState, LoadingState, Notice, PageHeader } from '../components/Ui'
import { api, getApiError } from '../lib/api'
import { formatDate } from '../lib/format'
import type { DocumentItem } from '../types'
import { displayLabel } from '../lib/labels'

import { useAuth } from '../auth/auth-context'
import { downloadDocument, lostAccess, rights, useGrants } from '../lib/documents'

export function DocumentDetailPage() {
  const { id = '' } = useParams()
  return <Detail key={id} id={id} />
}

function Detail({ id }: { id: string }) {
  const location = useLocation()
  const { user } = useAuth()
  const [item, setItem] = useState<DocumentItem | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [revision, reload] = useState(0)
  const grants = useGrants(!!user && !!item && !rights(item, user).edit, revision)
  const back = (
    <Link className="back-link" to={{ pathname: '/app/documents', search: location.state?.list ?? '' }}>
      <ArrowLeft size={16} />
      Quay lại danh sách
    </Link>
  )
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    if (!/^[0-9a-f]{24}$/i.test(id)) return
    void api
      .get<DocumentItem>(`/documents/${id}`, { signal })
      .then(({ data }) => {
        if (!signal.aborted) setItem(data)
      })
      .catch((reason) => {
        if (!signal.aborted)
          setError(getApiError(reason, 'Tài liệu không khả dụng hoặc bạn không có quyền truy cập.'))
      })
    return () => controller.abort()
  }, [id, revision])
  function retry() {
    setItem(null)
    setError('')
    reload((prev) => prev + 1)
  }
  async function download() {
    if (!item) return
    setNotice('')
    try {
      await downloadDocument(item)
    } catch (reason) {
      if (lostAccess(reason)) retry()
      setNotice(getApiError(reason, 'Bạn không có quyền tải xuống hoặc tệp không khả dụng.'))
    }
  }
  if (!/^[0-9a-f]{24}$/i.test(id))
    return (
      <>
        {back}
        <ErrorState message="Mã tài liệu không hợp lệ." />
      </>
    )
  if (error)
    return (
      <>
        {back}
        <ErrorState message={error} retry={retry} />
      </>
    )
  if (!item || !user) return <LoadingState />
  const can = rights(item, user, grants?.grants)
  return (
    <>
      {back}
      <PageHeader
        title={item.title}
        description={item.description || 'Chưa có mô tả.'}
        action={
          can.download && (
            <button className="primary-button" onClick={() => void download()}>
              <Download size={17} />
              Tải xuống
            </button>
          )
        }
      />
      <Notice message={notice || grants?.error || ''} error />
      <section className="document-detail">
        <div className="document-hero">
          <span>
            <FileText size={30} />
          </span>
          <div>
            <strong>{item.file?.originalName ?? 'Bản nháp chỉ có thông tin mô tả'}</strong>
            <small>
              {item.file
                ? `${Math.ceil(item.file.size / 1024)} KB · ${item.file.mimeType}`
                : 'Chưa đính kèm tệp'}
            </small>
          </div>
        </div>
        <dl>
          <div>
            <dt>Phân loại</dt>
            <dd>
              <Badge
                tone={
                  item.classification === 'RESTRICTED'
                    ? 'danger'
                    : item.classification === 'CONFIDENTIAL'
                      ? 'warn'
                      : 'neutral'
                }
              >
                {displayLabel(item.classification)}
              </Badge>
            </dd>
          </div>
          <div>
            <dt>Trạng thái</dt>
            <dd>{displayLabel(item.status)}</dd>
          </div>
          <div>
            <dt>Chủ sở hữu</dt>
            <dd>{item.ownerId}</dd>
          </div>
          <div>
            <dt>Phòng ban</dt>
            <dd>{item.departmentId ?? 'Chưa gán'}</dd>
          </div>
          <div>
            <dt>Ngày tạo</dt>
            <dd>{formatDate(item.createdAt)}</dd>
          </div>
          <div>
            <dt>Cập nhật</dt>
            <dd>{formatDate(item.updatedAt)}</dd>
          </div>
        </dl>
      </section>
    </>
  )
}
