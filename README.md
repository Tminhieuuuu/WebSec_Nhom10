# SecureDocs · WebSec Nhóm 10

SecureDocs là đồ án quản lý và chia sẻ tài liệu nội bộ. Ứng dụng kiểm tra quyền của người dùng trên từng tài liệu dựa vào vai trò, phòng ban, chủ sở hữu và quyền được chia sẻ.

## Xem dữ liệu mẫu

Kho này có hai mô-đun JavaScript mô tả dữ liệu mà từng vai trò có thể xem. Bạn có thể chạy ví dụ bên dưới với Node.js 24 mà không cần cài thư viện hay khởi động XAMPP.

| Tệp | Vai trò | Tài khoản mẫu |
| --- | --- | --- |
| [`ADMIN/product.js`](./ADMIN/product.js) | `ADMIN` | Admin Demo |
| [`MANAGER/product.js`](./MANAGER/product.js) | `MANAGER` | Manager Demo |

Mở terminal tại thư mục chứa `README.md` và chạy lệnh sau.

```sh
node --input-type=module -e "import admin from './ADMIN/product.js'; import manager from './MANAGER/product.js'; for (const p of [admin, manager]) console.log(p.role, p.accounts[0].documents[0].title)"
```

Cả hai tài khoản đều xem được bản nháp đầu tiên.

```text
ADMIN Security Policy Draft
MANAGER Security Policy Draft
```

Bản nháp của Employee A nằm trong thư mục `Project Atlas`. Trường `file` có giá trị `null` vì bản nháp chỉ có thông tin mô tả, chưa có tệp đính kèm.

| Trường | Nội dung |
| --- | --- |
| `navigation` | Các mục điều hướng theo vai trò |
| `departments` | Hai phòng ban HR và IT |
| `accounts[0].user` | Tài khoản mẫu của vai trò đang xem |
| `accounts[0].folders` | Các thư mục tài khoản có thể xem |
| `accounts[0].documents` | Các tài liệu tài khoản có thể xem |

## Phân quyền trong ứng dụng đầy đủ

API NestJS kiểm tra quyền mỗi khi người dùng yêu cầu xem, tải, sửa, xóa hoặc chia sẻ tài liệu. Các mục hiển thị trên giao diện chỉ giúp người dùng điều hướng.

| Vai trò | Phạm vi truy cập |
| --- | --- |
| `ADMIN` | Quản lý người dùng, phòng ban và tài liệu. Xem nhật ký kiểm toán và các sự kiện bảo mật. |
| `MANAGER` | Truy cập tài liệu cùng phòng ban. Tài liệu `RESTRICTED` cần quyền sở hữu hoặc quyền chia sẻ riêng. |
| `EMPLOYEE` | Quản lý thư mục và tài liệu của mình. Truy cập tài liệu được chia sẻ theo quyền `VIEW`, `DOWNLOAD` hoặc `EDIT`. |

## Công nghệ

- Giao diện sử dụng React 19, TypeScript, Vite và Tailwind CSS.
- API sử dụng NestJS và Express. API kết nối MariaDB trong XAMPP qua `mysql2` để lưu dữ liệu, phiên đăng nhập và tệp tải lên.
- Hệ thống sử dụng Argon2id để băm mật khẩu, JWT để xác thực và cookie HttpOnly để lưu mã làm mới phiên.
- Nhóm dùng Vitest, Supertest và kịch bản kiểm thử tích hợp với MariaDB.

## Chạy ứng dụng đầy đủ với XAMPP

> Kho này chỉ chứa dữ liệu mẫu và README. Để chạy ứng dụng trên Windows, cần bộ mã nguồn đầy đủ của nhóm, Node.js 24 và cơ sở dữ liệu `securedocs` đã chuyển sang MariaDB. Hai tệp `product.js` chỉ dùng để xem mẫu.

1. Mở **XAMPP Control Panel** và nhấn **Start** ở dòng **MySQL**. Đợi dịch vụ chuyển sang trạng thái **Running**. Giao diện và API chạy bằng Node.js nên không cần bật Apache.
2. Mở thư mục gốc của bộ mã nguồn đầy đủ trong VS Code. Kiểm tra thư mục này có `package.json`, `backend/` và `frontend/`. Nếu chưa cài các thư viện, chạy `npm ci` tại đây.
3. Chọn **Terminal → Run Task → WebSec — XAMPP** trong VS Code hoặc chạy lệnh sau tại thư mục gốc.

```sh
npm run dev:xampp
```

Mở [API kiểm tra trạng thái](http://127.0.0.1:3001/api). Khi API sẵn sàng, phản hồi có `"status": "ok"` và `"service": "securedocs-api"`. Sau đó, mở [SecureDocs](http://127.0.0.1:5173/) và đăng nhập bằng tài khoản ứng dụng đã có trong cơ sở dữ liệu. Giữ nguyên `127.0.0.1` ở cả hai địa chỉ để khớp cấu hình CORS và cookie.

<details>
<summary>Cấu hình máy mới và kiểm tra kết nối</summary>

Khôi phục bản sao MariaDB của nhóm có đủ cấu trúc bảng và dữ liệu. API kiểm tra các bảng khi khởi động. Lệnh `npm run dev:xampp` không tự tạo bảng trong cơ sở dữ liệu trống.

| Tệp | Cấu hình |
| --- | --- |
| `backend/.env` | `DB_DRIVER=mariadb`, `DB_NAME=securedocs`, `DB_PORT=3306`, `PORT=3001` |
| `backend/.env` | `CORS_ORIGINS=http://127.0.0.1:5173` |
| `frontend/.env.local` | `VITE_API_URL=http://127.0.0.1:3001/api` |

Trong `backend/.env`, đặt `DB_USER` và `DB_PASSWORD` theo tài khoản MariaDB của ứng dụng. Dùng hai giá trị bí mật khác nhau cho `JWT_ACCESS_SECRET` và `JWT_REFRESH_SECRET`. Giữ các tệp cấu hình này trên máy và không ghi đè chúng bằng tệp mẫu.

Nếu API báo `ECONNREFUSED`, kiểm tra dịch vụ **MySQL** và cổng `3306`. Nếu thấy `Access denied`, kiểm tra tài khoản MariaDB và quyền truy cập `securedocs`. Mật khẩu MariaDB chỉ dùng để kết nối cơ sở dữ liệu.

</details>
