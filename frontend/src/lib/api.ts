import axios from 'axios'
import type { AxiosError } from 'axios'

export const combinedApi = import.meta.env.VITE_COMBINED_API === 'true'
const baseURL = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:3001/api'
let accessToken: string | null = null
let unauthorizedHandler: (() => void) | null = null

export const api = axios.create({ baseURL, withCredentials: true, timeout: 15_000 })

export function setAccessToken(token: string | null) {
  accessToken = token
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  config.headers['X-Requested-With'] = 'SecureDocsWeb'
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (
      error.response?.status === 401 &&
      error.config?.headers.Authorization === `Bearer ${accessToken}`
    ) {
      unauthorizedHandler?.()
    }
    return Promise.reject(error)
  },
)

export function getApiError(error: unknown, fallback: string) {
  if (!axios.isAxiosError(error)) return fallback
  switch (error.response?.status) {
    case 429:
      return 'Bạn thao tác quá nhanh. Vui lòng chờ một lát rồi thử lại.'
  }
  const message = error.response?.data?.message
  const source = Array.isArray(message) ? message[0] : message
  if (typeof source !== 'string') return fallback
  return apiMessages[source] ?? fallback
}

const apiMessages: Record<string, string> = {
  'Invalid email or password': 'Email hoặc mật khẩu không đúng.',
  'Invalid session': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'Invalid access token': 'Phiên truy cập không hợp lệ. Vui lòng đăng nhập lại.',
  'You do not have permission to perform this action': 'Bạn không có quyền thực hiện thao tác này.',
  'Invalid resource identifier': 'Mã tài nguyên không hợp lệ.',
  'User not found': 'Không tìm thấy người dùng.',
  'Department not found': 'Không tìm thấy phòng ban.',
  'Document not found': 'Không tìm thấy tài liệu.',
  'Folder not found': 'Không tìm thấy thư mục.',
  'Share not found': 'Không tìm thấy quyền chia sẻ.',
  'You do not have permission to manage this document':
    'Bạn không có quyền quản lý chia sẻ cho tài liệu này.',
  'You do not have permission to access this document': 'Bạn không có quyền truy cập tài liệu này.',
  'Department name or code already exists': 'Tên hoặc mã phòng ban đã tồn tại.',
  'This manager is already assigned to another active department':
    'Quản lý này đã phụ trách một phòng ban khác.',
  'managerId must reference an active manager': 'Người phụ trách phải là quản lý đang hoạt động.',
  'expiresAt must be in the future': 'Thời gian hết hạn phải ở tương lai.',
  'Share recipient is not an active user': 'Người nhận chia sẻ không phải tài khoản đang hoạt động.',
  'A document owner already has full access': 'Chủ sở hữu đã có toàn quyền với tài liệu.',
}
