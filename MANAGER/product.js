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

const manager = {
  id: it.managerId,
  name: "Manager Demo",
  email: "manager@securedocs.test",
  role: "MANAGER",
  departmentId: it._id,
  status: "ACTIVE",
};

// Quản lý IT thấy tài liệu CONFIDENTIAL cùng phòng ban.
// Quyền theo phòng ban không mở tài liệu RESTRICTED hay thư mục của người khác.
const draft = {
  id: "000000000000000000000301",
  title: "Security Policy Draft",
  description: "Seed metadata only; upload a file through the API for download tests.",
  ownerId: "000000000000000000000003",
  departmentId: it._id,
  folderId: "000000000000000000000201",
  classification: "CONFIDENTIAL",
  status: "DRAFT",
  file: null,
  createdAt: "2026-10-04T00:00:00.000Z",
  updatedAt: "2026-10-04T00:00:00.000Z",
};

export const product = {
  name: "SecureDocs",
  role: manager.role,
  roleLabel: "Quản lý",
  navigation: [
    { label: "Tổng quan", path: "/app" },
    { label: "Tài liệu của tôi", path: "/app/documents" },
    { label: "Thư mục", path: "/app/folders" },
    { label: "Được chia sẻ", path: "/app/shared" },
    { label: "Hoạt động", path: "/app/activity" },
    { label: "Hồ sơ", path: "/app/profile" },
    { label: "Phòng ban", path: "/app/department" },
  ],
  departments: [hr, it],
  accounts: [
    { user: manager, folders: [], documents: [draft], receivedShares: [] },
  ],
};

export default product;
