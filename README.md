# SecureDocs · WebSec Nhóm 10

SecureDocs là đồ án quản lý và chia sẻ tài liệu nội bộ. Ứng dụng kiểm tra quyền của người dùng trên từng tài liệu dựa vào vai trò, phòng ban, chủ sở hữu và quyền được chia sẻ.

## Xem dữ liệu mẫu

Kho này hiện có [`ADMIN/product.js`](./ADMIN/product.js), mô-đun JavaScript mô tả những gì quản trị viên nhìn thấy. Mã nguồn React, API NestJS và cấu hình Docker của ứng dụng đầy đủ chưa có trong kho.

Sau khi tải kho về, mở terminal tại thư mục chứa `README.md` và chạy lệnh sau với Node.js 24. Bạn không cần cài thêm thư viện hay kết nối MongoDB.

```sh
node --input-type=module -e "import product from './ADMIN/product.js'; console.log(product.role, product.accounts[0].documents[0].title)"
```

Kết quả mong đợi là `ADMIN Security Policy Draft`.

Trong ví dụ này, quản trị viên xem được bản nháp của Employee A trong thư mục `Project Atlas`. Trường `file` có giá trị `null` vì bản nháp chỉ có thông tin mô tả, chưa có tệp đính kèm.

| Trường | Nội dung |
| --- | --- |
| `navigation` | Các mục trên thanh điều hướng của quản trị viên |
| `departments` | Hai phòng ban HR và IT |
| `accounts[0].user` | Tài khoản mẫu Admin Demo |
| `accounts[0].folders` | Các thư mục quản trị viên có thể xem |
| `accounts[0].documents` | Các tài liệu quản trị viên có thể xem |

## Phân quyền trong ứng dụng đầy đủ

API NestJS kiểm tra quyền mỗi khi người dùng yêu cầu xem, tải, sửa, xóa hoặc chia sẻ tài liệu. Các mục hiển thị trên giao diện chỉ giúp người dùng điều hướng.

| Vai trò | Phạm vi truy cập |
| --- | --- |
| `ADMIN` | Quản lý người dùng, phòng ban và tài liệu. Xem nhật ký kiểm toán và các sự kiện bảo mật. |
| `MANAGER` | Truy cập tài liệu cùng phòng ban. Tài liệu `RESTRICTED` cần quyền sở hữu hoặc quyền chia sẻ riêng. |
| `EMPLOYEE` | Quản lý thư mục và tài liệu của mình. Truy cập tài liệu được chia sẻ theo quyền `VIEW`, `DOWNLOAD` hoặc `EDIT`. |

## Công nghệ

- Giao diện sử dụng React 19, TypeScript, Vite và Tailwind CSS.
- Máy chủ sử dụng NestJS, Express, MongoDB và Mongoose.
- Hệ thống sử dụng Argon2id để băm mật khẩu, JWT để xác thực và cookie HttpOnly để lưu mã làm mới phiên.
- Vitest, Supertest và MongoDB Memory Server hỗ trợ kiểm thử.

<details>
<summary>Chạy bằng Docker khi đã có bộ mã nguồn đầy đủ</summary>

Các bước này cần có `frontend/`, `backend/`, `docker-compose.yml` và `.env.example` trong thư mục dự án.

1. Tạo tệp `.env` từ `.env.example` nếu chưa có. Đặt giá trị riêng cho `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` và `SEED_PASSWORD`. Giữ tệp `.env` ngoài Git.
2. Kiểm tra `MONGODB_URI` trỏ tới cơ sở dữ liệu thử nghiệm. Lệnh `seed` tạo hoặc cập nhật các tài khoản demo và đặt lại mật khẩu của chúng.
3. Chạy các lệnh sau từ thư mục chứa `docker-compose.yml`.

```sh
docker compose up -d --build
docker compose exec api npm run db:prepare -w backend
docker compose exec api npm run seed -w backend
```

Mở `http://localhost:8080` và đăng nhập bằng `admin@securedocs.test` với mật khẩu đã đặt trong `SEED_PASSWORD`. Kiểm tra trạng thái API tại `http://localhost:8080/api`.

</details>
