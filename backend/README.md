# Backend

API và worker của web đặt sân bóng. Nghiệp vụ và thiết kế nằm ở [../docs](../docs).

## Chạy bằng Docker

```
docker compose up --build
```

Không cần khóa thật nào. API ở <http://localhost:3000>, tài liệu API ở `/docs`, kiểm tra tình trạng ở `/health`. Postgres mở ở cổng 5433 và Redis ở cổng 6380 để không đụng dịch vụ khác trên máy.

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

## Kiểm tra trước khi commit

```
docker compose up -d --wait postgres redis
npm run check
```

`check` chạy song song kiểm tra kiểu, lint, định dạng, tìm code thừa (knip) và toàn bộ test. Test tích hợp dùng cơ sở dữ liệu riêng `football_test`, tự tạo và tự chạy migration.

Trên Windows, nếu Vitest báo `Cannot read properties of undefined (reading 'config')` thì terminal đang ở ổ đĩa viết thường (`d:\`). Chuyển sang `D:\` rồi chạy lại.
