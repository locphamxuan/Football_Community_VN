# Kỹ thuật backend

Tab này dành cho người code và Claude Code. Nghiệp vụ, mã yêu cầu (SB, DS, QT...) và kịch bản nghiệm thu nằm ở tab Bản cơ bản. Nếu hai tab khác nhau, nghiệp vụ theo tab Bản cơ bản, cách làm theo tab này. Frontend chưa khai báo, backend chỉ cung cấp API và WebSocket. Không làm gì thuộc tab Giai đoạn sau.

## Công nghệ

| Phần | Dùng gì | Trạng thái |
| --- | --- | --- |
| Backend | NestJS, TypeScript bật strict, Node.js bản LTS | Đã chốt |
| Cơ sở dữ liệu | PostgreSQL trên Neon; Postgres trong Docker khi chạy máy cá nhân và chạy test | Đã chốt |
| WebSocket | Socket.IO, dùng Redis để đồng bộ giữa nhiều tiến trình | Đã chốt Redis |
| Job chạy nền | BullMQ trên Redis | Đã chốt Redis, đề xuất BullMQ |
| Thanh toán | payOS, thư viện `@payos/node` bản 2 | Đã chốt |
| Đóng gói | Docker, Docker Compose | Đã chốt |
| ORM | Prisma, migration SQL viết tay cho ràng buộc chống trùng giờ | Đề xuất |
| Tài liệu API | OpenAPI sinh từ NestJS, tại `/docs` | Đề xuất |
| SMS, lưu ảnh | Viết qua interface, dùng bản giả lập trước | Chưa chọn nhà cung cấp |

## Kiến trúc

Một codebase, một image Docker, hai tiến trình:

- `api`: HTTP và WebSocket.
- `worker`: xử lý job BullMQ, không mở cổng ra ngoài.

```
src/
  main.api.ts
  main.worker.ts
  common/          guard, filter lỗi, phân trang, kiểu tiền và thời gian
  config/          đọc và kiểm tra biến môi trường, dừng ngay nếu thiếu
  database/        Prisma service, migration
  modules/
    auth/          đăng ký, OTP, đăng nhập, phiên
    users/         hồ sơ, xóa tài khoản
    admin/         cấp quyền, tiền lệch, số dư ví chi
    venues/        cụm sân, sân con, sân ghép, giá, giờ mở cửa, cọc
    occupancies/   giữ và nhả giờ trên sân vật lý
    search/        tìm sân, giờ trống
    bookings/      giữ chỗ, trạng thái, hủy, đổi sân, khách ngoài, khóa giờ
    payments/      tạo mã QR, webhook, hoàn cọc, chuyển cọc, đối soát
    revenue/       doanh thu
    complaints/    khiếu nại
    teams/         đội, thành viên
    chat/          phòng, tin nhắn
    notifications/ thông báo web, thông báo đẩy, SMS
  integrations/    payos, sms, maps, storage; mỗi loại có interface và bản giả lập
```

Module không đọc bảng của module khác, chỉ gọi qua service. Riêng `revenue` được đọc trực tiếp để thống kê, và `search` để lọc, sắp xếp, phân trang trong một câu truy vấn (PC-01).

## Quy ước chung

- **Tiền:** số nguyên VND, không dùng số thực.
- **Thời gian:** lưu `timestamptz`, tính theo giờ `Asia/Ho_Chi_Minh`, API trả ISO 8601.
- **Khóa chính:** UUID. Riêng mã gửi payOS là số nguyên lấy từ sequence.
- **Lỗi:** luôn trả `{ code, message, details }`; `code` cố định bằng tiếng Anh, `message` bằng tiếng Việt.
- **Quyền:** kiểm tra vai trò, rồi kiểm tra bản ghi có thuộc về người gọi không. Truy cập dữ liệu người khác trả 403 và ghi nhật ký.
- **Tham số nghiệp vụ:** 10 phút giữ chỗ, giới hạn cọc và mốc hủy để trong bảng `system_configs`, không viết cứng trong code.
- **Nhật ký:** không ghi OTP, mật khẩu, khóa bí mật hay số tài khoản đầy đủ.

## Cơ sở dữ liệu

| Bảng | Cột chính |
| --- | --- |
| `users` | phone (duy nhất), password\_hash, role (USER, OWNER, ADMIN), name, avatar\_key, area\_id, preferred\_position, status, terms\_accepted\_at, data\_consent\_at; xóa tài khoản thì giữ dòng, xóa dữ liệu cá nhân |
| `refresh_tokens` | user\_id, family\_id (một lần đăng nhập), token\_hash, expires\_at, revoked\_at |
| `owner_requests` | user\_id, venue\_name, address, google\_place\_id, maps\_status, phone\_verified\_at, verify\_note, status |
| `provinces`, `wards`, `areas` | danh mục hành chính; `areas` là khu vực theo tên quận, huyện quen dùng, gồm nhiều phường. Nạp sẵn 168 phường, xã, đặc khu của TP. Hồ Chí Minh theo Nghị quyết 1685/NQ-UBTVQH15, chia vào 38 khu vực; đơn vị ghép từ nhiều quận thì xếp theo phần lớn các phường cũ |
| `venues` | owner\_id (duy nhất), business\_name, contact\_phone, name, address, ward\_id, lat, lng, google\_place\_id, amenities, allowed\_durations (60, 90, 120), is\_visible |
| `venue_hours` | venue\_id, weekday, open\_minute, close\_minute: số phút từ 0 giờ của ngày mở cửa, qua nửa đêm thì close\_minute lớn hơn 1440 |
| `venue_images` | venue\_id, storage\_key; ảnh đầu tiên là ảnh đại diện |
| `venue_deposit_settings` | venue\_id, deposit\_percent, cancel\_before\_hours, bank\_bin, bank\_account\_number, bank\_account\_name |
| `pitches` | venue\_id, name, type (5, 7, 11), status, is\_combined |
| `pitch_components` | combined\_pitch\_id, component\_pitch\_id |
| `price_rules` | venue\_id, pitch\_type, day (thứ trong tuần hoặc HOLIDAY), start\_minute, end\_minute, price\_per\_hour; tính theo ngày dương lịch, giờ sau nửa đêm dùng giá của ngày hôm sau |
| `holidays` | date, name; danh sách lễ Việt Nam do hệ thống nạp sẵn, gồm cả ngày nghỉ bù. Đã có năm 2027; mỗi năm thêm bằng migration khi có lịch chính thức, trước ngày 01/12 |
| `bookings` | code, pitch\_id, source (WEB, WALK\_IN), user\_id, team\_id, customer\_name, customer\_phone, start\_at, end\_at, status, total\_amount, deposit\_amount, cancel\_deadline, hold\_expires\_at, cash\_collected, cancel\_reason, lookup\_token\_hash |
| `occupancies` | unit\_pitch\_id (sân vật lý), pitch\_id (sân được đặt hoặc khóa), during (tstzrange), booking\_id hoặc block\_id, active |
| `pitch_blocks` | pitch\_id, start\_at, end\_at, reason |
| `payment_requests` | booking\_id, order\_code (duy nhất), payment\_link\_id, amount, status, expires\_at |
| `payment_transactions` | provider\_reference (duy nhất), order\_code, amount, paid\_at, raw\_payload, match\_status |
| `deposits` | booking\_id (duy nhất), amount, status, review\_reason |
| `payouts` | kind (REFUND, OWNER\_PAYOUT), reference\_id (duy nhất), idempotency\_key (duy nhất), amount, bank\_bin, account\_number, provider\_payout\_id, status, attempt, error |
| `payout_items` | payout\_id, deposit\_id hoặc payment\_request\_id (tiền không được nhận làm cọc), amount |
| `complaints`, `complaint_messages` | booking\_id, category, assignee (OWNER, ADMIN), status, resolution; nội dung trả lời và ảnh |
| `teams`, `team_members`, `team_invites` | theo DB-01 đến DB-09 |
| `chat_rooms`, `chat_messages`, `chat_reads` | phòng gắn với đội hoặc lượt đặt; `client_message_id` duy nhất trong phòng để không gửi trùng |
| `notifications`, `push_subscriptions` | user\_id, type, payload, read\_at |
| `audit_logs` | actor\_id, action, entity, entity\_id, before, after, reason |
| `system_configs` | key, value |

### Chống trùng giờ

Quy tắc QT-01 phải được bảo đảm ở cơ sở dữ liệu, không chỉ trong code. Mỗi lượt đặt hoặc giờ khóa ghi một dòng `occupancies` cho từng sân vật lý. Sân 7 ghép từ hai sân 5 thì ghi hai dòng, nên sân ghép và sân thành phần tự khóa lẫn nhau.

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE occupancies
  ADD CONSTRAINT occupancies_no_overlap
  EXCLUDE USING gist (unit_pitch_id WITH =, during WITH &&)
  WHERE (active);
```

Khoảng thời gian dùng dạng `[start, end)`, để trận 18:00 đến 19:00 và trận 19:00 đến 20:00 không bị tính là trùng.

Các bước khi bấm Đặt sân, trong một transaction:

1. Nhả các lượt Chờ cọc đã quá `hold_expires_at` của cụm sân đó, phòng khi job chạy trễ.
2. Lấy danh sách sân con đúng loại, ưu tiên sân không làm khóa thêm sân khác.
3. Ghi `bookings` và `occupancies` bằng `INSERT ... ON CONFLICT DO NOTHING`. Ghi được ít dòng hơn số sân vật lý là trùng giờ: bỏ các dòng vừa ghi và thử sân tiếp theo. Cách này không làm hỏng transaction nên không cần savepoint.
4. Hết sân thì trả lỗi `SLOT_UNAVAILABLE` kèm các giờ trống gần nhất.
5. Sau khi commit mới gọi payOS tạo mã QR. Gọi lỗi thì nhả chỗ và báo khách thử lại.

### Kết nối Neon

- Ứng dụng dùng địa chỉ có pooler (`DATABASE_URL`). Migration dùng địa chỉ trực tiếp (`DIRECT_URL`).
- Qua pooler [không dùng được](https://neon.com/docs/connect/connection-pooling) `LISTEN/NOTIFY`, `SET` theo phiên và advisory lock theo phiên. Cần khóa thì dùng `SELECT ... FOR UPDATE` trong transaction.
- Kết nối có thể bị ngắt khi Neon bảo trì hoặc đổi cấu hình, nên phải tự kết nối lại và chỉ thử lại thao tác an toàn khi lặp.
- Tạo nhánh Neon riêng cho staging và production.

## Trạng thái

| Lượt đặt | Chuyển sang | Khi nào |
| --- | --- | --- |
| `PENDING_DEPOSIT` | `BOOKED` | Webhook báo nhận đúng số tiền cọc, hoặc hỏi lại payOS thấy đã đúng |
| `PENDING_DEPOSIT` | `EXPIRED` | Quá 10 phút chưa trả đúng số tiền cọc |
| `PENDING_DEPOSIT` | `CANCELLED` | Khách tự hủy khi chờ cọc; tiền về sau đó thì hoàn 100% |
| `EXPIRED` | `BOOKED` | Tiền về trễ và giờ đó vẫn trống |
| `BOOKED` | `CANCELLED` | Khách hủy hoặc chủ sân hủy |
| `BOOKED` | `COMPLETED` | Chủ sân ghi Hoàn tất, hoặc tự động sau 2 giờ |
| `BOOKED` | `NO_SHOW` | Chủ sân ghi Không đến |

| Tiền cọc | Ý nghĩa |
| --- | --- |
| `HOLDING` | Web đang giữ |
| `REFUND_WAITING_ACCOUNT` | Được hoàn, đang chờ khách nhập tài khoản nhận |
| `REFUND_PENDING`, `REFUNDED` | Đang hoàn, đã hoàn xong |
| `PAYOUT_PENDING`, `PAID_OUT` | Đang chuyển, đã chuyển cho chủ sân |
| `UNDER_REVIEW` | Tạm giữ để Admin xử lý (QT-36) |

Mọi lần chuyển trạng thái đi qua một hàm duy nhất, khóa dòng bằng `FOR UPDATE` và ghi nhật ký. Mỗi khoản cọc chỉ kết thúc ở một trong hai nơi: `REFUNDED` hoặc `PAID_OUT`.

## Tích hợp payOS

Địa chỉ API là `https://api-merchant.payos.vn`, theo [tài liệu payOS](https://payos.vn/docs/api/). Cần hai kênh riêng, mỗi kênh một bộ khóa: kênh thanh toán để thu cọc và kênh chi để hoàn, chuyển cọc.

### Ba điểm phải biết trước

1. **Tiền thu và tiền chi nằm ở hai nơi.** Tiền chi được lấy từ [ví Bảo Kim liên kết với payOS](https://payos.vn/dang-ky-dich-vu-chi-ho/), phải nạp trước. Ví thiếu tiền thì không hoàn hay chuyển cọc được, nên web phải theo dõi số dư và báo Admin nạp thêm.
2. **Tài liệu API không nêu môi trường thử.** Khi code dùng bản giả lập payOS. Trước khi ra mắt thử bằng tiền của chính đội dự án, số tiền nhỏ.
3. **Tài liệu không mô tả webhook cho lệnh chi.** Phải tự hỏi lại trạng thái theo định kỳ.

### Thu cọc

1. Tạo link bằng `POST /v2/payment-requests` với `orderCode`, `amount`, `description`, `returnUrl`, `cancelUrl`, `expiredAt` bằng lúc hết giữ chỗ. `description` không quá 9 ký tự.
2. Trả mã QR và thời điểm hết hạn cho frontend.
3. payOS gọi `POST /webhooks/payos`. Kiểm tra chữ ký bằng `payos.webhooks.verify`; sai chữ ký thì trả 400 và không ghi gì.
4. Ghi `payment_transactions`, trùng `reference` thì bỏ qua (QT-16). Ghi xong đưa vào hàng đợi rồi trả 200 ngay. Mã `orderCode` lạ cũng trả 200 và đưa vào danh sách tiền lệch, trừ dữ liệu mẫu payOS gửi khi đăng ký webhook.
5. Job cộng tổng tiền đã nhận của lượt đặt, rồi xử lý theo bảng dưới.
6. Khi hết giờ giữ chỗ, hủy link bằng `POST /v2/payment-requests/{id}/cancel`. Trước khi nhả chỗ, hỏi lại payOS một lần để tránh bỏ sót webhook.

| Tiền nhận được | Xử lý |
| --- | --- |
| Đúng số tiền | Lượt đặt thành `BOOKED`, cọc thành `HOLDING` |
| Thiếu | Báo số còn thiếu; hết giờ vẫn thiếu thì hoàn lại (QT-27) |
| Thừa | Giữ `PENDING_DEPOSIT`, báo ngay cho khách, hoàn 100% số đã nhận; còn giờ giữ chỗ thì tạo `payment_requests` mới với `order_code` mới (QT-27) |
| Chuyển thêm khi đã `BOOKED` | Hoàn khoản chuyển thêm, lượt đặt giữ nguyên (QT-27) |
| Về trễ, đúng số tiền, giờ còn trống | Ghi lại `occupancies`, thành `BOOKED` (QT-17) |
| Về trễ, giờ đã có người | Hoàn 100% (QT-17) |

Chỉ tạo `deposits` khi nhận đúng số tiền, nên khoản cọc luôn bằng mức cọc đã chụp lúc đặt. Mã QR đã có sẵn số tiền, nhưng chưa có tài liệu payOS nào xác nhận họ tự từ chối giao dịch sai số tiền (cần hỏi payOS trước bước 10), nên máy chủ luôn phải kiểm tra. Tiền không được nhận làm cọc thì hoàn theo từng `payment_requests`, mỗi khoản đúng một lần.

### Hoàn cọc và chuyển cọc

1. Ghi `payouts` với `reference_id` và `idempotency_key` trước, commit, rồi job mới gọi `POST /v1/payouts`. Gọi lại luôn dùng đúng hai giá trị cũ.
2. Mạng lỗi hoặc hết thời gian chờ thì tra bằng `referenceId` trước khi gửi lại. Không bao giờ tạo lệnh mới khi chưa biết kết quả lệnh cũ.
3. Hỏi trạng thái định kỳ. Chỉ ghi `REFUNDED` hoặc `PAID_OUT` khi giao dịch là `SUCCEEDED`.
4. `FAILED`, `CANCELLED` hoặc `REVERSED`: báo người nhận kiểm tra số tài khoản, tạo lần thử mới với `reference_id` mới. `ON_HOLD` hoặc lỗi quá 3 lần: chuyển `UNDER_REVIEW`.
5. Chuyển cho chủ sân gộp theo ngày: một lệnh cho mỗi chủ sân, chi tiết từng khoản nằm ở `payout_items`.
6. Trước mỗi đợt, kiểm tra `GET /v1/payouts-account/balance`. Thiếu tiền thì ưu tiên hoàn cho khách, giữ phần còn lại chờ và báo Admin.

## Job chạy nền

| Job | Khi nào | Việc làm |
| --- | --- | --- |
| `booking.expire` | Hẹn đúng lúc hết giữ chỗ | Hỏi lại payOS, rồi nhả chỗ và báo khách |
| `payment.process` | Khi có webhook | Đối chiếu tiền, đổi trạng thái |
| `payout.send`, `payout.poll` | Khi có lệnh; hỏi lại với khoảng cách tăng dần | Gửi lệnh chi, cập nhật kết quả |
| `payout.owner-daily` | 09:00 mỗi ngày làm việc | Gộp cọc của các trận đã xong, tạo lệnh chuyển |
| `payment.reconcile` | 02:00 hằng ngày | So với payOS, khoản lệch thành `UNDER_REVIEW` |
| `booking.auto-complete` | 2 giờ sau giờ kết thúc | Chuyển Hoàn tất nếu chủ sân chưa ghi |
| `booking.remind` | Trước 24 giờ và 2 giờ | Nhắc lịch (TB-08) |
| `complaint.remind` | 24 giờ chưa trả lời | Nhắc chủ sân hoặc Admin (TB-17) |
| `notification.send` | Khi có sự kiện | Gửi thông báo đẩy, SMS |

Job phải chạy lại được nhiều lần mà kết quả không đổi. Trạng thái thật nằm ở Postgres; mất Redis thì một job quét mỗi phút phải tạo lại được các việc còn thiếu. Redis đặt `maxmemory-policy noeviction` theo [yêu cầu của BullMQ](https://docs.bullmq.io/guide/going-to-production) và bật lưu xuống đĩa (AOF).

## WebSocket

Kết nối bằng access token. Máy chủ kiểm tra quyền mỗi lần vào phòng, và đưa người dùng ra khỏi phòng ngay khi mất quyền. Guest theo dõi thanh toán bằng `lookup_token` của lượt đặt.

| Phòng | Sự kiện máy chủ gửi | Người nhận |
| --- | --- | --- |
| `booking:{id}` | `booking.updated`, `payment.updated` | Người đặt |
| `venue:{id}` | `calendar.changed`, `complaint.created` | Chủ sân |
| `chat:{roomId}` | `message.created`, `message.read` | Thành viên phòng |
| `user:{id}` | `notification.created` | Chủ tài khoản |

Gửi tin nhắn dùng sự kiện `message.send` kèm `clientMessageId`. Khi kết nối lại, frontend gọi API lấy các tin sau tin cuối cùng đã có. WebSocket chỉ báo có thay đổi, dữ liệu đúng luôn lấy từ API.

## API

Tiền tố `/api/v1`. G là guest, U là người dùng, O là chủ sân, A là Admin.

| Đường dẫn | Ai | Yêu cầu |
| --- | --- | --- |
| `POST /auth/otp`, `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/password/reset`, `/auth/password/change` | G, U, O, A | TK-01, TK-02 |
| `GET, PATCH, DELETE /me`, `PUT /me/avatar` | U, O | TK-04, TK-05 |
| `POST /me/owner-request` | U | TK-06 |
| `GET /me/owner-request` | U, O | TK-06 |
| `GET /areas`, `GET /venues`, `GET /venues/{id}`, `GET /venues/{id}/availability` | G, U | SB-01 đến SB-05; lọc còn trống cần giờ đá và thời lượng |
| `POST /bookings/quote`, `POST /bookings` | G, U | SB-06 |
| `GET /bookings/{id}`, `GET /me/bookings` | G, U | SB-07, SB-08 |
| `POST /bookings/lookup` | G | SB-10 |
| `POST /bookings/{id}/cancel`, `/bookings/{id}/refund-account` | G, U | SB-08, QT-31 |
| `POST, GET /bookings/{id}/complaints` | G, U | SB-11 |
| `/teams`, `/teams/{id}/members`, `/teams/{id}/invites`, `/teams/{id}/transfer` | U | DB-01 đến DB-09 |
| `GET /chat/rooms`, `GET /chat/rooms/{id}/messages` | U, O | CH-01 đến CH-05 |
| `GET /notifications`, `POST /notifications/read`, `POST /push-subscriptions` | U, O | TB |
| `/owner/venue`, `/owner/pitches`, `/owner/prices`, `/owner/deposit-settings`; `/owner/venue` có thêm `/hours`, `/images`, `/visibility` | O | CS-01 đến CS-05, CS-11 |
| `GET /owner/calendar`, `POST /owner/walk-ins`, `/owner/blocks` | O | CS-06 đến CS-08 |
| `POST /owner/bookings/{id}/move`, `/cancel`, `/complete`, `/no-show` | O | DS-05 đến DS-07 |
| `GET /owner/deposits`, `GET /owner/revenue` | O | DS-09, DT-01 đến DT-03 |
| `GET /owner/complaints`, `POST /owner/complaints/{id}/reply`, `/resolve` | O | DS-10 |
| `GET /admin/owner-requests`, `GET /admin/owner-requests/{id}` (kèm số điện thoại đọc trực tiếp từ Google Maps, không lưu), `POST /admin/owner-requests/{id}/approve`, `/reject` | A | AD-01 |
| `GET /admin/payment-issues`, `POST /admin/payment-issues/{id}/match`, `/refund`, `/release` | A | AD-05 |
| `GET /admin/payout-balance` | A | AD-06 |
| `POST /webhooks/payos` | payOS | QT-15, QT-16 |
| `GET /health` | Nội bộ | Kiểm tra Postgres và Redis |

`POST /bookings` nhận header `Idempotency-Key`; gửi lại cùng khóa thì trả đúng lượt đặt đã tạo.

## Bảo mật

- Mật khẩu băm bằng Argon2id. Access token sống 15 phút, refresh token 30 ngày và đổi mới mỗi lần dùng.
- OTP 6 số, sống 5 phút, lưu dạng băm trong Redis, sai 5 lần thì hủy. Giới hạn gửi theo số điện thoại (cách nhau 60 giây, 5 lần mỗi giờ) và theo IP (30 lần mỗi giờ). Chạy sau proxy thì khai báo `TRUST_PROXY_HOPS` để lấy đúng IP.
- Đường dẫn tra cứu của guest dùng chuỗi ngẫu nhiên ít nhất 128 bit, chỉ lưu bản băm.
- Số tài khoản ngân hàng được mã hóa khi lưu, khi hiển thị chỉ hiện 4 số cuối.
- Tài khoản Admin đầu tiên tạo bằng lệnh `seed:admin`, không có API đăng ký Admin.
- Dùng lại refresh token đã đổi thì hủy cả phiên đăng nhập đó. Đổi hoặc đặt lại mật khẩu thì hủy mọi phiên.
- Khóa bí mật chỉ nằm trong biến môi trường, không đưa vào git.

## Docker và biến môi trường

Dockerfile nhiều bước, chạy bằng user không phải root. `docker compose up` ở máy cá nhân phải chạy được mà không cần khóa thật nào, vì mọi dịch vụ ngoài đều có bản giả lập.

| Dịch vụ Compose | Máy cá nhân | Production |
| --- | --- | --- |
| `api`, `worker` | Có | Có |
| `redis` | Có | Có, bật AOF, không mở cổng ra ngoài |
| `postgres` | Có | Không, dùng Neon |
| `migrate` | Chạy một lần | Chạy một lần trước khi cập nhật `api` |

```
NODE_ENV=
PORT=3000
APP_PUBLIC_URL=
FRONTEND_URL=
DATABASE_URL=            # Neon, có pooler
DIRECT_URL=              # Neon, trực tiếp, dùng cho migration
REDIS_URL=
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
DATA_ENCRYPTION_KEY=
PAYMENT_PROVIDER=fake    # fake hoặc payos
PAYOS_CLIENT_ID=
PAYOS_API_KEY=
PAYOS_CHECKSUM_KEY=
PAYOS_PAYOUT_CLIENT_ID=
PAYOS_PAYOUT_API_KEY=
PAYOS_PAYOUT_CHECKSUM_KEY=
MAPS_PROVIDER=fake
GOOGLE_MAPS_API_KEY=
SMS_PROVIDER=fake
STORAGE_PROVIDER=local
UPLOAD_DIR=uploads       # nơi lưu ảnh khi dùng local
TRUST_PROXY_HOPS=0       # số proxy đứng trước api
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
```

## Kiểm thử

- Test tích hợp chạy trên Postgres và Redis thật trong Docker, không giả lập cơ sở dữ liệu.
- Bắt buộc có test cho: 100 yêu cầu cùng giữ sân cuối cùng chỉ một người được (PC-03); sân ghép khóa sân thành phần; webhook lặp, sai chữ ký, thiếu, thừa và về trễ; hủy trước và sau mốc; lệnh chi hết thời gian chờ không bị chuyển hai lần; ví chi thiếu tiền; chủ sân này không xem được dữ liệu chủ sân khác.
- Mỗi kịch bản nghiệm thu ở tab Bản cơ bản có ít nhất một test e2e.
- GitHub Actions (`.github/workflows/backend.yml`) chạy toàn bộ kiểm tra và khởi động thử image Docker ở mỗi lần push. Chưa tự triển khai vì chưa chọn nơi chạy production.
- Bản giả lập payOS phải mô phỏng được: trả đủ, thiếu, thừa, trễ, webhook lặp, lệnh chi thành công, thất bại và treo.

## Thứ tự giao cho Claude Code

Làm từng bước, mỗi bước một nhánh. Bước sau chỉ bắt đầu khi test của bước trước đã qua.

| Bước | Nội dung | Xong khi |
| --- | --- | --- |
| 1 | Khung NestJS, Docker Compose, Prisma, Redis, config, định dạng lỗi, `/health` | `docker compose up` chạy, test chạy được |
| 2 | Tài khoản, OTP, phiên, vai trò, yêu cầu làm chủ sân, Admin cấp quyền | TK, AD-01 đạt |
| 3 | Cụm sân, sân con, sân ghép, giá, giờ mở cửa, cọc và mốc hủy | CS-01 đến CS-05, CS-11 đạt |
| 4 | `occupancies`, giờ trống, tìm sân, lịch sân, khách ngoài, khóa giờ | Test trùng giờ và sân ghép đạt |
| 5 | Đặt sân, giữ chỗ, bản giả lập payOS, webhook, hết hạn | SB-06, SB-07, QT-15 đến QT-17, QT-27 đạt |
| 6 | Hủy, hoàn cọc, chuyển cọc, đối soát, tiền lệch, số dư ví chi | QT-31, QT-33, QT-36, AD-05, AD-06 đạt |
| 7 | Thông báo, SMS, tra cứu của guest, WebSocket cho lịch sân | TB, SB-10 đạt |
| 8 | Đội và chat | DB, CH đạt |
| 9 | Doanh thu, khiếu nại | DT, SB-11, DS-10, QT-35 đạt |
| 10 | Nối payOS thật, thử số tiền nhỏ, tải và bảo mật | Toàn bộ kịch bản nghiệm thu đạt |

Một số điều kiện của bước 2 cần dữ liệu của bước sau. Khi làm các bước này phải nối lại:

| Bước | Nối vào |
| --- | --- |
| 5 | Lượt đặt cũ của guest tự vào tài khoản mới (TK-01); chặn người dùng xóa tài khoản và chặn cấp quyền chủ sân khi còn lượt đặt chưa đá (TK-05, AD-01) |
| 6 | Chủ sân hủy lượt đặt trên web thì tạo khoản hoàn 100% cọc (DS-06); chặn chủ sân xóa tài khoản khi còn cọc chưa chuyển (TK-05) |
| 7 | Lịch sân tự cập nhật, không cần tải lại (DS-01); báo khi được cấp quyền chủ sân (TB-14) |
| 8 | Chặn xóa tài khoản khi đang là trưởng đội (TK-05); chặn cấp quyền chủ sân khi còn trong đội (AD-01) |
| 9 | Chặn chủ sân xóa tài khoản khi còn khiếu nại chưa giải quyết (TK-05) |

Cách làm khai báo sân (bước 3):

- Admin cấp quyền thì hệ thống tạo luôn cụm sân với tên, địa chỉ và mã địa điểm đã xác minh. Chủ sân sửa được tên, địa chỉ, nhưng không đổi được mã địa điểm.
- Vị trí chủ sân ghim phải cách vị trí trên Google Maps không quá 500 m. Tọa độ của Google chỉ đọc để so, không lưu.
- Bật hiển thị cần đủ: tên kinh doanh và số liên hệ, vị trí, ít nhất một ảnh, thời lượng đặt, giờ mở cửa, sân con, giá phủ hết giờ mở cửa của mọi loại sân, mức cọc cùng mốc hủy và tài khoản nhận tiền. Khi đang hiển thị thì không lưu được thay đổi làm thiếu một trong các mục này.
- Giờ mở cửa và khung giá theo bước 30 phút; giá là bội số của 1.000 đồng.
- Loại sân và sân thành phần không sửa được sau khi tạo; khai sai thì xóa rồi tạo lại.

Cách làm lịch sân (bước 4):

- Khách ngoài cũng theo giờ mở cửa, thời lượng đã bật và giới hạn 30 ngày; chỉ không bị giới hạn 2 giờ, nên nhập được cả trận đang đá. Khung giờ chưa có giá thì chưa nhập được.
- Sân con đã từng có lượt đặt thì không xóa được, chỉ chuyển sang bảo trì.
- Ngưng sân con, đổi giờ mở cửa hoặc chủ sân xóa tài khoản đều bị chặn khi còn lượt đặt chưa đá bị ảnh hưởng (QT-08, TK-05).

Câu lệnh mở đầu gợi ý:

> Đọc toàn bộ tài liệu trong thư mục docs. Chỉ làm bước 1 trong bảng Thứ tự giao cho Claude Code. Trước khi code, nêu kế hoạch và những điểm tài liệu chưa rõ. Viết test cùng lúc với code, chạy test và báo kết quả. Không làm tính năng ở tab Giai đoạn sau.

## Chưa chọn, chưa cản việc code

- Nhà cung cấp SMS và nơi lưu ảnh. Cần chọn trước bước 10.
- Nơi chạy Docker và Redis khi lên production.
- Cách khấu trừ thuế trên khoản chuyển cho chủ sân. Để sẵn cột `tax_amount` trong `payout_items`, mặc định bằng 0.
