# SecureDocs · WebSec Nhóm 10

SecureDocs là ứng dụng quản lý tài liệu nội bộ. Nhân viên có thể tạo thư mục, tải lên tệp, chia sẻ và đặt thời hạn truy cập. Quản trị viên có thể quản lý tài khoản, phòng ban, xem nhật ký kiểm toán và theo dõi sự kiện bảo mật.

[Frontend](./frontend/) dùng React, TypeScript, Vite và Tailwind CSS. [Backend](./backend/) cung cấp 37 API NestJS. MariaDB lưu dữ liệu và nội dung tệp. Ứng dụng dùng Argon2id để băm mật khẩu, JWT để xác thực và cookie HttpOnly để làm mới phiên.

## Chạy trên Windows với XAMPP

Cài Node.js 24 và XAMPP có MariaDB. Chạy các lệnh trong PowerShell tại thư mục gốc của kho. Nếu Windows chặn `npm.ps1`, dùng `npm.cmd` thay cho `npm`.

### 1. Cài thư viện

```powershell
npm run setup
```

Lệnh này cài thư viện theo hai tệp khóa riêng của backend và frontend.

### 2. Chuẩn bị MariaDB

Bật **MySQL** trong XAMPP Control Panel. Nếu dùng phpMyAdmin, bật thêm **Apache**. Trên máy mới, tạo cơ sở dữ liệu trống và tài khoản ứng dụng bằng tài khoản quản trị MariaDB. Thay chuỗi mật khẩu minh họa bằng một mật khẩu riêng trước khi chạy.

```sql
CREATE DATABASE securedocs CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
CREATE USER 'securedocs_app'@'127.0.0.1' IDENTIFIED BY 'THAY_BANG_MAT_KHAU_RIENG';
GRANT SELECT, INSERT, UPDATE, DELETE ON securedocs.* TO 'securedocs_app'@'127.0.0.1';
```

Chọn cơ sở dữ liệu `securedocs` trong phpMyAdmin và nhập [backend/schema.sql](./backend/schema.sql) **một lần** với quyền tạo bảng. Nếu đã có dữ liệu, dùng một cơ sở dữ liệu mới với tên khác và đổi tên trong các lệnh trên cùng biến `DB_NAME`. Tệp SQL tạo 10 bảng cho lần cài đầu, không dùng để nâng cấp cơ sở dữ liệu cũ.

### 3. Cấu hình cục bộ

```powershell
if (-not (Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
node -e "const crypto = require('node:crypto'); for (let i = 0; i < 2; i++) console.log(crypto.randomBytes(48).toString('hex'))"
```

Mở `backend/.env`. Điền mật khẩu của `securedocs_app` vào `DB_PASSWORD`. Dùng hai dòng ngẫu nhiên vừa tạo làm `JWT_ACCESS_SECRET` và `JWT_REFRESH_SECRET`, mỗi biến một giá trị khác nhau. Giữ cấu hình trên máy và không chia sẻ các khóa. Xem các giá trị mặc định trong [backend/.env.example](./backend/.env.example).

| Dịch vụ | Giá trị mặc định |
| --- | --- |
| MariaDB | `127.0.0.1:3306`, cơ sở dữ liệu `securedocs` |
| API | [http://127.0.0.1:3001/api](http://127.0.0.1:3001/api) |
| Giao diện | [http://127.0.0.1:5173](http://127.0.0.1:5173) |

Nếu đổi cổng API, đặt `PORT` trong `backend/.env` và cập nhật `VITE_API_URL` trong `frontend/.env.local` theo [mẫu](./frontend/.env.example). Giữ cùng địa chỉ `127.0.0.1` ở cả hai phía để khớp CORS và cookie.

### 4. Khởi động và đăng nhập

```powershell
npm run dev:xampp
```

Chờ API trả về `"status": "ok"`, mở [SecureDocs](http://127.0.0.1:5173) rồi chọn **Đăng ký**. Nhấn **Ctrl+C** để dừng. Chạy lại lệnh khi thay đổi mã backend.

Tài khoản tự đăng ký có vai trò `EMPLOYEE`. Để cấp quyền quản trị đầu tiên trên **cơ sở dữ liệu mới**, người quản trị MariaDB xác nhận đúng tài khoản đã đăng ký, chọn đúng cơ sở dữ liệu rồi thay email bên dưới bằng email đó. Đăng xuất và đăng nhập lại sau khi cấp quyền.

```sql
UPDATE users SET role = 'ADMIN'
WHERE email = 'quantri@example.test' AND role = 'EMPLOYEE' AND status = 'ACTIVE';
```

## Phân quyền

API NestJS kiểm tra quyền mỗi khi người dùng yêu cầu xem, tải, sửa, xóa hoặc chia sẻ tài liệu. Các mục hiển thị trên giao diện chỉ giúp người dùng điều hướng.

| Vai trò | Phạm vi truy cập |
| --- | --- |
| `ADMIN` | Quản lý người dùng, phòng ban và tài liệu. Xem nhật ký kiểm toán và các sự kiện bảo mật. |
| `MANAGER` | Truy cập tài liệu cùng phòng ban. Tài liệu `RESTRICTED` cần quyền sở hữu hoặc quyền chia sẻ riêng. |
| `EMPLOYEE` | Quản lý thư mục và tài liệu của mình. Truy cập tài liệu được chia sẻ theo quyền `VIEW`, `DOWNLOAD` hoặc `EDIT`. |

Quyền `VIEW` cho phép đọc thông tin tài liệu. `DOWNLOAD` cho phép tải tệp. `EDIT` cho phép tải tệp và sửa thông tin tài liệu. Quyền được chia sẻ không cho phép chia sẻ tiếp, xóa hoặc chuyển tài liệu sang thư mục khác. Tệp tải lên có thể là PDF, DOCX, PNG hoặc JPEG, tối đa 10 MiB.

## Kiểm tra

- `npm run build` biên dịch backend và frontend. `npm run lint` kiểm tra mã frontend.
- `npm test` chạy bốn bộ kiểm thử API trên MariaDB. Tạo cơ sở dữ liệu riêng có đuôi `_test`, nhập cùng tệp SQL và cấp quyền cho tài khoản thử nghiệm như ở bước 2. Dùng cấu hình ở bước 3 và đặt `DB_NAME`, `DB_USER`, `DB_PASSWORD` của cơ sở dữ liệu thử trong cửa sổ PowerShell dùng để chạy kiểm thử. Các bài kiểm thử có ghi dữ liệu.
- Nhập [bộ Postman của nhóm](./backend/SecureDocs.postman_collection.json) vào Postman. Chạy trên máy chủ thử nghiệm với `baseUrl` mặc định là `http://127.0.0.1:3001`, bật cookie và chọn tệp hợp lệ cho trường `file` ở yêu cầu tải lên. Đặt biến môi trường cục bộ `hmAdminToken` bằng access token quản trị thử nghiệm, bỏ tiền tố `Bearer`. Nếu thiếu token, bộ kiểm thử bỏ qua các yêu cầu quản trị. Dùng Collection Runner chạy một vòng theo thứ tự. Bộ này có 41 yêu cầu cho 37 API, gồm các bước chuẩn bị và kiểm tra bổ sung.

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
