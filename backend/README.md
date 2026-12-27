# Backend

API và worker của web đặt sân bóng. Nghiệp vụ và thiết kế nằm ở [../docs](../docs).

## Chạy bằng Docker

```
docker compose up --build
```

Không cần khóa thật nào. API ở <http://localhost:3000>, tài liệu API ở `/docs`, kiểm tra tình trạng ở `/health`. Postgres mở ở cổng 5433 và Redis ở cổng 6380 để không đụng dịch vụ khác trên máy.

Nếu trước đây đã chạy bản Postgres 17 thì Postgres 18 không đọc được dữ liệu cũ và sẽ không khởi động. Xóa database local rồi chạy lại lệnh trên (mất toàn bộ dữ liệu local):

```
docker compose down
docker volume rm football-community_postgres-data
```

## Đọc danh sách API

Mở <http://localhost:3000/docs> (Swagger). Muốn gọi thử API có ổ khóa: gọi `POST /api/v1/auth/login`, chép `accessToken`, bấm **Authorize** rồi dán vào. File OpenAPI nằm ở `/docs-json`.

## Chạy trực tiếp trên máy

Cần Node.js 24 và Docker.

```
npm ci
cp .env.example .env
docker compose up -d --wait postgres redis
npm run generate
npm run migrate:deploy
npm run build
npm run start:api      # hoặc start:worker
```

## Tài khoản và dữ liệu mẫu

Nạp dữ liệu mẫu để làm giao diện hoặc thử API, chạy lại nhiều lần cũng không bị trùng:

```
docker compose exec api node dist/seed-sample.js
```

| Email             | Mật khẩu | Vai trò                                                                                                |
| ----------------- | -------- | ------------------------------------------------------------------------------------------------------ |
| `admin@gmail.com` | `123456` | Admin                                                                                                  |
| `owner@gmail.com` | `123456` | Chủ sân, có sẵn một cụm sân đang hiển thị, bảng giá, hai lượt khách ngoài và một giờ khóa vào ngày mai |
| `user@gmail.com`  | `123456` | Người dùng                                                                                             |

Đăng nhập bằng `POST /api/v1/auth/login` với `email` và `password`. Mật khẩu này ai cũng biết, nên lệnh chỉ chạy khi `NODE_ENV=development`.

## Tài khoản Admin và mã OTP khi chạy thử

Tạo tài khoản Admin (mật khẩu từ 12 ký tự), không có API cho việc này:

```
docker compose exec -e ADMIN_PHONE=0901234567 -e ADMIN_PASSWORD=<mật khẩu> api node dist/seed-admin.js
```

SMS giả lập không ghi mã OTP vào nhật ký. Đọc tin cuối cùng của một số điện thoại bằng:

```
docker compose exec redis redis-cli get fake-sms:+84901234567
```

## Kiểm tra trước khi commit

```
docker compose up -d --wait postgres redis
npm run check
```

`check` chạy song song kiểm tra kiểu, lint, định dạng, tìm code thừa (knip) và toàn bộ test. Test tích hợp dùng cơ sở dữ liệu riêng `football_test`, tự tạo và tự chạy migration.

Trên Windows, nếu Vitest báo `Cannot read properties of undefined (reading 'config')` thì terminal đang ở ổ đĩa viết thường (`d:\`). Chuyển sang `D:\` rồi chạy lại.
