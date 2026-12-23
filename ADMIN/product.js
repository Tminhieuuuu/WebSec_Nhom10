// SecureDocs · Dữ liệu minh họa từ backend/src/database/seed.ts.
// ID và thời gian được đặt cố định cho bản mẫu. API luôn kiểm tra quyền thực tế.
const it = {
  _id: "000000000000000000000101",
  code: "IT",
  name: "Information Technology",
  managerId: "000000000000000000000002",
  status: "ACTIVE",
};
const hr = {
  _id: "000000000000000000000102",
  code: "HR",
  name: "Human Resources",
  managerId: null,
  status: "ACTIVE",
};

const admin = {
  id: "000000000000000000000001",
  name: "Admin Demo",
  email: "admin@securedocs.test",
  role: "ADMIN",
  departmentId: it._id,
  status: "ACTIVE",
};

// Quản trị viên thấy cả thư mục và tài liệu của Employee A.
const folder = {
  _id: "000000000000000000000201",
  name: "Project Atlas",
  ownerId: "000000000000000000000003",
  parentId: null,
  createdAt: "2026-10-04T00:00:00.000Z",
};
const draft = {
  id: "000000000000000000000301",
  title: "Security Policy Draft",
  description: "Seed metadata only; upload a file through the API for download tests.",
  ownerId: folder.ownerId,
  departmentId: it._id,
  folderId: folder._id,
  classification: "CONFIDENTIAL",
  status: "DRAFT",
  file: null,
  createdAt: "2026-10-04T00:00:00.000Z",
  updatedAt: "2026-10-04T00:00:00.000Z",
};

export const product = {
  name: "SecureDocs",
  role: admin.role,
  roleLabel: "Quản trị viên",
  navigation: [
    { label: "Tổng quan", path: "/app" },
    { label: "Tài liệu của tôi", path: "/app/documents" },
    { label: "Thư mục", path: "/app/folders" },
    { label: "Được chia sẻ", path: "/app/shared" },
    { label: "Hoạt động", path: "/app/activity" },
    { label: "Hồ sơ", path: "/app/profile" },
    { label: "Phòng ban", path: "/app/department" },
    { label: "Người dùng", path: "/app/admin/users" },
    { label: "Quản lý phòng ban", path: "/app/admin/departments" },
    { label: "Nhật ký kiểm toán", path: "/app/admin/audit" },
    { label: "Trung tâm bảo mật", path: "/app/admin/security" },
  ],
  departments: [hr, it],
  accounts: [
    { user: admin, folders: [folder], documents: [draft], receivedShares: [] },
  ],
};

export default product;
