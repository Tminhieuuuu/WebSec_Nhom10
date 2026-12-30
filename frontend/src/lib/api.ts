import axios from 'axios'
import type { AxiosError } from 'axios'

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
    case 413:
      return 'Tệp vượt quá dung lượng cho phép.'
    case 415:
      return 'Định dạng hoặc nội dung tệp không hợp lệ. Hãy chọn PDF, DOCX, PNG hoặc JPEG.'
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
  'A document file is required': 'Vui lòng chọn tệp tài liệu.',
  'Document file is not available': 'Tệp tài liệu hiện không khả dụng.',
  'You do not have permission to access this document': 'Bạn không có quyền truy cập tài liệu này.',
  'Only the owner or an administrator can move this document':
    'Chỉ chủ sở hữu hoặc quản trị viên được di chuyển tài liệu này.',
  'Folder is not available in this ownership scope': 'Thư mục không thuộc phạm vi sở hữu phù hợp.',
  'File exceeds the configured upload limit': 'Tệp vượt quá dung lượng cho phép.',
  'File content, MIME type, and extension do not match an allowed format':
    'Nội dung, loại MIME và phần mở rộng của tệp không khớp định dạng được phép.',
  'A folder cannot be moved into itself or one of its descendants':
    'Không thể chuyển thư mục vào chính nó hoặc thư mục con của nó.',
  'A folder with this name already exists here': 'Tên thư mục này đã tồn tại tại vị trí đã chọn.',
  'Folder must be empty before it can be deleted': 'Thư mục phải trống trước khi xóa.',
  'You do not have access to this folder': 'Bạn không có quyền truy cập thư mục này.',
  'Parent folder is not available in this ownership scope':
    'Thư mục cha không thuộc phạm vi sở hữu của bạn.',
  'expiresAt must be in the future': 'Thời gian hết hạn phải ở tương lai.',
  'Share recipient is not an active user': 'Người nhận chia sẻ không phải tài khoản đang hoạt động.',
  'A document owner already has full access': 'Chủ sở hữu đã có toàn quyền với tài liệu.',
}
