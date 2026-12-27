# Project Context

Bối cảnh của dự án Football_Community_VN: dự án là gì, làm cho ai, đang ở đâu, các ràng buộc bên ngoài và cách vận hành. Đọc file này đầu tiên để nắm bức tranh chung.

Bộ tài liệu liên quan:

- [project-requirements-and-rules.md](project-requirements-and-rules.md): yêu cầu và quy tắc.
- [frontend-architecture.md](frontend-architecture.md)
- [backend-architecture.md](backend-architecture.md)
- Tài liệu gốc: [01](01-luong-chinh.md), [02](02-edge-case.md), [03](03-tinh-nang-theo-vai-tro.md), [04](04-ky-thuat.md).

---

## 1. Tổng quan

| Mục | Nội dung |
| --- | --- |
| Tên | Football_Community_VN |
| Loại sản phẩm | Web đặt sân bóng (nền tảng trung gian giữa người chơi và chủ sân) |
| Thị trường | TP. Hồ Chí Minh, Việt Nam |
| Mô hình | Kinh doanh thật, miễn phí cho người chơi và chủ sân ở giai đoạn đầu; thu phí chủ sân tính sau |
| Ngôn ngữ, tiền tệ, múi giờ | Tiếng Việt, VND, `Asia/Ho_Chi_Minh` |
| Giai đoạn hiện tại | Chỉ làm backend của bản cơ bản; frontend chưa khai báo |
| Nguồn lực | 2 người code; dự kiến ban đầu 2 tuần, ước lượng lại khoảng 4 tuần |
| Repository | `locphamxuan/Football_Community_VN` |

### 1.1 Vấn đề cần giải quyết
- Người chơi muốn đặt sân phải gọi điện, không biết sân nào còn trống, không có xác nhận ngay.
- Chủ sân phải nhận điện thoại, ghi lịch bằng tay, dễ trùng giờ, dễ bị khách đặt rồi bỏ.

### 1.2 Giải pháp
- Tìm sân còn trống, chọn giờ, trả cọc online, có kết quả ngay.
- Lịch sân của chủ sân tự cập nhật, chống trùng giờ ở tầng cơ sở dữ liệu.
- Tiền cọc giảm tình trạng đặt rồi bỏ; hệ thống tự hoàn hoặc chuyển cọc theo quy tắc hủy.

### 1.3 Giá trị theo từng bên
| Bên | Giá trị nhận được |
| --- | --- |
| Người chơi | Đặt nhanh, thấy giờ trống thật, biết trước chính sách hoàn cọc |
| Chủ sân | Lịch tự cập nhật, không phải duyệt, cọc được bảo đảm, có doanh thu theo ngày, tuần, tháng |
| Admin vận hành | Kiểm soát chất lượng chủ sân, xử lý tiền lệch có nhật ký |

---

## 2. Người dùng và vai trò

| Vai trò | Mô tả ngắn |
| --- | --- |
| Guest | Chưa đăng nhập; đặt sân bằng số điện thoại và OTP |
| Người dùng | Có tài khoản; có lịch đặt, hồ sơ, đội, chat |
| Trưởng đội | Người dùng quản lý đội và đặt sân dưới tên đội |
| Chủ sân | Được Admin cấp quyền; quản lý đúng một cụm sân |
| Admin | Cấp quyền chủ sân, xử lý tiền lệch; không can thiệp lịch, giá, doanh thu |

Một tài khoản chỉ có một vai trò. Chi tiết quyền trong [project-requirements-and-rules.md](project-requirements-and-rules.md).

---

## 3. Bức tranh nghiệp vụ

```mermaid
flowchart LR
    A[Người dùng gửi yêu cầu làm chủ sân] --> B[Admin gọi xác minh, cấp quyền]
    B --> C[Chủ sân khai báo sân, giá, cọc]
    C --> D[Bật hiển thị]
    D --> E[Khách tìm và chọn giờ trống]
    E --> F[Giữ chỗ 10 phút, trả cọc]
    F --> G[Lượt đặt tự lên lịch sân]
    G --> H[Đến đá, trả phần còn lại tại sân]
    H --> I[Web chuyển cọc cho chủ sân]
```

### 3.1 Sáu luồng chính
1. **Trở thành chủ sân và mở sân:** gửi yêu cầu, kiểm tra Google Maps, Admin gọi xác minh, cấp quyền, chủ sân khai báo cụm sân, sân con, giá, cọc, bật hiển thị.
2. **Đặt sân:** tìm sân, chọn giờ, bấm Đặt sân, hệ thống kiểm tra và giữ chỗ 10 phút, trả cọc bằng QR, nhận xác nhận từ payOS, giờ lên lịch chủ sân.
3. **Tiền cọc:** web chỉ giữ cọc. Hoàn đủ nếu hủy trước mốc hoặc chủ sân hủy; chuyển cho chủ sân nếu hủy muộn, không đến hoặc đã đá.
4. **Vận hành hằng ngày:** xem lịch ngày hoặc tuần, nhập khách ngoài, khóa giờ bảo trì, hủy khi sự cố, ghi nhận sau giờ đá, xem doanh thu.
5. **Khiếu nại và tiền lệch:** chuyện ở sân do chủ sân xử lý; tiền cọc lệch do Admin xử lý.
6. **Đội và chat:** tạo đội, mời thành viên, đặt sân dưới tên đội, chat đội và chat với chủ sân.

### 3.2 Mô hình tiền
- Khách trả **cọc** (mặc định 30% tiền sân, chủ sân chỉnh 10% đến 50%) qua QR payOS.
- Web giữ cọc đến khi hết giờ đá. Phần tiền sân còn lại khách trả trực tiếp cho chủ sân.
- Hoàn cọc và chuyển cọc đi qua payOS, lấy từ **ví chi** (ví Bảo Kim liên kết payOS) phải nạp trước. Admin theo dõi số dư.
- Chuyển cọc cho chủ sân gộp theo ngày, một lệnh mỗi chủ sân.

---

## 4. Tình trạng hiện tại (nhánh `dev`)

Dự án làm theo 10 bước, mỗi bước một nhánh.

| Bước | Nội dung | Tình trạng |
| --- | --- | --- |
| 1 | Khung NestJS, Docker Compose, Prisma, Redis, config, định dạng lỗi, `/health` | Đã có |
| 2 | Tài khoản, OTP, phiên, vai trò, yêu cầu làm chủ sân, Admin cấp quyền | Đã có |
| 3 | Cụm sân, sân con, sân ghép, giá, giờ mở cửa, cọc và mốc hủy | Đã có |
| 4 | `occupancies`, giờ trống, tìm sân, lịch sân, khách ngoài, khóa giờ | Đã có |
| 5 | Đặt sân, giữ chỗ, bản giả lập payOS, webhook, hết hạn | Chưa làm |
| 6 | Hủy, hoàn cọc, chuyển cọc, đối soát, tiền lệch, số dư ví chi | Chưa làm |
| 7 | Thông báo, SMS, tra cứu guest, WebSocket cho lịch sân | Chưa làm |
| 8 | Đội và chat | Chưa làm |
| 9 | Doanh thu, khiếu nại | Chưa làm |
| 10 | Nối payOS thật, thử số tiền nhỏ, tải và bảo mật | Chưa làm |

Migration hiện có: `init`, `accounts`, `venues`, `schedule`, `user_email`. Kiểm thử gồm test đơn vị (env, google-maps, pricing, schedule) và test tích hợp (auth, errors, infrastructure, owner-bookings, owner-requests, profile, sample-data, schedule, venues).

> [!NOTE]
> Tình trạng trên dựa trên tài liệu và danh sách file trong repo. Một số mục "Đã có" cần đối chiếu lại với code khi cần chắc chắn.

---

## 5. Hệ sinh thái và dịch vụ bên ngoài

| Dịch vụ | Vai trò | Giai đoạn dev | Ghi chú |
| --- | --- | --- | --- |
| payOS | Thu cọc bằng QR, hoàn và chuyển cọc | Bản giả lập (`PAYMENT_PROVIDER=fake`) | Cần hai kênh riêng (thu và chi); tài liệu không nêu môi trường thử và không có webhook cho lệnh chi |
| Google Maps | Kiểm tra sân có thật, lấy số điện thoại để Admin gọi, so vị trí (500 m) | Bản giả lập (`MAPS_PROVIDER=fake`) | Chỉ lưu lâu dài mã địa điểm (`google_place_id`) theo chính sách Google |
| SMS | Gửi OTP và báo kết quả cho guest | Bản giả lập, OTP đọc từ Redis | Chưa chọn nhà cung cấp |
| Lưu ảnh | Ảnh cụm sân, khiếu nại | Ổ đĩa máy chủ | Chưa chọn nơi lưu cho production |
| Neon | PostgreSQL production | Postgres trong Docker | Dùng pooler cho ứng dụng, địa chỉ trực tiếp cho migration |
| Redis | OTP, giới hạn, hàng đợi (sau này) | Redis trong Docker | AOF bật, `noeviction` |
| Web Push (VAPID) | Thông báo khi không mở web | Chưa làm | Bước 7 |

---

## 6. Dữ liệu tham chiếu

| Dữ liệu | Nguồn | Ghi chú |
| --- | --- | --- |
| Thông tin sân, ảnh, giờ, giá | Chủ sân nhập | Chưa đủ thì không bật hiển thị được |
| Giờ trống | Hệ thống tính: giờ mở trừ lượt đặt, giữ chỗ, khách ngoài, giờ khóa | Kiểm tra lại ở máy chủ lúc đặt |
| Vị trí người tìm | Trình duyệt, khi người dùng cho phép | Từ chối thì chọn khu vực |
| Tọa độ, bản đồ | Google Maps | Chỉ lưu mã địa điểm |
| Tỉnh thành, phường xã | Danh mục hành chính | 168 đơn vị theo địa giới từ 01/7/2025 (có cả Bình Dương và Bà Rịa - Vũng Tàu cũ) |
| Khu vực theo quận | Đội dự án tự lập | 38 khu vực, mỗi khu vực gồm nhiều phường |
| Ngày lễ | Hệ thống nạp sẵn | Đã có năm 2027; thêm mỗi năm bằng migration trước 01/12 |
| Giao dịch cọc | payOS | Webhook và hỏi lại định kỳ |

---

## 7. Ràng buộc và rủi ro

### 7.1 Ràng buộc kỹ thuật
- Node.js ≥ 24, TypeScript strict, PostgreSQL 18 (local, CI và Neon phải cùng bản), Redis 8.
- Qua pooler của Neon không dùng được `LISTEN/NOTIFY`, `SET` theo phiên, advisory lock theo phiên; cần khóa thì dùng `SELECT ... FOR UPDATE`.
- Kết nối Neon có thể ngắt khi bảo trì, phải tự kết nối lại.
- Không gọi payOS thật trong test.

### 7.2 Rủi ro đã biết
| Rủi ro | Ảnh hưởng | Hướng xử lý |
| --- | --- | --- |
| payOS chưa xác nhận bằng văn bản cho mô hình giữ cọc và chuyển cho chủ sân | Có thể không được phép vận hành | Hỏi payOS trước bước 10 |
| payOS có tự từ chối giao dịch sai số tiền không (EC-15) | Tiền sai lệch | Máy chủ luôn kiểm tra số tiền |
| Không có webhook cho lệnh chi | Không biết lệnh chi thành công hay chưa | Hỏi lại trạng thái định kỳ, dùng idempotency |
| Ví chi thiếu tiền | Không hoàn, chuyển được | Theo dõi số dư, ưu tiên hoàn khách, báo Admin |
| Redis mất dữ liệu | Mất job chờ | Job quét mỗi phút tạo lại từ Postgres |
| Khấu trừ thuế chưa rõ (EC-16) | Sai nghĩa vụ thuế | Hỏi kế toán; có sẵn cột `tax_amount` mặc định 0 |
| Chưa nạp ngày lễ năm sau (EC-01) | Tính sai giá lễ | Thêm migration trước 01/12; báo Admin |

### 7.3 Pháp lý (cần luật sư và kế toán xác nhận)
Kết quả tra cứu ngày 25/12/2026. Trước khi nhận tiền thật cần:
- Lập công ty (nền tảng trung gian phải là pháp nhân) theo Luật Thương mại điện tử 122/2025/QH15.
- Đăng ký nền tảng với Bộ Công Thương theo Nghị định 248/2026/NĐ-CP.
- Hợp đồng điện tử với chủ sân ghi rõ cách giữ tiền, đối soát, thanh toán.
- Xác nhận với payOS về mô hình thu và chi hộ (Nghị định 52/2024/NĐ-CP).
- Khấu trừ thuế thay chủ sân (Nghị định 252/2026/NĐ-CP, dịch vụ 7% doanh thu mỗi giao dịch, cần hỏi tính trên cọc hay cả tiền sân).
- Xác thực danh tính chủ sân (áp dụng từ 01/01/2027).
- Dữ liệu cá nhân theo Luật 91/2025/QH15: xin đồng ý riêng từng mục đích, tùy chọn dữ liệu vị trí, đề xuất chỉ nhận người từ đủ 16 tuổi.

Trước khi xong sản phẩm: chỉ chạy thử, không nhận tiền thật.

### 7.4 Việc cần làm trước khi ra mắt
1. Đăng ký payOS (kênh thanh toán và kênh chi), hỏi rõ phí, hạn mức, hồ sơ.
2. Đăng ký SMS và Google Maps.
3. Mời 3 đến 5 chủ sân cùng khu vực dùng thử.
4. Chọn nhà cung cấp SMS, nơi lưu ảnh, nơi chạy Docker và Redis production.

---

## 8. Lộ trình sau bản cơ bản

- **Ghép đối:** trưởng đội khai báo loại sân, khung giờ; hệ thống kiếm đối theo Elo, quận, giờ; hai trưởng đội chấp nhận; giữ chỗ 30 phút, mỗi đội trả nửa cọc; sau trận chấm trình độ và thái độ để cập nhật Elo và uy tín (không ghi tỉ số).
- **Đánh giá, Elo, uy tín.**
- **Diễn đàn** cho người chơi lẻ tìm đội.
- **Không đá vì mưa:** kiểm tra mưa thật ở khu vực sân, hoàn đủ cọc kể cả sau mốc hủy.
- **Thu phí chủ sân**, khấu trừ thuế.
- **Frontend** web (chạy tốt trên điện thoại).

---

## 9. Chạy dự án

Yêu cầu: Node.js 24, Docker.

```bash
cd backend
docker compose up --build        # chạy cả hệ thống, không cần khóa thật
```

- API: `http://localhost:3000`; Swagger: `/docs`; OpenAPI: `/docs-json`; kiểm tra tình trạng: `/health`.
- Postgres cổng 5433, Redis cổng 6380.

Chạy trực tiếp:

```bash
npm ci
cp .env.example .env
docker compose up -d --wait postgres redis
npm run generate
npm run migrate:deploy
npm run build
npm run start:api     # hoặc start:worker
```

Dữ liệu và tài khoản mẫu (chỉ khi `NODE_ENV=development`):

```bash
docker compose exec api node dist/seed-sample.js
```

| Email | Mật khẩu | Vai trò |
| --- | --- | --- |
| `admin@gmail.com` | `123456` | Admin |
| `owner@gmail.com` | `123456` | Chủ sân (có sẵn cụm sân, bảng giá, hai khách ngoài, một giờ khóa) |
| `user@gmail.com` | `123456` | Người dùng |

Tạo Admin thật: `docker compose exec -e ADMIN_PHONE=... -e ADMIN_PASSWORD=<từ 12 ký tự> api node dist/seed-admin.js`.

Đọc OTP giả lập: `docker compose exec redis redis-cli get fake-sms:+84901234567`.

Kiểm tra trước khi commit: `npm run check` (typecheck, lint, format, knip, test song song). Test tích hợp dùng database riêng `football_test`.

---

## 10. Quy trình phát triển

- Nhánh: mỗi bước một nhánh. Nhánh hiện có: `main`, `dev`, `feat/list-sorting`, `feat/owner-bookings-list`, `fix/backend-review`, `chore/postgres-18`.
- CI: GitHub Actions `.github/workflows/backend.yml` chạy toàn bộ kiểm tra và khởi động thử image Docker mỗi lần push; chưa tự triển khai.
- Commit tiếng Anh, chia theo ngữ cảnh, không ghi công AI.
- Chỉ push khi `npm run check` đạt.
- Dùng subagent cho khối lượng lớn, mỗi subagent một phạm vi file; người điều phối đọc lại diff và chạy lại kiểm tra.
- Mọi quyết định mới ghi vào `docs/` cùng nhánh với code.
