# Backend Architecture

Kiến trúc backend của Football_Community_VN. Nghiệp vụ nằm ở [project-requirements-and-rules.md](project-requirements-and-rules.md), bối cảnh ở [project-context.md](project-context.md). Chi tiết gốc ở [04-ky-thuat.md](04-ky-thuat.md).

> [!NOTE]
> Mỗi mục ghi rõ **[Đã có]** (đã thấy trong code `backend/src` ở nhánh `dev`) hay **[Kế hoạch]** (theo tài liệu thiết kế, chưa có code).

---

## 1. Công nghệ

| Lớp | Công nghệ | Dùng để làm gì |
| --- | --- | --- |
| Runtime | Node.js 24, TypeScript 6 strict, ESM (`"type": "module"`) | Chạy và viết toàn bộ backend; kiểu chặt bắt lỗi tiền, thời gian |
| Framework | NestJS 12 (`@nestjs/common`, `core`, `platform-express`, `jwt`, `swagger`) | Chia module, guard, pipe, filter; dùng chung cho API, WebSocket, worker |
| Cơ sở dữ liệu | PostgreSQL 18, Prisma 7 (`@prisma/adapter-pg`) | Lưu mọi dữ liệu thật; chặn trùng giờ bằng ràng buộc `EXCLUDE` |
| Cache và hàng đợi | Redis 8, `ioredis` | Hiện: OTP, đếm gửi OTP, khóa đăng nhập. Sau: BullMQ, Socket.IO adapter |
| Kiểm tra dữ liệu | `class-validator`, `class-transformer` (API), `zod` (biến môi trường) | Kiểm tra dữ liệu vào, khai báo một lần dùng cho cả Swagger |
| Bảo mật | `argon2` (Argon2id), JWT | Băm mật khẩu, access token |
| Tài liệu API | Swagger tại `/docs`, OpenAPI tại `/docs-json` | Frontend đọc và gọi thử |
| Kiểm thử | Vitest, Supertest | Test đơn vị và tích hợp trên Postgres, Redis thật |
| Chất lượng | ESLint, Prettier, knip, `concurrently` | Gộp trong `npm run check` |
| Đóng gói | Docker, Docker Compose | Chạy cả hệ thống một lệnh |
| CI | GitHub Actions | Chạy kiểm tra mỗi lần push |
| Sẽ thêm | BullMQ, `@payos/node` v2, Socket.IO, Web Push (VAPID) | Job nền, thanh toán, thời gian thực, thông báo đẩy |

---

## 2. Tổng quan kiến trúc

Một codebase, một image Docker, **hai tiến trình**:

| Tiến trình | Entry | Việc |
| --- | --- | --- |
| `api` | `main.api.ts` | HTTP và WebSocket |
| `worker` | `main.worker.ts` | Job BullMQ, không mở cổng ra ngoài |

```mermaid
flowchart TB
    FE[Frontend / Swagger] -->|HTTP /api/v1| API
    FE -->|WebSocket| API
    PAYOS[payOS] -->|Webhook| API
    API --> PG[(PostgreSQL / Neon)]
    API --> RD[(Redis)]
    API --> INT[Integrations: maps, sms, storage, payos]
    RD --> WK[Worker BullMQ]
    WK --> PG
    WK --> INT
```

### 2.1 Phân tầng module [Đã có]

- `CoreModule` ([core.module.ts](../backend/src/core.module.ts)): hạ tầng dùng chung cho api và worker, gồm `ConfigModule`, `DatabaseModule`, `RedisModule`.
- `ApiModule` ([api.module.ts](../backend/src/api.module.ts)): `CoreModule`, `IntegrationsModule`, `AuditModule`, `SystemConfigModule`, `AuthModule`, `UsersModule`, `AdminModule`, `VenuesModule`, `SearchModule`, `BookingsModule`; controller `HealthController`, `AreasController`.
- Worker ([main.worker.ts](../backend/src/main.worker.ts)) hiện chỉ dựng `CoreModule`; job đăng ký từ bước 5.

### 2.2 Thiết lập HTTP [Đã có]
[api.setup.ts](../backend/src/api.setup.ts) dùng chung cho server thật và test tích hợp:

- `trust proxy` theo `TRUST_PROXY_HOPS` để lấy đúng IP.
- Phục vụ file tĩnh từ `UPLOAD_DIR` ở `LOCAL_FILES_PATH`, thêm `X-Content-Type-Options: nosniff`.
- Tiền tố toàn cục `api/v1` (trừ `health`).
- CORS cho `FRONTEND_URL`, bật `credentials`.
- Validation pipe toàn cục, filter lỗi toàn cục (`AllExceptionsFilter`) trả `{ code, message, details }`.
- Swagger với Bearer auth, giữ token sau khi tải lại trang.

---

## 3. Cấu trúc thư mục

```
backend/
  Dockerfile, docker-compose.yml, .env.example
  prisma/
    schema.prisma
    migrations/            init, accounts, venues, schedule, user_email
  prisma.config.ts
  src/
    main.api.ts            điểm vào API
    main.worker.ts         điểm vào worker
    api.module.ts, api.setup.ts, core.module.ts
    seed-admin.ts, seed-sample.ts, sample-data.ts
    common/
      auth/                decorators vai trò, người dùng hiện tại
      crypto/              encryption.service (mã hóa số tài khoản)
      errors/              app.exception, all-exceptions.filter
      files/               image-upload
      pagination/          pagination, filters
      time/                clock
      validation/          field.decorators, validation.pipe
    config/                env.ts (zod), config.module
    database/              prisma.service, prisma-errors, database.module
    redis/                 redis.service, redis.module
    health/                health.controller
    integrations/
      maps/                maps.client, google-maps.client, fake-maps.client
      sms/                 sms.sender, fake-sms.sender
      storage/             file.storage, local-file.storage
    modules/
      auth/  users/  admin/  areas/  venues/  search/
      bookings/  occupancies/  audit/  system-config/
  test/
    unit/                  env, google-maps, pricing, schedule
    integration/           auth, errors, infrastructure, owner-bookings,
                           owner-requests, profile, sample-data, schedule, venues
```

---

## 4. Các module

### 4.1 Đã có

| Module | Trách nhiệm | File chính |
| --- | --- | --- |
| `auth` | Đăng ký, OTP, đăng nhập, phiên, đổi và đặt lại mật khẩu | `auth.controller`, `auth.service`, `otp.service`, `sessions.service`, `auth.guard`, `auth.dto` |
| `users` | Hồ sơ, xóa tài khoản, yêu cầu làm chủ sân, băm mật khẩu | `me.controller`, `users.service`, `owner-requests.service`, `password.ts` |
| `admin` | Duyệt và từ chối yêu cầu làm chủ sân | `admin-owner-requests.controller` |
| `areas` | Danh sách tỉnh thành, khu vực, phường xã | `areas.controller` |
| `venues` | Cụm sân, sân con, sân ghép, giá, giờ mở cửa, cọc | `owner-venue.controller`, `venue-editor.service`, `venue-reader.service`, `pitches.service`, `prices.service`, `deposit-settings.service`, `pricing.ts`, `schedule.ts`, `completeness.ts`, `distance.ts` |
| `search` | Tìm sân, xem chi tiết, giờ trống | `venues.controller`, `search.service`, `search.dto` |
| `bookings` | Lịch chủ sân, danh sách lượt đặt, khách ngoài, khóa giờ, hủy | `owner-schedule.controller`, `bookings.service`, `bookings.dto` |
| `occupancies` | Giữ và nhả giờ trên sân vật lý (chống trùng giờ) | `occupancies.service` |
| `audit` | Nhật ký thay đổi | `audit.service` |
| `system-config` | Tham số nghiệp vụ trong bảng `system_configs` | `system-config.service` |

### 4.2 Kế hoạch

| Module | Trách nhiệm | Bước |
| --- | --- | --- |
| `payments` | Tạo QR, webhook, hoàn cọc, chuyển cọc, đối soát | 5, 6 |
| `revenue` | Doanh thu | 9 |
| `complaints` | Khiếu nại | 9 |
| `teams` | Đội, thành viên, lời mời | 8 |
| `chat` | Phòng, tin nhắn | 8 |
| `notifications` | Thông báo web, push, SMS | 7 |

### 4.3 Quy tắc phụ thuộc giữa module
- Module **không đọc bảng của module khác**, chỉ gọi qua service.
- Ngoại lệ: `revenue` đọc trực tiếp để thống kê; `search` đọc trực tiếp để lọc, sắp xếp, phân trang trong một truy vấn (PC-01).
- Mọi dịch vụ ngoài đi qua `integrations/` với **interface** và **bản giả lập**, chọn bằng biến môi trường.

---

## 5. Lớp tích hợp [Đã có, trừ payOS]

| Tích hợp | Interface | Bản thật | Bản giả lập | Chọn bằng |
| --- | --- | --- | --- | --- |
| Maps | `maps.client` | `google-maps.client` | `fake-maps.client` | `MAPS_PROVIDER` |
| SMS | `sms.sender` | chưa chọn nhà cung cấp | `fake-sms.sender` (ghi vào Redis `fake-sms:<số>`) | `SMS_PROVIDER` |
| Storage | `file.storage` | chưa chọn | `local-file.storage` (ổ đĩa) | `STORAGE_PROVIDER` |
| payOS [Kế hoạch] | interface thanh toán | `@payos/node` v2 | giả lập: đủ, thiếu, thừa, trễ, webhook lặp, chi thành công, thất bại, treo | `PAYMENT_PROVIDER` |

Lợi ích: `docker compose up` chạy được trên máy cá nhân không cần khóa thật; test không bao giờ gọi dịch vụ thật.

---

## 6. Cơ sở dữ liệu

### 6.1 Quy ước
- Tiền: số nguyên VND. Thời gian: `timestamptz`. Khóa chính: UUID (riêng mã gửi payOS là số nguyên từ sequence).
- Migration bằng Prisma; SQL tay cho ràng buộc chống trùng giờ.
- Mọi lần chuyển trạng thái đi qua một hàm duy nhất, khóa dòng bằng `FOR UPDATE` và ghi nhật ký.

### 6.2 Các bảng

| Nhóm | Bảng | Cột chính |
| --- | --- | --- |
| Tài khoản | `users` | phone (duy nhất), email (duy nhất, chỉ mẫu), password_hash, role (`USER`, `OWNER`, `ADMIN`), name, avatar_key, area_id, preferred_position, status, terms_accepted_at, data_consent_at; xóa tài khoản giữ dòng, xóa dữ liệu cá nhân |
| | `refresh_tokens` | user_id, family_id, token_hash, expires_at, revoked_at |
| | `owner_requests` | user_id, venue_name, address, google_place_id, maps_status, phone_verified_at, verify_note, status |
| Danh mục | `provinces`, `wards`, `areas` | 168 phường xã của TP.HCM chia vào 38 khu vực |
| | `holidays` | date, name (đã có 2027, thêm mỗi năm bằng migration) |
| | `system_configs` | key, value |
| Sân | `venues` | owner_id (duy nhất), business_name, contact_phone, name, address, ward_id, lat, lng, google_place_id, amenities, allowed_durations, is_visible |
| | `venue_hours` | venue_id, weekday, open_minute, close_minute (qua nửa đêm thì lớn hơn 1440) |
| | `venue_images` | venue_id, storage_key (ảnh đầu là đại diện) |
| | `venue_deposit_settings` | deposit_percent, cancel_before_hours, bank_bin, bank_account_number (mã hóa), bank_account_name |
| | `pitches`, `pitch_components` | venue_id, name, type (5, 7, 11), status, is_combined; sân ghép và thành phần |
| | `price_rules` | venue_id, pitch_type, day (thứ hoặc HOLIDAY), start_minute, end_minute, price_per_hour |
| Đặt sân | `bookings` | code, pitch_id, source (`WEB`, `WALK_IN`), user_id, team_id, customer_name, customer_phone, start_at, end_at, status, total_amount, deposit_amount, cancel_deadline, hold_expires_at, cash_collected, cancel_reason, lookup_token_hash |
| | `occupancies` | unit_pitch_id, pitch_id, during (`tstzrange`), booking_id hoặc block_id, active |
| | `pitch_blocks` | pitch_id, start_at, end_at, reason |
| Tiền [Kế hoạch] | `payment_requests` | booking_id, order_code (duy nhất), payment_link_id, amount, status, expires_at |
| | `payment_transactions` | provider_reference (duy nhất), order_code, amount, paid_at, raw_payload, match_status |
| | `deposits` | booking_id (duy nhất), amount, status, review_reason |
| | `payouts`, `payout_items` | kind (`REFUND`, `OWNER_PAYOUT`), reference_id, idempotency_key (duy nhất), amount, bank, provider_payout_id, status, attempt, error; `tax_amount` mặc định 0 |
| Khác [Kế hoạch] | `complaints`, `complaint_messages` | booking_id, category, assignee, status, resolution |
| | `teams`, `team_members`, `team_invites` | theo DB-01 đến DB-09 |
| | `chat_rooms`, `chat_messages`, `chat_reads` | `client_message_id` duy nhất trong phòng |
| | `notifications`, `push_subscriptions` | user_id, type, payload, read_at |
| | `audit_logs` | actor_id, action, entity, entity_id, before, after, reason |

### 6.3 Chống trùng giờ (QT-01)

Bảo đảm ở cơ sở dữ liệu. Mỗi lượt đặt hoặc giờ khóa ghi một dòng `occupancies` **cho từng sân vật lý**. Sân 7 ghép từ hai sân 5 thì ghi hai dòng, nên sân ghép và sân thành phần tự khóa lẫn nhau.

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE occupancies
  ADD CONSTRAINT occupancies_no_overlap
  EXCLUDE USING gist (unit_pitch_id WITH =, during WITH &&)
  WHERE (active);
```

Khoảng thời gian dạng `[start, end)` để 18:00 đến 19:00 không trùng 19:00 đến 20:00.

Luồng khi bấm Đặt sân (một transaction):
1. Nhả các lượt Chờ cọc đã quá `hold_expires_at` của cụm sân.
2. Lấy sân con đúng loại, ưu tiên sân không làm khóa thêm sân khác.
3. Ghi `bookings` và `occupancies` bằng `INSERT ... ON CONFLICT DO NOTHING`; ghi được ít dòng hơn số sân vật lý là trùng, bỏ các dòng vừa ghi và thử sân khác.
4. Hết sân trả `SLOT_UNAVAILABLE` kèm giờ gợi ý.
5. Commit xong mới gọi payOS tạo QR; lỗi thì nhả chỗ.

`POST /bookings` nhận header `Idempotency-Key`: gửi lại cùng khóa trả đúng lượt đặt đã tạo.

### 6.4 Kết nối Neon
- Ứng dụng dùng `DATABASE_URL` (có pooler); migration dùng `DIRECT_URL`.
- Qua pooler không dùng `LISTEN/NOTIFY`, `SET` theo phiên, advisory lock theo phiên; cần khóa dùng `SELECT ... FOR UPDATE`.
- Tự kết nối lại khi Neon bảo trì; chỉ retry thao tác an toàn khi lặp.
- Nhánh Neon riêng cho staging và production.

---

## 7. Xác thực và phân quyền [Đã có]

- Mật khẩu: Argon2id.
- Access token JWT sống 15 phút. Refresh token sống 30 ngày, **dùng một lần**, đổi mới mỗi lần; dùng lại token cũ thì hủy cả `family_id`. Đổi hoặc đặt lại mật khẩu thì hủy mọi phiên. Mọi thao tác gia hạn hay hủy phiên khóa dòng `users` bằng `FOR UPDATE`.
- OTP: 6 số, sống 5 phút, lưu **băm** trong Redis, sai 5 lần thì hủy; giới hạn theo số (60 giây, 5 lần/giờ) và theo IP (30 lần/giờ).
- Khóa đăng nhập: sai 5 lần khóa 15 phút (đếm chung số điện thoại và email).
- Phân quyền hai lớp: kiểm tra vai trò (`auth.decorators`), rồi kiểm tra bản ghi có thuộc người gọi không. Truy cập dữ liệu người khác trả 403 và ghi nhật ký.
- Guest tra cứu bằng `lookup_token` ngẫu nhiên ≥ 128 bit, chỉ lưu bản băm [Kế hoạch].
- Số tài khoản ngân hàng mã hóa bằng `DATA_ENCRYPTION_KEY` (`encryption.service`), hiển thị 4 số cuối.
- Admin đầu tiên chỉ tạo bằng `seed:admin`; `seed:sample` chỉ chạy khi `NODE_ENV=development`.

---

## 8. Xử lý lỗi, kiểm tra dữ liệu, danh sách

### 8.1 Lỗi [Đã có]
- `AppException` mang `code` cố định (tiếng Anh) và `message` (tiếng Việt).
- `AllExceptionsFilter` chuẩn hóa mọi lỗi thành `{ code, message, details }`. Lỗi lạ trả `INTERNAL_ERROR`.
- Lỗi Prisma được dịch ở `prisma-errors.ts`.

### 8.2 Kiểm tra dữ liệu [Đã có]
- `createValidationPipe`: từ chối thiếu, sai kiểu và **thuộc tính thừa**.
- `field.decorators`: decorator dùng lại (số điện thoại VN, thời gian ISO có múi giờ bước 30 phút, chữ không NUL...).
- Biến môi trường kiểm tra bằng zod lúc khởi động; thiếu thì dừng ngay.

### 8.3 Phân trang, sắp xếp, lọc [Đã có]
Mọi danh sách dài dùng chung: `page` (1 đến 100.000, mặc định 1), `pageSize` (1 đến 100, mặc định 20), `sortBy`, `sortOrder` (mặc định `asc`). Trả `{ items, total, page, pageSize, totalPages }`; trang vượt quá thì `items` rỗng, `total` vẫn đúng.

| API | `sortBy` | Mặc định |
| --- | --- | --- |
| `GET /owner/bookings` | `startAt`, `createdAt`, `totalAmount` | `startAt` |
| `GET /venues` | `distance`, `name`, `price` | `distance` nếu có vị trí, không thì `name` |
| `GET /admin/owner-requests` | `createdAt`, `status` | `createdAt` |

Bộ lọc: `q` (khớp một phần, không phân biệt hoa thường), `status` và `source` chọn nhiều giá trị (`BOOKED,CANCELLED`), `from` và `to` là ngày giờ Việt Nam (`2027-01-31`, gồm cả hai đầu). Danh sách ngắn (khu vực, sân con, bảng giá, giờ trống, lịch ngày hoặc tuần) không chia trang. Chat dùng lấy tiếp theo tin cuối thay vì số trang.

---

## 9. Danh sách API

Tiền tố `/api/v1`. G = guest, U = người dùng, O = chủ sân, A = Admin.

| Đường dẫn | Ai | Yêu cầu | Tình trạng |
| --- | --- | --- | --- |
| `POST /auth/otp`, `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/password/reset`, `/auth/password/change` | G, U, O, A | TK-01, TK-02 | Đã có |
| `GET /me`; `PATCH, DELETE /me`; `PUT /me/avatar` | U, O, A | TK-04, TK-05 | Đã có |
| `POST, GET /me/owner-request` | U, O | TK-06 | Đã có |
| `GET /areas`, `GET /venues`, `GET /venues/{id}`, `GET /venues/{id}/availability` | G, U | SB-01 đến SB-05 | Đã có |
| `/owner/venue` (+ `/hours`, `/images`, `/visibility`), `/owner/pitches`, `/owner/prices`, `/owner/deposit-settings` | O | CS-01 đến CS-05, CS-11 | Đã có |
| `GET /owner/bookings` | O | CS-12 | Đã có |
| `GET /owner/calendar`, `POST /owner/walk-ins`, `/owner/blocks` | O | CS-06 đến CS-08 | Đã có |
| `GET, POST /admin/owner-requests...` (`approve`, `reject`) | A | AD-01 | Đã có |
| `GET /health` | Nội bộ | Postgres và Redis | Đã có |
| `POST /bookings/quote`, `POST /bookings` | G, U | SB-06 | Bước 5 |
| `GET /bookings/{id}`, `GET /me/bookings` | G, U | SB-07, SB-08 | Bước 5, 6 |
| `POST /bookings/lookup` | G | SB-10 | Bước 7 |
| `POST /bookings/{id}/cancel`, `/refund-account` | G, U | QT-31 | Bước 6 |
| `POST, GET /bookings/{id}/complaints` | G, U | SB-11 | Bước 9 |
| `POST /owner/bookings/{id}/move`, `/cancel`, `/complete`, `/no-show` | O | DS-05 đến DS-07 | Hủy đã có; còn lại sau |
| `GET /owner/deposits`, `GET /owner/revenue` | O | DS-09, DT | Bước 6, 9 |
| `GET /owner/complaints`, `POST .../reply`, `/resolve` | O | DS-10 | Bước 9 |
| `GET /admin/payment-issues`, `POST .../match`, `/refund`, `/release` | A | AD-05 | Bước 6 |
| `GET /admin/payout-balance` | A | AD-06 | Bước 6 |
| `/teams`, `/teams/{id}/members`, `/invites`, `/transfer` | U | DB | Bước 8 |
| `GET /chat/rooms`, `GET /chat/rooms/{id}/messages` | U, O | CH | Bước 8 |
| `GET /notifications`, `POST /notifications/read`, `POST /push-subscriptions` | U, O | TB | Bước 7 |
| `POST /webhooks/payos` | payOS | QT-15, QT-16 | Bước 5 |

---

## 10. Thanh toán payOS [Kế hoạch, bước 5, 6, 10]

Địa chỉ `https://api-merchant.payos.vn`. Hai kênh riêng (thu, chi), mỗi kênh một bộ khóa.

### 10.1 Ba điểm cần biết
1. Tiền chi lấy từ ví Bảo Kim liên kết payOS, phải nạp trước; web theo dõi số dư và báo Admin.
2. Tài liệu không nêu môi trường thử; code dùng bản giả lập, trước ra mắt thử bằng tiền thật số nhỏ.
3. Không có webhook cho lệnh chi; phải hỏi lại trạng thái định kỳ.

### 10.2 Thu cọc
1. `POST /v2/payment-requests` với `orderCode`, `amount`, `description` (≤ 9 ký tự), `returnUrl`, `cancelUrl`, `expiredAt` = lúc hết giữ chỗ.
2. Trả QR và thời điểm hết hạn cho frontend.
3. payOS gọi `POST /webhooks/payos`; xác thực chữ ký bằng `payos.webhooks.verify`, sai thì trả 400 và không ghi gì.
4. Ghi `payment_transactions` (trùng reference thì bỏ qua), đưa vào hàng đợi, trả 200 ngay. `orderCode` lạ cũng trả 200 và vào danh sách tiền lệch.
5. Job cộng tổng tiền đã nhận rồi xử lý theo bảng.
6. Hết giữ chỗ: hủy link bằng `POST /v2/payment-requests/{id}/cancel`, trước đó hỏi lại payOS một lần.

| Tiền nhận | Xử lý |
| --- | --- |
| Đúng | `BOOKED`, cọc `HOLDING` |
| Thiếu | Báo số thiếu; hết giờ vẫn thiếu thì hoàn |
| Thừa | Giữ `PENDING_DEPOSIT`, báo ngay, hoàn 100%; còn giờ thì tạo `payment_requests` mới với `order_code` mới |
| Chuyển thêm khi đã `BOOKED` | Hoàn khoản thêm, lượt đặt giữ nguyên |
| Về trễ, đúng, giờ còn trống | Ghi lại `occupancies`, `BOOKED` |
| Về trễ, giờ đã có người | Hoàn 100% |

Chỉ tạo `deposits` khi nhận đúng số tiền. Máy chủ luôn kiểm tra số tiền (chưa xác nhận payOS có tự từ chối giao dịch sai tiền, EC-15).

### 10.3 Hoàn và chuyển cọc
1. Ghi `payouts` với `reference_id` và `idempotency_key` **trước**, commit, rồi job mới gọi `POST /v1/payouts`; gọi lại dùng đúng hai giá trị cũ.
2. Lỗi mạng hoặc quá thời gian thì tra bằng `referenceId` trước khi gửi lại. Không bao giờ tạo lệnh mới khi chưa biết kết quả lệnh cũ.
3. Hỏi trạng thái định kỳ; chỉ ghi `REFUNDED` hoặc `PAID_OUT` khi `SUCCEEDED`.
4. `FAILED`, `CANCELLED`, `REVERSED`: báo kiểm tra tài khoản, tạo lần thử mới với `reference_id` mới. `ON_HOLD` hoặc lỗi quá 3 lần: `UNDER_REVIEW`.
5. Chuyển cho chủ sân gộp theo ngày, một lệnh mỗi chủ sân, chi tiết ở `payout_items`.
6. Trước mỗi đợt kiểm tra `GET /v1/payouts-account/balance`; thiếu thì hoàn khách trước, báo Admin.

---

## 11. Job chạy nền [Kế hoạch, bước 5 trở đi]

| Job | Khi nào | Việc |
| --- | --- | --- |
| `booking.expire` | Đúng lúc hết giữ chỗ | Hỏi lại payOS, nhả chỗ, báo khách |
| `payment.process` | Khi có webhook | Đối chiếu tiền, đổi trạng thái |
| `payout.send`, `payout.poll` | Khi có lệnh; hỏi lại với khoảng cách tăng dần | Gửi lệnh chi, cập nhật kết quả |
| `payout.owner-daily` | 09:00 ngày làm việc | Gộp cọc trận đã xong, tạo lệnh chuyển |
| `payment.reconcile` | 02:00 hằng ngày | So với payOS, khoản lệch thành `UNDER_REVIEW` |
| `booking.auto-complete` | 2 giờ sau giờ kết thúc | Chuyển Hoàn tất nếu chủ sân chưa ghi |
| `booking.remind` | Trước 24 giờ và 2 giờ | Nhắc lịch (TB-08) |
| `complaint.remind` | 24 giờ chưa trả lời | Nhắc (TB-17) |
| `notification.send` | Khi có sự kiện | Gửi push, SMS |

Nguyên tắc: job **idempotent** (chạy lại không đổi kết quả). Trạng thái thật nằm ở Postgres; mất Redis thì job quét mỗi phút tạo lại việc thiếu. Redis đặt `maxmemory-policy noeviction` và bật AOF.

---

## 12. WebSocket [Kế hoạch, bước 7, 8]

Kết nối bằng access token. Quyền kiểm tra mỗi lần vào phòng; mất quyền thì đưa ra khỏi phòng ngay. Guest theo dõi thanh toán bằng `lookup_token`. Socket.IO đồng bộ qua Redis.

| Phòng | Sự kiện | Người nhận |
| --- | --- | --- |
| `booking:{id}` | `booking.updated`, `payment.updated` | Người đặt |
| `venue:{id}` | `calendar.changed`, `complaint.created` | Chủ sân |
| `chat:{roomId}` | `message.created`, `message.read` | Thành viên phòng |
| `user:{id}` | `notification.created` | Chủ tài khoản |

Gửi tin: sự kiện `message.send` kèm `clientMessageId`. Kết nối lại thì frontend gọi API lấy tin sau tin cuối. **WebSocket chỉ báo có thay đổi; dữ liệu đúng luôn lấy từ API.**

---

## 13. Cấu hình và triển khai

### 13.1 Biến môi trường (kiểm tra bằng zod)

| Nhóm | Biến |
| --- | --- |
| Chung | `NODE_ENV`, `PORT=3000`, `APP_PUBLIC_URL`, `FRONTEND_URL`, `TRUST_PROXY_HOPS` |
| Cơ sở dữ liệu | `DATABASE_URL` (Neon, pooler), `DIRECT_URL` (migration), `REDIS_URL` |
| Bí mật | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `DATA_ENCRYPTION_KEY` |
| payOS | `PAYMENT_PROVIDER` (`fake` hoặc `payos`), `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `PAYOS_PAYOUT_CLIENT_ID`, `PAYOS_PAYOUT_API_KEY`, `PAYOS_PAYOUT_CHECKSUM_KEY` |
| Dịch vụ khác | `MAPS_PROVIDER`, `GOOGLE_MAPS_API_KEY`, `SMS_PROVIDER`, `STORAGE_PROVIDER`, `UPLOAD_DIR` |
| Push | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` |

### 13.2 Docker

Dockerfile nhiều bước, chạy bằng user không phải root.

| Dịch vụ Compose | Máy cá nhân | Production |
| --- | --- | --- |
| `api`, `worker` | Có | Có |
| `redis` | Có | Có, bật AOF, không mở cổng ngoài |
| `postgres` | Có (cổng 5433) | Không, dùng Neon |
| `migrate` | Chạy một lần | Chạy một lần trước khi cập nhật `api` |

### 13.3 Lệnh npm

| Lệnh | Việc |
| --- | --- |
| `generate` | `prisma generate` |
| `build` | `tsc -p tsconfig.build.json` |
| `start:api`, `start:worker` | Chạy tiến trình đã build |
| `seed:admin`, `seed:sample` | Tạo Admin, nạp dữ liệu mẫu |
| `migrate:dev`, `migrate:deploy` | Migration |
| `typecheck`, `lint`, `format:check`, `deadcode` | Kiểm tra chất lượng |
| `test`, `test:unit`, `test:integration` | Vitest |
| `check` | Chạy song song tất cả kiểm tra |

---

## 14. Kiểm thử và chất lượng

- Test tích hợp chạy trên Postgres và Redis **thật** trong Docker (database riêng `football_test`, tự tạo và migrate); không giả lập cơ sở dữ liệu.
- Bắt buộc có test: 100 yêu cầu đồng thời cho sân cuối (PC-03); sân ghép khóa sân thành phần; webhook lặp, sai chữ ký, thiếu, thừa, về trễ; hủy trước và sau mốc; lệnh chi quá thời gian không bị chuyển hai lần; ví chi thiếu tiền; chủ sân này không xem được dữ liệu chủ sân khác.
- Mỗi kịch bản nghiệm thu có ít nhất một test e2e.
- Windows: nếu Vitest báo `Cannot read properties of undefined (reading 'config')` thì chuyển terminal sang ổ `D:\` viết hoa.
- CI: `.github/workflows/backend.yml`.

---

## 15. Nhật ký và quan sát
- Log JSON (`ConsoleLogger({ json: true })`).
- Không ghi OTP, mật khẩu, khóa bí mật, số tài khoản đầy đủ.
- `audit_logs` ghi mọi thay đổi lượt đặt và tiền (PC-08).
- `GET /health` kiểm tra Postgres và Redis.
- Sao lưu hằng ngày, giữ 30 ngày.

---

## 16. Chưa quyết định
- Nhà cung cấp SMS và nơi lưu ảnh production (chọn trước bước 10).
- Nơi chạy Docker và Redis production.
- Cách khấu trừ thuế trên khoản chuyển cho chủ sân.
