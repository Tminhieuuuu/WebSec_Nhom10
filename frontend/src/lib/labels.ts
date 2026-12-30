const labels: Record<string, string> = {
  ADMIN: 'Quản trị viên',
  MANAGER: 'Quản lý',
  EMPLOYEE: 'Nhân viên',
  ACTIVE: 'Đang hoạt động',
  DISABLED: 'Đã vô hiệu hóa',
  ARCHIVED: 'Đã lưu trữ',
  DRAFT: 'Bản nháp',
  DELETED: 'Đã xóa',
  INTERNAL: 'Nội bộ',
  CONFIDENTIAL: 'Mật',
  RESTRICTED: 'Hạn chế',
  VIEW: 'Chỉ xem',
  DOWNLOAD: 'Xem và tải xuống',
  EDIT: 'Chỉnh sửa',
}

export const displayLabel = (value?: string | null) =>
  value ? (labels[value] ?? value.replaceAll('_', ' ')) : '—'
