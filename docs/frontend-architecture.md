# Frontend Architecture

Kiến trúc frontend cho Football_Community_VN.

> [!IMPORTANT]
> **Frontend chưa được khai báo trong dự án.** Các tài liệu gốc chỉ nói "Frontend khai báo sau"; hiện chưa có code frontend. File này gồm hai phần:
> - **Phần cố định** (mục 1 đến 3, 5 đến 12): suy ra trực tiếp từ yêu cầu và API backend, nên là ràng buộc thật.
> - **Phần đề xuất** (mục 4 và mọi chỗ ghi **[Đề xuất]**): lựa chọn công nghệ và cách tổ chức do tôi đề xuất, **cần chủ dự án quyết định** trước khi bắt đầu.

Tài liệu liên quan: [project-requirements-and-rules.md](project-requirements-and-rules.md), [project-context.md](project-context.md), [backend-architecture.md](backend-architecture.md).

---

## 1. Ràng buộc từ yêu cầu

| Ràng buộc | Nguồn | Hệ quả cho frontend |
| --- | --- | --- |
| Web, không làm app di động riêng | Ngoài phạm vi | Phải responsive, mobile-first |
| Dùng tốt từ màn hình 360 px; hai bản mới nhất của Chrome, Safari, Edge | PC-05 | Thiết kế bắt đầu từ 360 px |
| Tiếng Việt, giờ Việt Nam, tiền VND | PC-09 | Toàn bộ văn bản tiếng Việt; định dạng giờ `Asia/Ho_Chi_Minh`; tiền `1.000 ₫` |
| Tìm sân phải nhanh | PC-01 | Lọc, sắp xếp, phân trang do máy chủ làm; frontend chỉ gửi tham số |
| Cập nhật thời gian thực dưới 1 giây | PC-02 | Dùng WebSocket cho lịch sân, thanh toán, chat |
| Báo đặt thành công khi nhận tiền | SB-07, QT-15 | Màn thanh toán tự cập nhật, **không dựa vào màn hình để xác nhận** |
| Hệ thống tự kiểm tra tình trạng sân | SB-06 | Hiện kết quả còn hay hết ngay khi bấm Đặt sân |
| HTTPS toàn bộ | PC-06 | Cookie, token chỉ qua HTTPS |
| Hiển thị bản đồ | SB-03 | Backend chỉ trả tọa độ; frontend vẽ bản đồ |
| Thông báo đẩy của trình duyệt | Công nghệ | Cần Service Worker và Web Push |
| Backend gửi CORS cho `FRONTEND_URL`, bật credentials | `api.setup.ts` | Frontend chạy ở một origin đã khai báo |

---

## 2. Người dùng và khu vực giao diện

Frontend chia thành bốn khu vực theo vai trò. Cùng một codebase.

| Khu vực | Vai trò | Nội dung chính |
| --- | --- | --- |
| Công khai và đặt sân | Guest, người dùng | Tìm sân, chi tiết sân, đặt sân, thanh toán, tra cứu, hủy |
| Tài khoản | Người dùng, chủ sân | Hồ sơ, lịch đặt, đội, chat, thông báo |
| Quản lý sân | Chủ sân | Thiết lập sân, lịch, lượt đặt, doanh thu, khiếu nại |
| Quản trị | Admin | Yêu cầu chủ sân, tiền lệch, ví chi |

Vai trò quyết định menu và route; khi sai vai trò, API trả `ROLE_NOT_ALLOWED` hoặc `FORBIDDEN` và giao diện chuyển về trang phù hợp.

---

## 3. Bản đồ màn hình

Trạng thái backend: ✅ API đã có, ⏳ API chưa có (bước tương ứng).

### 3.1 Công khai, guest và người dùng

| Màn hình | Mã yêu cầu | Việc | API | Backend |
| --- | --- | --- | --- | --- |
| Trang chủ và tìm sân | SB-01, SB-02 | Xin vị trí; từ chối thì chọn tỉnh, phường; lọc loại sân, ngày giờ, giá, còn trống; xếp theo khoảng cách, tên, giá | `GET /areas`, `GET /venues` | ✅ |
| Bản đồ sân | SB-03 | Điểm trên bản đồ, bấm mở thẻ tóm tắt | `GET /venues` (tọa độ) | ✅ |
| Chi tiết cụm sân | SB-04, SB-05 | Ảnh, địa chỉ, giờ mở, bảng giá, tiện ích, lưới giờ trống theo ngày và loại sân | `GET /venues/{id}`, `/availability` | ✅ |
| Xác nhận đặt sân | SB-06 | Chọn giờ, thời lượng; hiện tổng tiền, tiền cọc, mốc hủy, tiền hoàn; chọn cá nhân hoặc đội | `POST /bookings/quote`, `POST /bookings` | ⏳ bước 5 |
| Nhập thông tin và OTP (guest) | SB-06, QT-25 | Tên, số điện thoại, đồng ý dữ liệu cá nhân, nhập OTP | `POST /auth/otp` | ✅ (OTP), ⏳ (đặt) |
| Thanh toán cọc | SB-07 | Mã QR, đồng hồ đếm ngược 10 phút, tự báo thành công, báo thiếu, thừa, hết hạn | `GET /bookings/{id}` + WS `booking:{id}` | ⏳ bước 5, 7 |
| Kết quả đặt sân | SB-07 | Thành công, mất chỗ, hết sân kèm giờ gợi ý | | ⏳ |
| Tra cứu lịch đặt (guest) | SB-10 | Mở bằng đường dẫn riêng hoặc số điện thoại và OTP | `POST /bookings/lookup` | ⏳ bước 7 |
| Lịch đặt của tôi | SB-08 | Tách sắp đá và đã đá; cảnh báo hoàn cọc trước khi hủy; tình trạng hoàn | `GET /me/bookings`, `POST /bookings/{id}/cancel` | ⏳ bước 6 |
| Nhập tài khoản nhận hoàn | QT-31 | Mã ngân hàng, số tài khoản, tên | `POST /bookings/{id}/refund-account` | ⏳ bước 6 |
| Gửi khiếu nại | SB-11 | Chọn loại, mô tả, ảnh; xem trả lời và trạng thái | `POST, GET /bookings/{id}/complaints` | ⏳ bước 9 |

### 3.2 Tài khoản (mọi vai trò đã đăng nhập)

| Màn hình | Mã yêu cầu | API | Backend |
| --- | --- | --- | --- |
| Đăng ký (số điện thoại, OTP, mật khẩu, đồng ý điều khoản) | TK-01 | `POST /auth/otp`, `/auth/register` | ✅ |
| Đăng nhập (số điện thoại hoặc email) | TK-02 | `POST /auth/login` | ✅ |
| Quên và đổi mật khẩu | TK-02 | `POST /auth/password/reset`, `/change` | ✅ |
| Hồ sơ (tên, ảnh, khu vực, vị trí sở trường) | TK-04 | `GET, PATCH /me`, `PUT /me/avatar` | ✅ |
| Xóa tài khoản | TK-05 | `DELETE /me` | ✅ |
| Yêu cầu quyền chủ sân và xem trạng thái | TK-06 | `POST, GET /me/owner-request` | ✅ |
| Thông báo | TB | `GET /notifications`, `POST /notifications/read`, `POST /push-subscriptions` | ⏳ bước 7 |

### 3.3 Đội và chat (người dùng)

| Màn hình | Mã | API | Backend |
| --- | --- | --- | --- |
| Tạo đội, trang đội | DB-01, DB-02, DB-09 | `/teams` | ⏳ bước 8 |
| Thành viên, lời mời, vị trí | DB-03, DB-04 | `/teams/{id}/members`, `/invites` | ⏳ bước 8 |
| Chuyển quyền, rời, giải tán | DB-06 đến DB-08 | `/teams/{id}/transfer` | ⏳ bước 8 |
| Danh sách phòng chat, khung chat | CH-01, CH-03, CH-05 | `GET /chat/rooms`, `/messages` + WS `chat:{roomId}` | ⏳ bước 8 |

### 3.4 Chủ sân

| Màn hình | Mã | API | Backend |
| --- | --- | --- | --- |
| Thông tin kinh doanh và cụm sân | CS-01, CS-02 | `/owner/venue` | ✅ |
| Giờ mở cửa | CS-02 | `/owner/venue/hours` | ✅ |
| Ảnh cụm sân (tối đa 10, kéo đổi ảnh đại diện) | CS-02 | `/owner/venue/images` | ✅ |
| Sân con và sân ghép | CS-03, CS-04 | `/owner/pitches` | ✅ |
| Bảng giá (ma trận loại sân, thứ, khung giờ, lễ; hiện giờ chưa có giá) | CS-05 | `/owner/prices` | ✅ |
| Cọc, mốc hủy, tài khoản nhận tiền | CS-11 | `/owner/deposit-settings` | ✅ |
| Bật hiển thị (checklist mục còn thiếu) | CS-02 | `/owner/venue/visibility` | ✅ |
| **Lịch sân** (ngày hoặc tuần, ô trống, chờ cọc, đã đặt, bảo trì) | CS-06, DS-01 | `GET /owner/calendar` + WS `venue:{id}` | ✅ (WS ⏳ bước 7) |
| Nhập khách ngoài, khóa giờ | CS-07, CS-08 | `POST /owner/walk-ins`, `/owner/blocks` | ✅ |
| Danh sách lượt đặt (tìm, lọc, sắp xếp, trang) | CS-12 | `GET /owner/bookings` | ✅ |
| Chi tiết lượt đặt: hủy, đổi sân, hoàn tất, không đến | DS-05 đến DS-07 | `/owner/bookings/{id}/...` | Hủy ✅, còn lại ⏳ |
| Theo dõi tiền cọc | DS-09 | `GET /owner/deposits` | ⏳ bước 6 |
| Doanh thu | DT-01 đến DT-03 | `GET /owner/revenue` | ⏳ bước 9 |
| Khiếu nại | DS-10 | `/owner/complaints` | ⏳ bước 9 |

Lịch sân là **màn hình làm việc chính** của chủ sân; thiết kế ưu tiên thao tác nhanh trên ô trống (nhập khách ngoài, khóa giờ) và không có nút nhận hay duyệt.

### 3.5 Admin

| Màn hình | Mã | API | Backend |
| --- | --- | --- | --- |
| Danh sách yêu cầu làm chủ sân (tìm, lọc, sắp xếp) | AD-01 | `GET /admin/owner-requests` | ✅ |
| Chi tiết yêu cầu (kèm số điện thoại đọc từ Google Maps, ghi kết quả xác minh, cấp hoặc từ chối) | AD-01 | `GET .../{id}`, `POST .../approve`, `/reject` | ✅ |
| Tiền lệch (gắn, hoàn, chuyển lại kèm lý do) | AD-05 | `/admin/payment-issues` | ⏳ bước 6 |
| Số dư ví chi | AD-06 | `GET /admin/payout-balance` | ⏳ bước 6 |

Admin **không** có màn hình sửa sân, giá, lượt đặt hay doanh thu.

---

## 4. Công nghệ **[Đề xuất, cần chủ dự án chốt]**

Backend là NestJS và TypeScript, nên đề xuất giữ TypeScript cho frontend để dùng chung kiểu.

| Lớp | Đề xuất | Lý do |
| --- | --- | --- |
| Framework | React + Next.js (App Router) hoặc React + Vite | Hệ sinh thái lớn; Next.js hỗ trợ SEO cho trang công khai (tìm sân, chi tiết sân) |
| Ngôn ngữ | TypeScript strict | Khớp backend, bắt lỗi tiền và thời gian |
| Gọi API | Client sinh từ OpenAPI (`/docs-json`) | Backend đã có Swagger sinh từ code, luôn khớp |
| Dữ liệu từ máy chủ | TanStack Query | Cache, refetch, phân trang, đồng bộ với sự kiện WebSocket |
| Trạng thái giao diện | Zustand hoặc context nhỏ | Chỉ cho phiên đăng nhập và bộ lọc |
| Form và kiểm tra | React Hook Form + zod | Cùng bộ quy tắc validate với backend (zod đã dùng ở backend) |
| UI | Tailwind CSS + thư viện thành phần (ví dụ shadcn/ui) | Responsive nhanh, mobile-first |
| Bản đồ | Google Maps JS API hoặc Leaflet | Dữ liệu tọa độ từ API; xem chính sách lưu dữ liệu của Google |
| Thời gian thực | `socket.io-client` | Khớp Socket.IO ở backend |
| Thông báo đẩy | Service Worker + Web Push (VAPID) | Khớp backend |
| Định dạng ngày giờ | `date-fns-tz` hoặc `Intl` | Luôn hiển thị `Asia/Ho_Chi_Minh` |
| Test | Vitest + Testing Library; Playwright cho e2e | Bám kịch bản nghiệm thu |
| Chất lượng | ESLint, Prettier | Cùng quy ước với backend |

> [!NOTE]
> Nếu muốn Next.js, cần quyết định render phía máy chủ cho trang công khai hay chỉ làm SPA. Khu quản lý chủ sân và Admin không cần SEO nên có thể là SPA.

---

## 5. Cấu trúc thư mục **[Đề xuất]**

```
frontend/
  src/
    app/ (hoặc routes/)
      (public)/          tìm sân, chi tiết sân, tra cứu
      (booking)/         đặt sân, thanh toán, kết quả
      (account)/         hồ sơ, lịch đặt, thông báo
      (team)/            đội, chat
      owner/             quản lý sân, lịch, lượt đặt, doanh thu, khiếu nại
      admin/             yêu cầu chủ sân, tiền lệch, ví chi
      auth/              đăng nhập, đăng ký, quên mật khẩu
    features/            mỗi tính năng một thư mục: api, hooks, components, schema
      venues/ booking/ payment/ auth/ profile/ owner-venue/ owner-calendar/
      owner-bookings/ admin-owner-requests/ teams/ chat/ notifications/
    shared/
      api/               client OpenAPI, xử lý lỗi { code, message, details }
      ui/                nút, ô nhập, hộp thoại, bảng, phân trang
      realtime/          kết nối Socket.IO, đăng ký phòng
      lib/               định dạng tiền, giờ, số điện thoại
      auth/              phiên, bảo vệ route, vai trò
    sw/                  service worker (push)
  tests/
```

Nguyên tắc: một **feature** sở hữu API, hook, component và schema của nó; không import chéo giữa các feature, chỉ qua `shared`.

---

## 6. Xác thực và phiên đăng nhập

Theo backend: access token sống 15 phút, refresh token sống 30 ngày và **dùng một lần**.

- Frontend gắn access token vào header `Authorization: Bearer`.
- Khi nhận `UNAUTHORIZED` hoặc token sắp hết hạn: gọi `POST /auth/refresh`, thử lại yêu cầu một lần.
- **Chỉ một nơi được gia hạn tại một thời điểm.** Backend coi việc dùng lại refresh token cũ là bị trộm và đăng xuất cả phiên. Do đó phải gom các yêu cầu gia hạn đồng thời thành một (single-flight), và dùng khóa giữa các tab (ví dụ `BroadcastChannel` hoặc Web Locks) để tránh EC-04 (hai tab cùng gia hạn thì bị đăng xuất).
- `SESSION_EXPIRED`: xóa phiên, chuyển tới đăng nhập, nhớ trang đang xem để quay lại.
- `LOGIN_LOCKED`: hiện thời gian khóa 15 phút.
- Đổi hoặc đặt lại mật khẩu: các thiết bị khác bị đăng xuất, giao diện báo rõ.
- **[Đề xuất]** lưu access token trong bộ nhớ; refresh token cần quyết định nơi lưu (cookie `HttpOnly` an toàn hơn, nhưng backend hiện trả token qua JSON và CORS đã bật `credentials`). Cần thống nhất với backend.
- Không lưu OTP, mật khẩu ở bất kỳ đâu phía client.

### 6.1 Điều hướng theo vai trò

| Vai trò | Trang sau đăng nhập | Menu |
| --- | --- | --- |
| Người dùng | Tìm sân | Tìm sân, Lịch đặt, Đội, Chat, Thông báo, Hồ sơ |
| Chủ sân | Lịch sân | Lịch, Lượt đặt, Thiết lập sân, Cọc, Doanh thu, Khiếu nại, Chat |
| Admin | Yêu cầu chủ sân | Yêu cầu chủ sân, Tiền lệch, Ví chi |

Chủ sân không đặt sân và không tạo đội như người dùng; ẩn các mục đó.

---

## 7. Gọi API và xử lý lỗi

- Tiền tố `/api/v1`. Mọi lỗi có dạng `{ code, message, details }`.
- Hiện `message` (tiếng Việt) cho người dùng. Logic giao diện dựa vào `code`, không dựa vào `message`.
- `VALIDATION_FAILED`: `details` chỉ rõ mục nào sai, gắn lỗi vào đúng ô nhập.
- Bảng mã lỗi và cách hiện:

| Mã | Giao diện |
| --- | --- |
| `VALIDATION_FAILED` | Lỗi từng ô |
| `UNAUTHORIZED`, `SESSION_EXPIRED` | Gia hạn phiên hoặc về đăng nhập |
| `ROLE_NOT_ALLOWED`, `FORBIDDEN` | Trang không có quyền |
| `OTP_INCORRECT`, `OTP_EXPIRED`, `OTP_LIMIT_REACHED` | Thông báo ngay dưới ô OTP, đếm ngược gửi lại 60 giây |
| `SLOT_UNAVAILABLE` | Báo hết sân kèm danh sách giờ gợi ý có thể bấm chọn |
| `VENUE_INCOMPLETE` | Liệt kê mục còn thiếu trên checklist |
| `BOOKINGS_AFFECTED` | Hiện các lượt đặt bị ảnh hưởng, đề nghị đổi sân hoặc hủy |
| `MAPS_UNAVAILABLE` | "Thử lại sau" |
| `INTERNAL_ERROR` | Thông báo chung, cho thử lại |

- `POST /bookings` gửi `Idempotency-Key` (UUID tạo một lần cho mỗi lần bấm Đặt sân); bấm nhiều lần hoặc mạng chập chờn không tạo nhiều lượt đặt (EC-21).
- Chia trang kiểu `{ items, total, page, pageSize, totalPages }`; tham số `page`, `pageSize`, `sortBy`, `sortOrder` và các bộ lọc (`q`, `status`, `source`, `from`, `to`...). Chia trang, lọc, sắp xếp đều do máy chủ.
- Danh sách ngắn (khu vực, sân con, bảng giá, giờ trống, lịch ngày hoặc tuần) không chia trang.
- Chat dùng cách lấy tin tiếp theo tin cuối, không dùng số trang.

---

## 8. Thời gian thực (WebSocket)

> [!NOTE]
> Backend chưa có WebSocket; làm ở bước 7 và 8. Phần này là hợp đồng giao diện cần bám theo.

- Kết nối bằng access token; tự kết nối lại. Guest theo dõi thanh toán bằng `lookup_token` của lượt đặt.
- Phòng và sự kiện:

| Phòng | Sự kiện | Giao diện phản ứng |
| --- | --- | --- |
| `booking:{id}` | `booking.updated`, `payment.updated` | Màn thanh toán đổi trạng thái; báo thành công, thiếu, thừa, hết hạn |
| `venue:{id}` | `calendar.changed`, `complaint.created` | Lịch sân của chủ sân tự làm mới ô liên quan |
| `chat:{roomId}` | `message.created`, `message.read` | Thêm tin, cập nhật đã xem |
| `user:{id}` | `notification.created` | Tăng chuông thông báo |

- **WebSocket chỉ báo có thay đổi; dữ liệu đúng luôn lấy từ API.** Khi nhận sự kiện: làm mất hiệu lực cache TanStack Query tương ứng rồi gọi lại API.
- Khi kết nối lại: gọi API lấy tin sau tin cuối đã có; làm mới trạng thái lượt đặt đang xem.
- Gửi chat: sự kiện `message.send` kèm `clientMessageId` (UUID tạo phía client). Mất mạng thì giữ tin trong hàng chờ cục bộ và gửi lại khi có mạng, không gửi trùng (EC-42).
- Màn thanh toán còn có **dự phòng**: nếu mất WebSocket vẫn hỏi lại `GET /bookings/{id}` theo chu kỳ ngắn.

---

## 9. Luồng quan trọng ở giao diện

### 9.1 Đặt sân (guest)

```mermaid
sequenceDiagram
    participant U as Guest
    participant FE as Frontend
    participant BE as Backend
    participant P as payOS
    U->>FE: Chọn giờ, thời lượng
    FE->>BE: POST /bookings/quote
    BE-->>FE: Tổng tiền, cọc, mốc hủy, tiền hoàn
    U->>FE: Nhập tên, số điện thoại, đồng ý, OTP
    FE->>BE: POST /bookings (Idempotency-Key)
    alt còn sân
        BE-->>FE: Lượt đặt PENDING_DEPOSIT, QR, hết hạn
        FE-->>U: Hiện QR và đồng hồ 10 phút
        U->>P: Quét QR, chuyển tiền
        P->>BE: Webhook
        BE-->>FE: WS payment.updated, booking.updated
        FE-->>U: Đặt sân thành công
    else hết sân
        BE-->>FE: SLOT_UNAVAILABLE + giờ gợi ý
        FE-->>U: Gợi ý giờ khác
    end
```

Yêu cầu giao diện:
- Trước khi trả cọc và trước khi hủy, **luôn hiện mốc hủy và số tiền được hoàn**. Nếu đã qua mốc hủy, báo rõ "hủy sẽ không được hoàn" trước khi đặt.
- Đồng hồ đếm ngược dựa trên `expires_at` do máy chủ trả, không tự đếm từ lúc bấm.
- Hết giờ: báo mất chỗ, có nút đặt lại.
- Thiếu tiền: hiện số còn thiếu. Thừa tiền: báo ngay, nói rõ sẽ hoàn toàn bộ, hiện QR mới nếu còn giờ giữ chỗ.
- Guest đã xác minh OTP chỉ cho mỗi lượt đặt. Người dùng đã đăng nhập không phải nhập OTP.
- Guest đặt bằng số của tài khoản chủ sân bị từ chối (EC-23); đặt bằng số của người dùng thì vào lịch đặt của tài khoản đó (EC-22).
- Tối đa 3 lượt Chờ cọc mỗi số điện thoại (QT-06): hiện lỗi dễ hiểu.

### 9.2 Hủy và hoàn cọc
1. Mở lượt đặt, bấm Hủy: hiện rõ được hoàn hay không, bao nhiêu.
2. Nếu được hoàn: yêu cầu nhập tài khoản nhận (mã ngân hàng 6 số, số tài khoản 6 đến 19 ký tự, tên 2 đến 100). Hệ thống chuyển trong 24 giờ.
3. Hiện trạng thái tiền cọc: đang giữ, chờ tài khoản, đang hoàn, đã hoàn, đã chuyển cho chủ sân.

### 9.3 Thiết lập sân (chủ sân)
- Dẫn người dùng qua checklist theo thứ tự: thông tin kinh doanh, vị trí (ghim cách Google Maps ≤ 500 m), ảnh (≥ 1), thời lượng, giờ mở cửa, sân con, bảng giá phủ hết giờ mở cửa, cọc và mốc hủy, tài khoản nhận tiền.
- Nút **Bật hiển thị** chỉ hoạt động khi đủ; thiếu thì hiện đúng mục thiếu (`VENUE_INCOMPLETE`).
- Bảng giá: bội số 1.000 đ, bước 30 phút, không chồng, không qua nửa đêm trong một dòng; hiện các khung giờ chưa có giá.
- Loại sân và sân thành phần không sửa được sau khi tạo; hiện cảnh báo trước khi tạo.
- Đổi giờ mở cửa hoặc ngưng sân con khi còn lượt đặt: hiện danh sách bị ảnh hưởng.
- Số tài khoản chỉ hiện 4 số cuối.

### 9.4 Lịch sân (chủ sân)
- Chế độ ngày hoặc 7 ngày; ô có bốn trạng thái: trống, chờ cọc, đã đặt (kèm tên: Guest, người dùng hay đội), bảo trì.
- Thao tác trên ô trống: Nhập khách ngoài (tên bắt buộc, số điện thoại tùy chọn), Khóa giờ (lý do 1 đến 200 ký tự).
- Không khóa được giờ đã có người đặt; hiện hướng dẫn đổi sân hoặc hủy trước.
- Sân ghép: khi một ô bị đặt, hiện cả sân ghép và sân thành phần tương ứng là đầy.
- Hủy lượt đặt: bắt buộc lý do 3 đến 300 ký tự, báo rõ người đặt được hoàn 100% cọc.
- Tự làm mới khi có `calendar.changed`, không cần tải lại trang (DS-01).

### 9.5 Admin cấp quyền chủ sân
- Danh sách có bộ lọc, trạng thái Chờ, Đã cấp, Từ chối, trạng thái Maps.
- Trang chi tiết hiện số điện thoại sân đọc từ Google Maps; Admin gọi xác minh, ghi kết quả 5 đến 500 ký tự rồi Cấp quyền, hoặc Từ chối kèm lý do 5 đến 500 ký tự.
- Hai Admin xử lý cùng lúc: người sau nhận `OWNER_REQUEST_DECIDED`, giao diện làm mới.

---

## 10. Đa ngôn ngữ, định dạng, trợ năng

- Chỉ tiếng Việt (PC-09). Văn bản đặt trong file chuỗi để dễ sửa.
- Tiền: số nguyên VND, hiển thị `150.000 ₫`; không bao giờ tính tiền bằng số thực ở client. Số tiền hiển thị luôn lấy từ máy chủ (quote, booking), client không tự tính.
- Thời gian: nhận ISO 8601 từ API, hiển thị theo `Asia/Ho_Chi_Minh`. Bước chọn giờ 30 phút; khi gửi lên phải có múi giờ, ví dụ `2027-01-31T18:30:00+07:00`.
- Số điện thoại: cho gõ `09...`, `84...` hoặc `+84...`; máy chủ chuẩn hóa thành `+84`.
- Dùng từ "lượt đặt", không dùng "đơn đặt".
- **[Đề xuất]** Trợ năng cơ bản: nhãn cho ô nhập, điều hướng bằng bàn phím, tương phản đủ, vùng chạm ≥ 44 px trên điện thoại.

---

## 11. Hiệu năng

- Tìm sân dưới 2 giây (PC-01): debounce ô tìm kiếm, hủy yêu cầu cũ khi gõ tiếp, hiện khung chờ (skeleton).
- Chia trang phía máy chủ, không tải toàn bộ danh sách.
- Ảnh sân: dùng kích thước phù hợp, tải lười (lazy), ảnh đầu là đại diện.
- Bản đồ chỉ tải khi mở chế độ bản đồ.
- Cache dữ liệu ít đổi (khu vực, bảng giá) bằng TanStack Query; dữ liệu giờ trống thì làm mới ngắn hạn và khi có `calendar.changed`.

---

## 12. Kiểm thử và chất lượng **[Đề xuất]**

- Test đơn vị cho hàm định dạng, schema form, logic gia hạn phiên.
- Test thành phần cho các form có luật phức tạp (bảng giá, giờ mở cửa, cọc và mốc hủy).
- E2E (Playwright) bám **kịch bản nghiệm thu** trong [project-requirements-and-rules.md](project-requirements-and-rules.md#12-kịch-bản-nghiệm-thu), chạy với backend dùng bản giả lập payOS và các tài khoản mẫu `admin@gmail.com`, `owner@gmail.com`, `user@gmail.com` (mật khẩu `123456`).
- Kiểm tra trình duyệt: hai bản mới nhất của Chrome, Safari, Edge; viewport 360 px.
- CI: typecheck, lint, format, test chạy mỗi lần push, tương tự backend.

---

## 13. Việc cần chủ dự án quyết định

1. Chọn framework (Next.js hay SPA với Vite) và có cần SEO cho trang công khai không.
2. Nơi lưu refresh token (cookie `HttpOnly` hay bộ nhớ); cần thống nhất với backend.
3. Thư viện UI và bản đồ (Google Maps hay Leaflet).
4. Có dùng client sinh từ OpenAPI không.
5. Monorepo hay repo riêng cho frontend; hiện thư mục gốc chỉ có `backend/` và `docs/`.
6. Thiết kế giao diện (wireframe, bảng màu, logo): chưa có tài liệu nào.
7. Xác nhận với backend: `Idempotency-Key`, định dạng `lookup_token` trong đường dẫn SMS, mã lỗi của các API bước 5 trở đi.
8. Thứ tự làm frontend: gợi ý làm theo những gì backend đã có (tài khoản, thiết lập sân, lịch sân, tìm sân, Admin), rồi đặt sân và thanh toán khi bước 5 xong.
