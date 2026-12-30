import { useState } from 'react'
import { useResource } from '../lib/useResource'
import { formatDate } from '../lib/format'
import type { Paginated } from '../types'
import { itemId } from '../types'
import { Badge, EmptyState, ErrorState, LoadingState, PageHeader, Pagination } from '../components/Ui'
import { displayLabel } from '../lib/labels'

interface ActivityItem {
  id?: string
  _id?: string
  action: string
  resourceType: string
  resourceId: string
  createdAt: string
}

export function ActivityPage() {
  const [page, setPage] = useState(1)
  const { data, loading, error, retry } = useResource<Paginated<ActivityItem>>(
    '/activity?page=' + page + '&limit=20',
    'Không thể tải lịch sử hoạt động.',
  )
  return (
    <>
      <PageHeader
        title="Hoạt động"
        description="Các thao tác với tài liệu và thư mục của bạn, mới nhất hiển thị trước."
      />
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} retry={retry} />
      ) : !data?.items.length ? (
        <EmptyState
          title="Chưa có hoạt động"
          text="Các thao tác nghiệp vụ được ghi nhận sẽ xuất hiện tại đây."
        />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Thao tác</th>
                <th>Tài nguyên</th>
                <th>Mã tham chiếu</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <tr key={itemId(item)}>
                  <td>{formatDate(item.createdAt)}</td>
                  <td>
                    <Badge>{displayLabel(item.action)}</Badge>
                  </td>
                  <td>{displayLabel(item.resourceType)}</td>
                  <td>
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
