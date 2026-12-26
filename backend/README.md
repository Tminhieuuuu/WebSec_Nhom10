# Năm API của Hiếu

Bản NestJS độc lập này chạy với MariaDB trên XAMPP. Chạy các lệnh trong thư mục `backend` của nhánh `hieu/health-register-login`. Hướng dẫn ở thư mục gốc dành cho bộ mã nguồn đầy đủ của nhóm.

| STT | Phương thức | Đường dẫn | Kết quả khi thành công |
| --- | --- | --- | --- |
| 01 | GET | `/api` | 200 · Trạng thái dịch vụ và thời gian |
| 02 | POST | `/api/auth/register` | 201 · Tạo tài khoản nhân viên |
| 03 | POST | `/api/auth/login` | 200 · Cấp access token và đặt cookie làm mới |
| 04 | GET | `/api/auth/me` | 200 · Hồ sơ của người đang đăng nhập |
| 05 | POST | `/api/auth/logout` | 204 · Xóa cookie và thu hồi phiên làm mới hiện tại |

## Cài đặt

1. Dùng Node.js 24, bật MySQL trong XAMPP và tạo cơ sở dữ liệu MariaDB trống tên `securedocs_hieu_test`. Dùng bộ ký tự `utf8mb4` và đối chiếu `utf8mb4_bin`. Nhập [schema.sql](schema.sql) một lần vào cơ sở dữ liệu này. Tài khoản chạy API cần quyền SELECT và INSERT trên ba bảng cùng quyền DELETE trên `refreshsessions`.
2. Chạy `npm ci`. Sao chép `.env.example` thành `.env`, điền tài khoản và mật khẩu MariaDB. Tạo hai khóa JWT khác nhau bằng cách chạy lệnh dưới đây hai lần rồi điền lần lượt vào `JWT_ACCESS_SECRET` và `JWT_REFRESH_SECRET`. Giữ tệp `.env` trên máy.

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

3. Chạy `npm test` để biên dịch và chạy 17 ca HTTP trên cơ sở dữ liệu thử có tên kết thúc bằng `_test`. Mỗi lượt tạo một tài khoản ngẫu nhiên, giữ lại tài khoản và nhật ký kiểm thử. Dùng cơ sở dữ liệu riêng cho mục đích này.
4. Chạy `npm start` và mở [trang trạng thái](http://127.0.0.1:3001/api). API chỉ lắng nghe trên `127.0.0.1`.

## Kiểm tra hai API cuối

Có thể nhập [bộ yêu cầu Postman](Hieu.postman_collection.json) và chạy một vòng trong Collection Runner với cookie được bật. Bộ yêu cầu tự tạo tài khoản thử và kiểm tra thêm trường hợp thiếu access token.

Để kiểm tra thủ công, đăng ký với ba trường JSON `name`, `email`, `password`, sau đó đăng nhập với `email` và `password`. Giữ cookie và access token mà máy chủ trả về.

- Gửi `GET /api/auth/me` với tiêu đề `Authorization: Bearer <accessToken>`. Phản hồi chứa `user` với mã, tên, email, vai trò và phòng ban. Thiếu token, token sai hoặc hết hạn đều trả 401.
- Gửi `POST /api/auth/logout` với cookie `securedocs_refresh` của lần đăng nhập. Phản hồi 204 có phần thân trống. Gửi lại yêu cầu khi không còn cookie vẫn trả 204. Những phiên khác được giữ nguyên.
- Sau khi đăng xuất, ứng dụng khách cần xóa access token. Giống backend của nhóm, JWT đã cấp có thể dùng đến khi hết hạn, mặc định 15 phút.
