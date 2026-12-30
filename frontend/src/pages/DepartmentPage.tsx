import { Building2 } from 'lucide-react'
import { useResource } from '../lib/useResource'
import type { DepartmentItem } from '../types'
import { itemId } from '../types'
import { Badge, EmptyState, ErrorState, LoadingState, PageHeader } from '../components/Ui'
import { displayLabel } from '../lib/labels'

export function DepartmentPage() {
  const {
    data: items,
    loading,
    error,
    retry,
  } = useResource<DepartmentItem[]>('/departments', 'Không thể tải danh sách phòng ban.')
  return (
    <>
      <PageHeader title="Phòng ban" description="Cơ cấu tổ chức dành cho người dùng đã đăng nhập." />
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} retry={retry} />
      ) : !items?.length ? (
        <EmptyState title="Chưa có phòng ban" text="Quản trị viên chưa tạo phòng ban nào." />
      ) : (
        <div className="department-list">
          {items.map((item) => (
            <article key={itemId(item)}>
              <span>
                <Building2 size={22} />
              </span>
              <div>
                <strong>{item.name}</strong>
                <small>{item.code}</small>
              </div>
              <Badge tone={item.status === 'ACTIVE' ? 'good' : 'neutral'}>
                {displayLabel(item.status)}
              </Badge>
            </article>
          ))}
        </div>
      )}
    </>
  )
}
