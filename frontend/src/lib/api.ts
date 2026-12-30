import axios from 'axios'
import type { AxiosError, InternalAxiosRequestConfig } from 'axios'
import type { User } from '../auth/auth-context'

export interface AuthResult { accessToken: string; user: User }
const baseURL = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:3001/api'
let accessToken: string | null = null
let pending: Promise<void> | null = null
let sessionHandler: ((user: User | null) => void) | null = null
let generation = 0

export const api = axios.create({ baseURL, withCredentials: true, timeout: 15_000 })

export function setSessionHandler(handler: typeof sessionHandler) {
  sessionHandler = handler
}

export function setSession(auth: AuthResult | null) {
  generation++
  accessToken = auth?.accessToken ?? null
  sessionHandler?.(auth?.user ?? null)
}

// React StrictMode and simultaneous expired requests must share one rotating cookie.
export function refreshSession() {
  const started = generation
  pending ??= api.post<AuthResult>('/auth/refresh')
    .then(({ data }) => {
      if (generation === started) setSession(data)
    }).catch(reason => {
      if (generation === started && axios.isAxiosError(reason) && reason.response?.status === 401) setSession(null)
      throw reason
    }).finally(() => { pending = null })
  return pending
}

api.interceptors.request.use(config => {
  if (accessToken) config.headers.Authorization = 'Bearer ' + accessToken
  config.headers['X-Requested-With'] = 'SecureDocsWeb'
  return config
})

api.interceptors.response.use(response => response, async (error: AxiosError) => {
  const request = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined
  if (error.response?.status !== 401 || !request || request.url?.startsWith('/auth/') || !accessToken) throw error
  if (request._retried) {
    if (request.headers.Authorization === 'Bearer ' + accessToken) setSession(null)
    throw error
  }
  request._retried = true
  if (request.headers.Authorization === 'Bearer ' + accessToken) await refreshSession()
  if (!accessToken) throw error
  return api(request)
})

export function getApiError(error: unknown, fallback: string) {
  if (!axios.isAxiosError(error)) return fallback
  if (error.response?.status === 429) return 'Bạn thao tác quá nhanh. Vui lòng đợi một lúc rồi thử lại.'
  if (error.response?.status === 403) return 'Bạn không có quyền thực hiện thao tác này.'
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
  'Unable to create account with the supplied details': 'Không thể tạo tài khoản với thông tin đã cung cấp.',
  'email must be an email': 'Email không đúng định dạng.',
  'name must be longer than or equal to 2 characters': 'Họ và tên phải có ít nhất 2 ký tự.',
  'password must be longer than or equal to 12 characters': 'Mật khẩu phải có ít nhất 12 ký tự.',
  'password must be shorter than or equal to 128 characters': 'Mật khẩu không được vượt quá 128 ký tự.',
  'password must contain a lowercase letter': 'Mật khẩu phải có ít nhất một chữ thường.',
  'password must contain an uppercase letter': 'Mật khẩu phải có ít nhất một chữ hoa.',
  'password must contain a number': 'Mật khẩu phải có ít nhất một chữ số.',
  'Unable to create user with the supplied details': 'Không thể tạo người dùng với thông tin đã cung cấp.',
  'Department name or code already exists': 'Tên hoặc mã phòng ban đã tồn tại.',
  'This manager is already assigned to another active department': 'Quản lý này đã phụ trách một phòng ban đang hoạt động khác.',
  'managerId must reference an active manager': 'Người phụ trách phải là tài khoản quản lý đang hoạt động.',
  'departmentId must reference an active department': 'Phòng ban được chọn phải đang hoạt động.',
  'You cannot disable your own account': 'Bạn không thể vô hiệu hóa tài khoản của chính mình.',
}
