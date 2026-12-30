const labels: Record<string, string> = {
  ADMIN: "Quản trị viên",
  MANAGER: "Quản lý",
  EMPLOYEE: "Nhân viên",
  ACTIVE: "Đang hoạt động",
  DISABLED: "Đã vô hiệu hóa",
  ARCHIVED: "Đã lưu trữ",
  DRAFT: "Bản nháp",
  DELETED: "Đã xóa",
  INTERNAL: "Nội bộ",
  CONFIDENTIAL: "Mật",
  RESTRICTED: "Hạn chế",
  VIEW: "Chỉ xem",
  DOWNLOAD: "Xem và tải xuống",
  EDIT: "Chỉnh sửa",
  LOW: "Thấp",
  MEDIUM: "Trung bình",
  HIGH: "Cao",
  CRITICAL: "Nghiêm trọng",
  SUCCESS: "Thành công",
  BLOCKED: "Đã chặn",
  FAILED: "Thất bại",
  DOCUMENT_CREATED: "Tạo tài liệu",
  DOCUMENT_UPDATED: "Cập nhật tài liệu",
  DOCUMENT_DELETED: "Xóa tài liệu",
  DOCUMENT_SHARED: "Chia sẻ tài liệu",
  DOCUMENT_DOWNLOADED: "Tải tài liệu",
  FOLDER_CREATED: "Tạo thư mục",
  FOLDER_UPDATED: "Cập nhật thư mục",
  FOLDER_DELETED: "Xóa thư mục",
  USER_CREATED: "Tạo người dùng",
  USER_ROLE_CHANGED: "Đổi vai trò người dùng",
  USER_DISABLED: "Vô hiệu hóa người dùng",
  DEPARTMENT_CREATED: "Tạo phòng ban",
  DEPARTMENT_UPDATED: "Cập nhật phòng ban",
  DEPARTMENT_ARCHIVED: "Lưu trữ phòng ban",
  LOGIN_FAILED: "Đăng nhập thất bại",
  INVALID_TOKEN: "Mã truy cập không hợp lệ",
  ACCESS_DENIED: "Từ chối truy cập",
  PRIVILEGE_VIOLATION: "Vi phạm đặc quyền",
  RATE_LIMIT_BLOCKED: "Bị chặn do giới hạn tần suất",
  FILE_UPLOAD_BLOCKED: "Đã chặn tệp tải lên",
  INVALID_INPUT: "Dữ liệu không hợp lệ",
  Document: "Tài liệu",
  Folder: "Thư mục",
  User: "Người dùng",
  Department: "Phòng ban",
};

export const displayLabel = (value?: string | null) =>
  value ? (labels[value] ?? value.replaceAll("_", " ")) : "—";

const securityReasons: Record<string, string> = {
  "Request validation failed": "Yêu cầu không vượt qua kiểm tra dữ liệu đầu vào.",
  "Upload exceeded the configured size limit": "Tệp tải lên vượt quá dung lượng cho phép.",
  "Only the owner or an administrator can move a document between folders": "Chỉ chủ sở hữu hoặc quản trị viên được di chuyển tài liệu giữa các thư mục.",
  "Role requirement was not satisfied": "Vai trò người dùng không đáp ứng yêu cầu truy cập.",
  "Missing, invalid, or expired access token": "Thiếu mã truy cập, mã không hợp lệ hoặc đã hết hạn.",
  "Invalid authentication attempt": "Thông tin xác thực không hợp lệ.",
  "Attempted access to a folder owned by another user": "Đã cố truy cập thư mục thuộc sở hữu của người dùng khác.",
  "Upload validation failed": "Tệp tải lên không vượt qua kiểm tra an toàn.",
};

export function securityReasonLabel(value?: string) {
  if (!value) return "—";
  const objectAuthorization = value.match(/^Object-level authorization failed for (.+)$/);
  if (objectAuthorization) return `Kiểm tra quyền trên tài nguyên thất bại đối với thao tác ${displayLabel(objectAuthorization[1])}.`;
  const rateLimit = value.match(/^Rate limit (\d+) requests per (\d+)ms exceeded$/);
  if (rateLimit) return `Đã vượt quá giới hạn ${rateLimit[1]} yêu cầu trong ${rateLimit[2]} ms.`;
  return securityReasons[value] ?? value;
}
