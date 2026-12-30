import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useResource } from '../lib/useResource'
import type { Paginated } from '../types'
import { Badge, EmptyState, ErrorState, LoadingState, PageHeader, Pagination } from '../components/Ui'
import { itemId } from '../types'
import { formatDate } from '../lib/format'
import { displayLabel } from '../lib/labels'

interface AuditItem {
  _id: string
  action: string
  actorId: { name: string; email: string; role: string } | null
  resourceType: string
  resourceId: string
  details: Record<string, unknown>
  createdAt: string
}
export function AuditLogsPage() {
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const params = new URLSearchParams({ page: String(page), limit: '25' })
  if (search) params.set('search', search)
  const { data, loading, error, retry } = useResource<Paginated<AuditItem>>(
    '/admin/audit-logs?' + params,
    'Không thể tải nhật ký kiểm toán.',
  )
  useEffect(() => {
    if (query.trim() === search) return
    const timer = window.setTimeout(() => {
      setPage(1)
      setSearch(query.trim())
    }, 350)
    return () => window.clearTimeout(timer)
  }, [query, search])
  return (
    <>
      <PageHeader
        title="Nhật ký kiểm toán"
        description="Tra cứu thao tác theo người thực hiện, tài nguyên và thời gian ghi nhận."
      />
      <div className="toolbar">
        <label>
          <Search size={17} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            maxLength={100}
            aria-label="Tìm kiếm nhật ký kiểm toán"
            placeholder="Tìm người thực hiện, email, thao tác hoặc tài nguyên"
          />
        </label>
      </div>
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} retry={retry} />
      ) : !data?.items.length ? (
        <EmptyState
          title={search ? 'Không tìm thấy nhật ký' : 'Chưa có hoạt động kiểm toán'}
          text={
            search
              ? 'Thử một tên, email, thao tác hoặc mã tài nguyên khác.'
              : 'Các thao tác nghiệp vụ quan trọng sẽ xuất hiện tại đây.'
          }
        />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Thao tác</th>
                <th>Người thực hiện</th>
                <th>Tài nguyên</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <tr key={itemId(item)}>
                  <td>{formatDate(item.createdAt)}</td>
                  <td>
                    <Badge>{displayLabel(item.action)}</Badge>
                  </td>
                  <td>
                    <strong>{item.actorId?.name ?? 'Không xác định'}</strong>
                    <small>{item.actorId?.email}</small>
                  </td>
                  <td>
                    {displayLabel(item.resourceType)}
                    <small>{item.resourceId}</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={data.page} pages={data.pages} setPage={setPage} />
        </div>
      )}
    </>
  )
}
