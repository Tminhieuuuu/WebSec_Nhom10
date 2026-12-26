# Mười API của Hiếu và Minh

Bản NestJS độc lập này chạy với MariaDB trên XAMPP. Chạy các lệnh trong thư mục `backend` của nhánh `minh/folders`. Hướng dẫn ở thư mục gốc dành cho bộ mã nguồn đầy đủ của nhóm.

| STT | Phương thức | Đường dẫn | Kết quả khi thành công |
| --- | --- | --- | --- |
| 01 | GET | `/api` | 200 · Trạng thái dịch vụ và thời gian |
| 02 | POST | `/api/auth/register` | 201 · Tạo tài khoản nhân viên |
| 03 | POST | `/api/auth/login` | 200 · Cấp access token và đặt cookie làm mới |
| 04 | GET | `/api/auth/me` | 200 · Hồ sơ của người đang đăng nhập |
| 05 | POST | `/api/auth/logout` | 204 · Xóa cookie và thu hồi phiên làm mới hiện tại |
| 06 | POST | `/api/folders` | 201 · Tạo thư mục |
| 07 | GET | `/api/folders` | 200 · Danh sách thư mục |
| 08 | GET | `/api/folders/:id` | 200 · Chi tiết thư mục |
| 09 | PATCH | `/api/folders/:id` | 200 · Đổi tên hoặc di chuyển thư mục |
| 10 | DELETE | `/api/folders/:id` | 204 · Xóa thư mục trống |

## Cài đặt

1. Dùng Node.js 24, bật MySQL trong XAMPP và tạo cơ sở dữ liệu MariaDB trống tên `securedocs_hieu_test`. Dùng bộ ký tự `utf8mb4` và đối chiếu `utf8mb4_bin`. Nhập [schema.sql](schema.sql) một lần vào cơ sở dữ liệu này. Nếu đã nhập bản SQL của nhánh Hiếu, chỉ chạy phần từ dòng `-- Folder API` đến hết tệp. Tài khoản cần quyền SELECT và INSERT trên `users`, `refreshsessions`, `securityevents`, `auditlogs`, quyền DELETE trên `refreshsessions`, quyền SELECT, INSERT, UPDATE, DELETE trên `folders` và quyền SELECT, UPDATE trên `documents`. Kiểm thử cần thêm quyền INSERT trên `documents`.
2. Chạy `npm ci`. Sao chép `.env.example` thành `.env`, điền tài khoản và mật khẩu MariaDB. Tạo hai khóa JWT khác nhau bằng cách chạy lệnh dưới đây hai lần rồi điền lần lượt vào `JWT_ACCESS_SECRET` và `JWT_REFRESH_SECRET`. Giữ tệp `.env` trên máy.

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

3. Chạy `npm test` để biên dịch và chạy các ca HTTP trên cơ sở dữ liệu thử có tên kết thúc bằng `_test`. Mỗi lượt tạo tài khoản ngẫu nhiên và giữ lại dữ liệu kiểm thử. Dùng cơ sở dữ liệu riêng cho mục đích này.
4. Chạy `npm start` và mở [trang trạng thái](http://127.0.0.1:3001/api). API chỉ lắng nghe trên `127.0.0.1`.

## Kiểm tra bằng Postman

Có thể nhập [bộ yêu cầu Postman](Nhom-10.postman_collection.json) và chạy một vòng trong Collection Runner với cookie được bật. Giá trị `baseUrl` mặc định là `http://127.0.0.1:3001`. Bộ yêu cầu tự tạo tài khoản thử và kiểm tra thêm trường hợp thiếu access token.

Để kiểm tra thủ công, đăng ký với ba trường JSON `name`, `email`, `password`, sau đó đăng nhập với `email` và `password`. Giữ cookie và access token mà máy chủ trả về.

- Gửi `GET /api/auth/me` với tiêu đề `Authorization: Bearer <accessToken>`. Phản hồi chứa `user` với mã, tên, email, vai trò và phòng ban. Thiếu token, token sai hoặc hết hạn đều trả 401.
- Gửi `POST /api/auth/logout` với cookie `securedocs_refresh` của lần đăng nhập. Phản hồi 204 có phần thân trống. Gửi lại yêu cầu khi không còn cookie vẫn trả 204. Những phiên khác được giữ nguyên.
- Sau khi đăng xuất, ứng dụng khách cần xóa access token. Giống backend của nhóm, JWT đã cấp có thể dùng đến khi hết hạn, mặc định 15 phút.

## Thư mục của Minh

Gửi `Authorization: Bearer <accessToken>` cho các yêu cầu 06–10. Thay `:id` bằng trường `id` của thư mục được tạo.

- Tạo thư mục bằng `{"name":"Thu muc nhom 10"}`. Có thể thêm `parentId` để tạo thư mục con.
- Đổi tên bằng `{"name":"Tai lieu nhom 10"}`. Chuyển thư mục về cấp gốc bằng `{"parentId":null}`.
- Tên dài từ 1 đến 120 ký tự sau khi bỏ khoảng trắng ở hai đầu. Trong cùng thư mục cha, mỗi người chỉ được dùng một lần mỗi tên.
- Nhân viên chỉ thấy thư mục của mình. Quản trị viên có thể xem và quản lý thư mục của mọi người. Thư mục cha và con phải cùng chủ sở hữu.
- Khi còn thư mục con hoặc tài liệu chưa xóa, yêu cầu xóa trả 409. Sau khi xóa thành công, tra lại cùng mã sẽ trả 404.
