# Project Requirements and Rules

Tài liệu tổng hợp **yêu cầu** và **quy tắc** của dự án Football_Community_VN, gom từ bốn file gốc trong `docs/`:

- [01-luong-chinh.md](01-luong-chinh.md): tổng quan, luồng chính, quyết định đã chốt.
- [02-edge-case.md](02-edge-case.md): tình huống chưa xử lý.
- [03-tinh-nang-theo-vai-tro.md](03-tinh-nang-theo-vai-tro.md): tính năng, kiểm tra dữ liệu, quy tắc.
- [04-ky-thuat.md](04-ky-thuat.md): kỹ thuật.

Các file cũ vẫn được giữ. Khi có chỗ khác nhau: nghiệp vụ theo file 03, kỹ thuật theo file 04. Gặp điểm chưa rõ thì hỏi chủ dự án, không tự đoán.

Các file liên quan trong bộ mới:

- [project-context.md](project-context.md)
- [frontend-architecture.md](frontend-architecture.md)
- [backend-architecture.md](backend-architecture.md)

---

## 1. Mục tiêu và phạm vi

### 1.1 Mục tiêu
Web giúp người chơi tìm sân bóng còn trống, đặt và trả cọc online, có kết quả ngay mà không phải gọi điện. Chủ sân có lịch sân tự cập nhật, không phải nhận hay duyệt từng lượt đặt.

### 1.2 Phạm vi bản cơ bản
- Chỉ làm **backend** (API và WebSocket). Frontend chưa khai báo.
- Ra mắt ở TP. Hồ Chí Minh, miễn phí cho cả người chơi và chủ sân.
- Làm theo 10 bước, mỗi bước một nhánh.

### 1.3 Ngoài phạm vi
**Để giai đoạn sau (đã có thiết kế):**
- Ghép đối, đánh giá đối thủ, Elo và uy tín.
- Diễn đàn cho người chơi lẻ tìm đội.
- Không đá vì mưa (QT-32, TB-16). Trong lúc chưa có, áp dụng quy tắc hủy thường.

**Không làm:**
- Nhập tỉ số, bảng xếp hạng thắng thua.
- Ứng dụng di động riêng (web phải chạy tốt trên điện thoại).
- Thu hoặc giữ tiền sân (hệ thống chỉ giữ tiền cọc).
- Tổ chức giải đấu, thuê trọng tài, bán nước, bán đồ thể thao.
- Admin can thiệp lịch, giá, doanh thu của chủ sân hoặc phân xử khiếu nại về sân.
- Một tài khoản vừa là người chơi vừa là chủ sân.

---

## 2. Vai trò

| Vai trò | Là ai | Việc chính |
| --- | --- | --- |
| Guest | Người chưa đăng nhập | Tìm sân, đặt sân bằng số điện thoại và OTP, tra cứu và hủy bằng đường dẫn riêng |
| Người dùng (`USER`) | Người chơi có tài khoản | Như guest (không cần nhập lại OTP), thêm lịch đặt, hồ sơ, đội, chat, gửi yêu cầu làm chủ sân |
| Trưởng đội | Người dùng lập đội hoặc được chuyển quyền | Quản lý đội, đặt sân dưới tên đội |
| Chủ sân (`OWNER`) | Tài khoản được Admin cấp quyền | Khai báo sân, vận hành lịch, theo dõi cọc, doanh thu, khiếu nại |
| Admin (`ADMIN`) | Người vận hành web | Cấp quyền chủ sân, xử lý tiền cọc lệch, theo dõi ví chi |

Ràng buộc vai trò:
- Một tài khoản chỉ có **một** vai trò. Được cấp quyền chủ sân thì mất chức năng người dùng.
- Mỗi tài khoản chủ sân quản lý đúng **một** cụm sân.
- Admin không sửa được sân, giá, lượt đặt hay doanh thu.
- Tài khoản Admin đầu tiên chỉ tạo bằng lệnh `seed:admin` (mật khẩu từ 12 ký tự), không có API đăng ký Admin.

---

## 3. Thuật ngữ

| Từ | Nghĩa |
| --- | --- |
| Cọc | Tiền trả trước để giữ sân. Web giữ khoản này, phần còn lại trả tại sân |
| Mốc hủy | Số giờ trước giờ đá mà khách còn được hủy và lấy lại cọc |
| Giữ chỗ | Khung giờ được để riêng 10 phút cho khách trả cọc |
| OTP | Mã 6 số gửi qua tin nhắn để xác minh số điện thoại |
| payOS | Dịch vụ thanh toán thu, hoàn và chuyển tiền cọc |
| Ví chi | Ví riêng web phải nạp trước, dùng để hoàn cọc và chuyển cọc cho chủ sân |
| Tiền lệch | Khoản tiền không khớp lượt đặt nào hoặc sai số tiền |
| Cụm sân | Một địa điểm kinh doanh, có địa chỉ, giờ mở cửa, gồm nhiều sân con |
| Sân con | Một mặt sân loại 5, 7 hoặc 11 người |
| Sân ghép | Sân con tạo từ nhiều sân nhỏ (ví dụ hai sân 5 thành sân 7) |
| Khách ngoài | Khách gọi điện hoặc đến trực tiếp, do chủ sân nhập vào lịch |
| Lượt đặt | Một khung giờ đã có người đặt. Dùng từ "lượt đặt", không dùng "đơn đặt" |

---

## 4. Yêu cầu chức năng

Trạng thái: **Đã có** = đã viết code và test. **Bước N** = sẽ làm ở bước N.

### 4.1 Tài khoản (mọi vai trò)

| Mã | Tính năng | Tiêu chí chấp nhận | Tình trạng |
| --- | --- | --- | --- |
| TK-01 | Đăng ký bằng số điện thoại và mật khẩu | Phải nhập đúng OTP; mỗi số một tài khoản; tài khoản mới luôn là người dùng; lượt đặt cũ của số đó khi còn là guest hiện trong lịch đặt | Đã có; nối lượt đặt cũ ở bước 5 |
| TK-02 | Đăng nhập, đăng xuất, quên và đổi mật khẩu | Sai mật khẩu 5 lần thì khóa 15 phút; đặt lại mật khẩu qua OTP | Đã có |
| TK-04 | Hồ sơ người dùng | Tên, ảnh, khu vực, vị trí sở trường; người khác không thấy số điện thoại, chủ sân chỉ thấy số của người đã đặt sân mình | Đã có |
| TK-05 | Xóa tài khoản | Người dùng không xóa được khi còn lượt đặt chưa đá hoặc đang là trưởng đội; chủ sân không xóa được khi còn lượt đặt chưa đá, cọc chưa chuyển hoặc khiếu nại chưa giải quyết | Đã có; chặn còn lại ở bước 5, 6, 8, 9 |
| TK-06 | Yêu cầu quyền chủ sân | Gửi từ hồ sơ kèm tên và địa chỉ sân; tự kiểm tra Google Maps; không thấy thì chưa cấp được; xem được trạng thái | Đã có |

`GET /me` dùng cho người dùng, chủ sân và Admin. Admin không sửa hồ sơ và không tự xóa tài khoản.

### 4.2 Guest và người dùng: tìm sân, đặt sân

| Mã | Tính năng | Tiêu chí chấp nhận | Tình trạng |
| --- | --- | --- | --- |
| SB-01 | Xem sân xung quanh | Có vị trí thì xếp theo khoảng cách; từ chối vị trí vẫn tìm theo khu vực | Đã có |
| SB-02 | Tìm sân trong thành phố | Lọc tỉnh thành, phường xã, loại sân, ngày giờ, khoảng giá, còn trống | Đã có |
| SB-03 | Xem trên bản đồ | Bấm điểm mở thẻ tóm tắt; backend đã có tọa độ, frontend vẽ bản đồ | Đã có |
| SB-04 | Chi tiết cụm sân | Ảnh, địa chỉ, giờ mở cửa, loại và số sân con, bảng giá, tiện ích | Đã có |
| SB-05 | Khung giờ trống | Theo ngày và loại sân; chỉ hiện trống hoặc đầy, không lộ tên người đặt | Đã có |
| SB-06 | Đặt sân, hệ thống tự kiểm tra | Thấy tổng tiền, tiền cọc, chính sách hoàn cọc trước khi đặt; còn thì giữ chỗ, hết thì gợi ý giờ khác; guest nhập tên, số điện thoại, OTP; chỉ trưởng đội đặt được dưới tên đội | Bước 5 |
| SB-07 | Trả cọc online | QR có sẵn số tiền và mã đặt sân; đồng hồ đếm ngược; tự báo thành công khi nhận tiền | Bước 5 |
| SB-08 | Lịch đặt của tôi và hủy | Tách sắp đá và đã đá; trước khi hủy hiện rõ có được hoàn cọc không; xem tình trạng hoàn | Chưa gán bước (EC-17), hủy ở bước 6 |
| SB-10 | Tra cứu và hủy của guest | Đường dẫn riêng khó đoán, hoặc số điện thoại và OTP; chỉ thấy lượt đặt của số đó | Bước 7 |
| SB-11 | Gửi khiếu nại | Chỉ từ lượt đặt của mình; bắt buộc chọn loại và mô tả; tiền cọc tới Admin, loại khác tới chủ sân | Bước 9 |

### 4.3 Đội và chat

| Mã | Tính năng | Tiêu chí chấp nhận | Tình trạng |
| --- | --- | --- | --- |
| DB-01 | Tạo đội | Tên, loại sân hay đá (5, 7, 11), trình độ, khu vực; người tạo là trưởng đội | Bước 8 |
| DB-02 | Khai trình độ | Yếu, Trung bình yếu, Trung bình, Khá, Giỏi; trưởng đội tự chọn và sửa | Bước 8 |
| DB-03 | Mời và duyệt thành viên | Qua đường dẫn hoặc số điện thoại; người xin vào chờ duyệt | Bước 8 |
| DB-04 | Gán vị trí | Thủ môn, hậu vệ, tiền vệ, tiền đạo; một vị trí chính, tối đa hai phụ | Bước 8 |
| DB-06 | Chuyển quyền trưởng đội | Người nhận là thành viên và đồng ý; đội luôn có đúng một trưởng đội | Bước 8 |
| DB-07 | Rời đội, xóa thành viên | Trưởng đội phải chuyển quyền trước khi rời | Bước 8 |
| DB-08 | Giải tán đội | Chỉ khi không còn lượt đặt chưa đá; giữ lịch sử | Bước 8 |
| DB-09 | Trang đội | Tên, trình độ, loại sân, khu vực, thành viên, vị trí | Bước 8 |
| CH-01 | Phòng chat đội | Tự tạo cùng đội; vào đội có quyền, rời đội mất quyền | Bước 8 |
| CH-03 | Chat người đặt và chủ sân | Tự tạo khi đặt thành công; đóng 7 ngày sau giờ đá, vẫn xem lại; guest không có phòng chat | Bước 8 |
| CH-05 | Chat thời gian thực | Chữ và ảnh; đã xem, số tin chưa đọc; mất mạng gửi lại không trùng | Bước 8 |

### 4.4 Chủ sân

| Mã | Tính năng | Tiêu chí chấp nhận | Tình trạng |
| --- | --- | --- | --- |
| CS-01 | Thông tin chủ sân | Có tên kinh doanh và số liên hệ trước khi bật hiển thị | Đã có |
| CS-02 | Quản lý cụm sân | Mỗi tài khoản một cụm sân, khớp địa điểm đã xác minh trên Google Maps; sửa địa chỉ, vị trí, ảnh, tiện ích, giờ mở cửa; tự bật tắt hiển thị | Đã có |
| CS-03 | Quản lý sân con | Tên, loại 5, 7, 11, trạng thái hoạt động hoặc bảo trì | Đã có |
| CS-04 | Sân ghép | Đặt sân ghép thì khóa các sân thành phần và ngược lại | Đã có |
| CS-05 | Bảng giá | Theo loại sân, ngày trong tuần, khung giờ, ngày lễ; giá theo giờ; qua nhiều khung giá thì tính theo số phút | Đã có |
| CS-06 | Lịch tổng quan | Theo ngày và tuần; ô trống, chờ cọc, đã đặt kèm tên, bảo trì | Đã có |
| CS-07 | Khóa khung giờ | Không khóa được giờ đã có người đặt | Đã có |
| CS-08 | Nhập khách ngoài | Chỉ cần tên và giờ, số điện thoại tùy chọn; chặn nếu trùng giờ | Đã có |
| CS-11 | Cọc và mốc hủy | Mức cọc, mốc hủy (giờ), tài khoản nhận tiền; thiếu một mục không bật hiển thị được; không có nút tắt cọc | Đã có |
| CS-12 | Danh sách lượt đặt | Mọi lượt đặt của sân mình kể cả đã hủy và hết hạn; tìm, lọc, sắp xếp, chia trang | Đã có |
| DS-01 | Lịch tự cập nhật | Giờ vừa đặt hiện ngay không cần tải lại; phân biệt guest, người dùng, đội; không có nút nhận hay duyệt | Bước 7 |
| DS-02 | Tự xếp sân con | Chọn sân đúng loại đang trống, ưu tiên sân không khóa thêm sân khác; hết sân thì không cho đặt | Bước 5 |
| DS-05 | Đổi sân con sau khi đặt | Cùng loại, cùng giờ, không tăng giá; người đặt nhận thông báo | Chưa gán bước (EC-17) |
| DS-06 | Hủy giờ đã đặt | Bắt buộc có lý do; thông báo ngay; tự tạo khoản hoàn 100% cọc | Đã có hủy; hoàn ở bước 6, thông báo ở bước 7 |
| DS-07 | Ghi nhận sau giờ đá | Hoàn tất kèm tiền thu tại sân, hoặc Không đến | Chưa gán bước (EC-17) |
| DS-09 | Theo dõi tiền cọc | Cọc đang giữ, đã hoàn hay đã chuyển, kèm số tiền và thời điểm | Bước 6 |
| DS-10 | Giải quyết khiếu nại | Danh sách lọc theo trạng thái; trả lời; phải ghi kết quả mới đánh dấu Đã giải quyết; chỉ thấy khiếu nại sân mình | Bước 9 |
| DT-01 | Tổng quan doanh thu | Theo ngày, tuần, tháng; lọc theo sân con và nguồn (web hoặc khách ngoài) | Bước 9 |
| DT-02 | Tách nguồn tiền | Cọc đang giữ, đã chuyển, đã hoàn, tiền thu tại sân | Bước 9 |
| DT-03 | Chi tiết theo lượt đặt | Tổng danh sách phải khớp tổng doanh thu | Bước 9 |

Công thức doanh thu: tổng tiền cọc và tiền thu tại sân của lượt **Hoàn tất**, cộng cọc giữ lại từ lượt **Không đến** hoặc hủy muộn. Cọc của trận chưa đá hiện riêng, chưa tính.

### 4.5 Admin

| Mã | Tính năng | Tiêu chí chấp nhận | Tình trạng |
| --- | --- | --- | --- |
| AD-01 | Cấp quyền chủ sân | Gọi số điện thoại của sân trên Google Maps và ghi kết quả xác minh; chỉ cấp khi tài khoản không còn trong đội và không còn lượt đặt chưa đá; cấp xong thì tạo sẵn cụm sân | Đã có; chặn lượt đặt ở bước 5, đội ở bước 8 |
| AD-05 | Xử lý tiền lệch | Danh sách khoản lệch và khiếu nại tiền cọc; gắn vào đúng lượt đặt, hoàn hoặc chuyển lại; bắt buộc lý do và ghi nhật ký | Bước 6 |
| AD-06 | Theo dõi ví chi | Số dư ví và tổng tiền sắp hoàn, chuyển; thiếu tiền thì báo nạp; thiếu thì hoàn cho khách trước | Bước 6 |

### 4.6 Hệ thống tự làm (giữ cọc và chuyển tiền)

1. Khách trả cọc qua QR payOS; payOS báo về; hệ thống đối chiếu mã đặt sân và số tiền rồi báo thành công.
2. Khách hủy trước mốc hoặc chủ sân hủy: hoàn đủ cọc.
3. Qua mốc hủy mà khách không hủy: cọc thuộc chủ sân, vẫn giữ đến khi hết giờ đá vì chủ sân còn có thể hủy.
4. Ngày làm việc kế tiếp sau trận: chuyển cọc cho chủ sân, gộp theo ngày kèm danh sách lượt đặt.
5. Mỗi ngày đối soát với payOS. Khoản lệch giữ lại cho Admin xử lý.

Bảng tình huống tiền cọc:

| Tình huống | Tiền cọc |
| --- | --- |
| Khách hủy trước mốc hủy | Hoàn đủ cho khách |
| Khách hủy sau mốc hủy | Chuyển cho chủ sân |
| Khách đến đá | Chuyển cho chủ sân, tính vào tiền sân |
| Khách không đến | Chuyển cho chủ sân |
| Chủ sân hủy | Hoàn đủ cho khách |

### 4.7 Thông báo (bước 7)

| Mã | Sự kiện | Người nhận |
| --- | --- | --- |
| TB-01 | Có giờ vừa được đặt và đã trả cọc (chỉ để biết) | Chủ sân |
| TB-02 | Đặt thành công, hoặc mất chỗ vì chưa trả cọc | Người đặt; cả đội nếu đặt cho đội |
| TB-05 | Giờ đã đặt bị hủy hoặc đổi sân con | Bên còn lại |
| TB-15 | Cọc đã hoàn, hoặc đã chuyển cho chủ sân | Người đặt hoặc chủ sân |
| TB-17 | Có khiếu nại mới; nhắc lại sau 24 giờ nếu chưa trả lời | Chủ sân, hoặc Admin nếu là tiền cọc |
| TB-18 | Khiếu nại có trả lời hoặc đã giải quyết | Người gửi |
| TB-19 | Ví chi không đủ tiền | Admin |
| TB-08 | Nhắc lịch trước 24 giờ và 2 giờ | Người đã đặt, thành viên đội |
| TB-11 | Lời mời, xin vào đội, được duyệt | Trưởng đội, người liên quan |
| TB-12 | Tin nhắn mới khi không mở phòng chat | Thành viên phòng |
| TB-14 | Được cấp quyền chủ sân | Người yêu cầu |

Thông báo lưu trong web và gửi thêm thông báo đẩy của trình duyệt. SMS chỉ dùng cho OTP và để báo guest (TB-02, TB-05, TB-15, TB-18).

---

## 5. Quy tắc nghiệp vụ (QT)

Mọi quy tắc được kiểm tra ở máy chủ.

| Mã | Quy tắc | Tình trạng |
| --- | --- | --- |
| QT-01 | Một sân con không có hai lượt đặt còn hiệu lực trùng giờ, tính cả sân ghép và sân thành phần | Đã có |
| QT-02 | Lượt Chờ cọc cũng giữ chỗ như Đã đặt, cho đến khi hết thời gian chờ | Bước 5 |
| QT-03 | Giờ đá nằm trọn trong giờ mở cửa; cho phép qua nửa đêm nếu cụm sân mở qua đêm | Đã có |
| QT-04 | Giờ bắt đầu theo bước 30 phút; thời lượng 60, 90 hoặc 120 phút do chủ sân bật theo cụm sân | Đã có |
| QT-05 | Đặt trước ít nhất 2 giờ và không quá 30 ngày; khách ngoài không bị giới hạn 2 giờ | Đã có |
| QT-06 | Mỗi số điện thoại tối đa 3 lượt Chờ cọc cùng lúc (guest và người dùng tính chung) | Bước 5 |
| QT-07 | Giá, tỉ lệ cọc và chính sách hoàn cọc được chụp lại lúc đặt | Giá đã có; cọc ở bước 5 |
| QT-08 | Đổi giờ mở cửa hoặc ngưng sân con phải đổi sân hoặc hủy hết giờ bị ảnh hưởng trước | Đã có |
| QT-09 | Tên đội 3 đến 50 ký tự, không trùng trong cùng tỉnh thành | Bước 8 |
| QT-10 | Một người tham gia tối đa 5 đội và làm trưởng tối đa 2 đội | Bước 8 |
| QT-15 | Chỉ thành Đã đặt khi máy chủ nhận báo có tiền, hoặc hỏi lại payOS thấy đúng số tiền; không dựa vào màn hình người đặt | Bước 5 |
| QT-16 | Một giao dịch báo nhiều lần chỉ ghi nhận một lần | Bước 5 |
| QT-17 | Tiền về sau khi hết giữ chỗ: giờ còn trống thì vẫn đặt thành công, đã có người khác thì hoàn 100% | Bước 5 |
| QT-22 | Tiền là số nguyên VND; cọc lẻ làm tròn lên 1.000 đồng | Đã có; làm tròn cọc ở bước 5 |
| QT-25 | Guest chỉ được giữ chỗ sau khi OTP đúng | Bước 5 |
| QT-26 | Mọi lượt đặt trên web đều phải trả cọc, chủ sân không tắt được; khách ngoài thì không cần | Bước 5 |
| QT-27 | Thiếu: chưa tính đặt, báo số thiếu, hết giờ thì hoàn. Thừa: không nhận, báo ngay, hoàn toàn bộ, còn giờ giữ chỗ thì QR mới. Chuyển thêm sau khi đã đặt: hoàn khoản thêm | Bước 5, 6 |
| QT-31 | Hủy trước mốc hủy hoàn 100%, sau mốc thì cọc thuộc chủ sân; đặt khi đã qua mốc phải báo rõ; hủy khi Chờ cọc nhả chỗ ngay, tiền về sau hoàn 100% | Bước 6 |
| QT-33 | Chỉ chuyển cọc cho chủ sân sau khi hết giờ đá; mỗi khoản cọc chỉ hoàn hoặc chuyển đúng một lần | Bước 6 |
| QT-35 | Khiếu nại về sân gửi được đến 7 ngày sau giờ đá, chủ sân giải quyết, không làm dừng chuyển cọc | Bước 9 |
| QT-36 | Cọc lệch hoặc có khiếu nại tiền cọc thì tạm giữ cho đến khi Admin xử lý | Bước 6 |

### 5.1 Thời hạn và tham số (chỉnh trong `system_configs`)

| Thời hạn | Giá trị ban đầu | Ghi chú |
| --- | --- | --- |
| Giữ chỗ chờ cọc | 10 phút | Hết giờ chưa nhận cọc thì nhả chỗ |
| Tỉ lệ cọc | 30% tiền sân | Chủ sân khai báo, giới hạn 10% đến 50% |
| Mốc hủy được hoàn | 24 giờ trước giờ đá | Chủ sân khai báo, giới hạn 2 đến 48 giờ |
| Hoàn cọc | Trong 24 giờ sau khi có tài khoản nhận | Lỗi thì thử lại |
| Chuyển cọc cho chủ sân | Ngày làm việc kế tiếp sau trận | Gộp theo ngày |
| Tự chuyển Hoàn tất | 2 giờ sau giờ kết thúc | Tiền thu tạm lấy theo giá lúc đặt |
| Access token | 15 phút | |
| Refresh token | 30 ngày, dùng một lần | |
| OTP | 6 số, sống 5 phút, sai 5 lần thì hủy | |

### 5.2 Vòng đời lượt đặt

| Từ | Sang | Khi nào |
| --- | --- | --- |
| `PENDING_DEPOSIT` | `BOOKED` | Nhận đúng số tiền cọc (webhook hoặc hỏi lại payOS) |
| `PENDING_DEPOSIT` | `EXPIRED` | Quá 10 phút chưa trả đúng |
| `PENDING_DEPOSIT` | `CANCELLED` | Khách tự hủy khi chờ cọc |
| `EXPIRED` | `BOOKED` | Tiền về trễ và giờ vẫn trống |
| `BOOKED` | `CANCELLED` | Khách hoặc chủ sân hủy |
| `BOOKED` | `COMPLETED` | Chủ sân ghi Hoàn tất, hoặc tự động sau 2 giờ |
| `BOOKED` | `NO_SHOW` | Chủ sân ghi Không đến |

Khách ngoài do chủ sân nhập bắt đầu thẳng ở `BOOKED`, không cần cọc trên web.

### 5.3 Trạng thái tiền cọc

`HOLDING` (đang giữ) → `REFUND_WAITING_ACCOUNT` → `REFUND_PENDING` → `REFUNDED`, hoặc `PAYOUT_PENDING` → `PAID_OUT`. Ngoài ra có `UNDER_REVIEW` (tạm giữ chờ Admin). Mỗi khoản cọc chỉ kết thúc ở `REFUNDED` hoặc `PAID_OUT`.

---

## 6. Quy tắc kiểm tra dữ liệu

### 6.1 Dùng chung

Lỗi luôn có dạng `{ code, message, details }`.

| Việc | Điều kiện | Mã lỗi |
| --- | --- | --- |
| Dữ liệu gửi lên | Thiếu, sai kiểu hoặc gửi thừa đều bị từ chối | `VALIDATION_FAILED` |
| Đăng nhập | Chưa đăng nhập hoặc phiên hết hạn | `UNAUTHORIZED` |
| Vai trò | API của vai trò nào chỉ vai trò đó gọi được | `ROLE_NOT_ALLOWED`, `FORBIDDEN` |
| Số điện thoại tài khoản | Số di động Việt Nam (0, 84, +84), lưu dạng +84 | `VALIDATION_FAILED` |
| Số liên hệ | Số di động hoặc số bàn Việt Nam | `VALIDATION_FAILED` |
| Ảnh | JPG, PNG, WebP, tối đa 5 MB, nhận dạng theo nội dung | `FILE_REQUIRED`, `UNSUPPORTED_IMAGE`, `PAYLOAD_TOO_LARGE` |
| Chữ | Không chứa ký tự NUL | `VALIDATION_FAILED` |
| Thời gian | ISO 8601 có múi giờ; phút chỉ 00 hoặc 30; ngày phải có thật | `VALIDATION_FAILED` |
| Ô tìm kiếm | 1 đến 100 ký tự, không phân biệt hoa thường; số điện thoại cần ít nhất 3 số | `VALIDATION_FAILED` |
| Danh sách | Trang 1 đến 100.000; mỗi trang 1 đến 100; sắp xếp theo cột cho phép | `VALIDATION_FAILED` |
| Lỗi khác | | `NOT_FOUND`, `REQUEST_FAILED`, `INTERNAL_ERROR` |

### 6.2 Tài khoản

| Việc | Điều kiện | Mã lỗi |
| --- | --- | --- |
| Gửi OTP | Cách nhau 60 giây; tối đa 5 lần/giờ/số và 30 lần/giờ/IP | `OTP_LIMIT_REACHED` |
| Nhập OTP | 6 số, sống 5 phút, sai 5 lần hủy mã | `OTP_INCORRECT`, `OTP_EXPIRED` |
| Đăng ký | Số chưa có tài khoản; mật khẩu 8 đến 128 ký tự; đồng ý điều khoản và dữ liệu cá nhân | `PHONE_ALREADY_REGISTERED` |
| Đăng nhập | Số điện thoại hoặc email (email chỉ tài khoản mẫu); sai 5 lần khóa 15 phút; không nói rõ sai tài khoản hay mật khẩu | `INVALID_CREDENTIALS`, `LOGIN_LOCKED` |
| Quên mật khẩu | Số phải có tài khoản; đặt lại xong đăng xuất mọi phiên | `ACCOUNT_NOT_FOUND` |
| Đổi mật khẩu | Đúng mật khẩu hiện tại; thiết bị khác bị đăng xuất | `INVALID_CREDENTIALS` |
| Phiên | Dùng lại refresh token cũ thì đăng xuất cả phiên | `SESSION_EXPIRED` |
| Hồ sơ | Tên 2 đến 50 ký tự; khu vực có trong danh mục; vị trí hợp lệ | `AREA_NOT_FOUND`, `USER_NOT_FOUND` |
| Xóa tài khoản | Bị chặn khi còn lượt đặt ảnh hưởng | `BOOKINGS_AFFECTED` |

### 6.3 Tìm và đặt sân

| Việc | Điều kiện | Mã lỗi |
| --- | --- | --- |
| Tìm theo vị trí | Vĩ độ và kinh độ gửi cùng nhau | `VALIDATION_FAILED` |
| Sắp xếp theo khoảng cách | Phải có vị trí | `LOCATION_REQUIRED` |
| Lọc theo giờ | Giờ bắt đầu và thời lượng gửi cùng nhau; lọc "còn trống" bắt buộc có giờ | `TIME_REQUIRED` |
| Lọc theo giá | 0 đến 100.000.000 mỗi giờ | `VALIDATION_FAILED` |
| Giờ đặt được | Trước ít nhất 2 giờ, không quá 30 ngày, trong giờ mở cửa, đúng thời lượng đã bật | không báo lỗi, chỉ không hiện |
| Chi tiết sân | Cụm sân ẩn coi như không có | `VENUE_NOT_FOUND` |

### 6.4 Yêu cầu làm chủ sân và Admin

| Việc | Điều kiện | Mã lỗi |
| --- | --- | --- |
| Gửi yêu cầu | Chỉ người dùng; tên sân 2 đến 100, địa chỉ 5 đến 200 ký tự; một yêu cầu chờ mỗi lúc | `ALREADY_OWNER`, `OWNER_REQUEST_PENDING` |
| Google Maps lỗi | Không ghi yêu cầu | `MAPS_UNAVAILABLE` |
| Xem yêu cầu | Chưa gửi thì báo không có | `OWNER_REQUEST_NOT_FOUND` |
| Cấp quyền | Sân có trên Maps; chưa thuộc chủ khác; ghi xác minh 5 đến 500 ký tự | `VENUE_NOT_ON_MAPS`, `VENUE_ALREADY_OWNED` |
| Từ chối | Lý do 5 đến 500 ký tự | `VALIDATION_FAILED` |
| Hai Admin cùng xử lý | Chỉ người trước có hiệu lực | `OWNER_REQUEST_DECIDED`, `OWNER_REQUEST_NOT_FOUND` |
| Lọc danh sách | Ngày bắt đầu không sau ngày kết thúc | `INVALID_TIME` |

### 6.5 Khai báo sân

| Việc | Điều kiện | Mã lỗi |
| --- | --- | --- |
| Cụm sân | Tên kinh doanh và tên sân 2 đến 100; địa chỉ 5 đến 200; tối đa 20 tiện ích; thời lượng 60, 90, 120; phường xã có trong danh mục | `WARD_NOT_FOUND`, `VALIDATION_FAILED` |
| Vị trí | Cách vị trí trên Google Maps không quá 500 m | `LOCATION_TOO_FAR`, `MAPS_UNAVAILABLE` |
| Ảnh | Tối đa 10; ảnh đầu là ảnh đại diện | `TOO_MANY_IMAGES`, `IMAGE_NOT_FOUND` |
| Giờ mở cửa | Bước 30 phút; mở qua đêm được; hai ngày liền không chồng giờ; còn lượt đặt ảnh hưởng thì chưa đổi | `HOURS_OVERLAP`, `BOOKINGS_AFFECTED` |
| Bật hiển thị | Đủ thông tin kinh doanh, vị trí, ảnh, thời lượng, giờ mở cửa, sân con, giá phủ hết giờ mở, cọc, tài khoản nhận tiền; đang hiển thị không lưu được thay đổi làm thiếu | `VENUE_INCOMPLETE` |
| Sân con | Tên 1 đến 50, không trùng; loại 5, 7, 11; không đổi loại | `PITCH_NAME_TAKEN`, `PITCH_NOT_FOUND` |
| Sân ghép | 2 đến 10 sân nhỏ hơn, cùng cụm, không phải sân ghép | `INVALID_COMPONENTS` |
| Xóa sân con | Không thuộc sân ghép, chưa từng có lượt đặt | `PITCH_IN_COMBINED`, `PITCH_HAS_BOOKINGS` |
| Ngưng sân con | Không còn lượt đặt chưa đá bị ảnh hưởng | `BOOKINGS_AFFECTED` |
| Bảng giá | Bội số 1.000 đồng, 1.000 đến 100.000.000; bước 30 phút; tối đa 500 dòng; không chồng; không qua nửa đêm trong một dòng | `PRICES_OVERLAP`, `PRICE_CROSSES_MIDNIGHT` |
| Cọc và mốc hủy | Cọc 10% đến 50%, mốc hủy 2 đến 48 giờ | `DEPOSIT_SETTINGS_OUT_OF_RANGE` |
| Tài khoản nhận tiền | Mã ngân hàng 6 số; số tài khoản 6 đến 19 ký tự; tên 2 đến 100; mã hóa khi lưu, chỉ hiện 4 số cuối | `VALIDATION_FAILED` |

### 6.6 Vận hành lịch

| Việc | Điều kiện | Mã lỗi |
| --- | --- | --- |
| Xem lịch | 1 ngày hoặc 7 ngày | `VALIDATION_FAILED` |
| Danh sách lượt đặt | Ngày đầu không sau ngày cuối; trạng thái, nguồn hợp lệ | `INVALID_TIME`, `VALIDATION_FAILED` |
| Khách ngoài | Tên 1 đến 100; trong giờ mở, đúng thời lượng, không quá 30 ngày, chưa kết thúc | `INVALID_TIME` |
| Sân con khi nhập khách | Đang hoạt động, khung giờ có giá | `PITCH_INACTIVE`, `PRICE_NOT_SET` |
| Trùng giờ | Chặn ở cơ sở dữ liệu | `SLOT_UNAVAILABLE` |
| Khóa giờ | Lý do 1 đến 200 ký tự | `SLOT_UNAVAILABLE`, `BLOCK_NOT_FOUND` |
| Hủy lượt đặt | Lý do 3 đến 300 ký tự; chỉ lượt còn hiệu lực của sân mình | `BOOKING_NOT_CANCELLABLE`, `BOOKING_NOT_FOUND` |

---

## 7. Yêu cầu phi chức năng

| Mã | Nhóm | Yêu cầu |
| --- | --- | --- |
| PC-01 | Tốc độ | 95% lượt tìm sân dưới 2 giây với 1.000 người dùng cùng lúc |
| PC-02 | Thời gian thực | 95% tin nhắn và lượt đặt mới tới người đang mở web dưới 1 giây |
| PC-03 | Chính xác | 100 yêu cầu đồng thời cho sân cuối cùng chỉ có đúng một người giữ được |
| PC-04 | Sẵn sàng | 99,5% mỗi tháng; bảo trì ngoài khung 16 đến 23 giờ |
| PC-05 | Thiết bị | Dùng tốt từ màn hình rộng 360 px; hai bản mới nhất của Chrome, Safari, Edge |
| PC-06 | Bảo mật | HTTPS, mật khẩu băm, kiểm tra quyền trên từng đối tượng, giới hạn OTP |
| PC-07 | Tiền | 95% lượt đặt báo thành công trong 30 giây sau khi ngân hàng báo có; giao dịch không khớp thì cảnh báo Admin |
| PC-08 | Dữ liệu | Sao lưu hằng ngày, giữ 30 ngày; ghi nhật ký mọi thay đổi lượt đặt và tiền |
| PC-09 | Ngôn ngữ | Tiếng Việt, giờ Việt Nam, tiền VND |

---

## 8. Quy tắc bất biến (không được vi phạm)

1. Không có hai lượt đặt trùng giờ trên một sân; ràng buộc nằm ở Postgres, tính cả sân ghép.
2. Lượt đặt web chỉ thành `BOOKED` khi máy chủ xác nhận từ payOS đã nhận **đúng** số tiền cọc (webhook đúng chữ ký, hoặc tự hỏi lại payOS). Không bao giờ dựa vào màn hình người đặt.
3. Mỗi khoản cọc chỉ hoàn hoặc chuyển đúng một lần. Chưa biết kết quả lệnh chi cũ thì không tạo lệnh mới.
4. Tiền là số nguyên VND. Thời gian lưu `timestamptz`, tính theo `Asia/Ho_Chi_Minh`.
5. Một tài khoản một vai trò. Admin không sửa sân, giá, lượt đặt, doanh thu.
6. Dùng từ "lượt đặt". Chủ sân không có bước nhận hay duyệt.
7. Không gọi payOS thật khi chạy test. Không đưa khóa bí mật vào git hay nhật ký.
8. Không ghi OTP, mật khẩu, khóa bí mật, số tài khoản đầy đủ vào nhật ký.

---

## 9. Quy tắc làm việc của đội

- Code backend nằm trong `backend/`. Cách chạy ở `backend/README.md`.
- Mỗi bước một nhánh, không sửa trực tiếp trên `main`.
- Commit chia theo ngữ cảnh, viết bằng tiếng Anh, không thêm co-author hay dòng ghi công cho AI.
- Chỉ push sau khi `npm run check` đạt hết và đã tự đọc lại diff.
- Không để code thừa, file tạm hay test bị bỏ qua.
- Xung đột nghiệp vụ hoặc thông tin cần người quyết định: dừng và hỏi chủ dự án, cập nhật `docs/` cùng nhánh với code.
- Docs viết bằng từ dễ hiểu nhất; tình huống mới thêm vào file 02, làm xong chuyển sang file 03.
- Xong mỗi bước: chạy test, kiểm tra kiểu và lint; báo mã yêu cầu nào đã đạt, mã nào chưa.

---

## 10. Quyết định đã chốt (tóm tắt)

| Chủ đề | Quyết định |
| --- | --- |
| Mục đích | Kinh doanh thật, ra mắt ở TP. Hồ Chí Minh |
| Phí | Miễn phí hoàn toàn, thu phí chủ sân tính sau |
| Tiền sân | Chủ sân tự thu tại sân; web chỉ giữ cọc |
| Cọc | Web giữ, thu và chuyển qua payOS; mức cọc và mốc hủy do chủ sân khai báo |
| Số tiền cọc | Phải đúng; chuyển thừa thì không nhận và hoàn toàn bộ |
| payOS báo có tiền nhưng web không nhận tin | Máy chủ tự hỏi lại, đúng thì vẫn tính đã đặt |
| Hủy khi chờ cọc | Khách tự hủy được, nhả chỗ ngay |
| Cách tính giá | Theo giờ; qua nhiều khung giá thì tính theo số phút |
| Thời lượng đặt | 60, 90, 120 phút, chủ sân bật theo cụm sân |
| Ngày lễ | Hệ thống nạp sẵn lễ Việt Nam kể cả nghỉ bù; chủ sân chỉ đặt giá, không đặt thì dùng giá thường |
| Danh mục phường xã | 168 đơn vị theo địa giới từ 01/7/2025 |
| Kiểm tra chủ sân | Kiểm tra Google Maps rồi Admin gọi số trên đó |
| Tài khoản chủ sân | Mỗi cụm sân một tài khoản; xóa được khi hết lượt đặt chưa đá, cọc chưa chuyển, khiếu nại chưa xong |
| Khiếu nại | Chuyện sân do chủ sân xử lý; tiền lệch do Admin |
| Trời mưa | Chưa làm, dùng quy tắc hủy thường (chốt 27/12/2026) |
| Pháp lý | Làm sau khi xong sản phẩm; trước đó chỉ chạy thử, không nhận tiền thật |
| Tài khoản mẫu | 3 tài khoản đăng nhập bằng email, chỉ có khi chạy thử |
| Nguồn lực | 2 người code, ước lượng khoảng 4 tuần |

---

## 11. Tình huống chưa xử lý (edge case)

Chi tiết ở [02-edge-case.md](02-edge-case.md). Tóm tắt:

- **Nhóm A, cần chủ dự án quyết định:** EC-01 đến EC-18 và EC-49. Ví dụ: ngày lễ năm sau chưa nạp, đổi số điện thoại, khóa đăng nhập theo IP, hai tab cùng gia hạn phiên, khách không nhập tài khoản nhận hoàn, tìm kiếm không dấu.
- **Nhóm B, đã chốt cách xử lý, chờ làm:** EC-19 đến EC-43. Gồm đặt trùng giờ, OTP, bấm nhiều lần, thiếu thừa tiền cọc, webhook lặp, payOS gián đoạn, lệnh chi lỗi, ví chi thiếu, chặn xóa tài khoản, Redis mất dữ liệu.
- **Nhóm C, giai đoạn sau:** EC-44 đến EC-48, gồm mưa và ghép đối.

---

## 12. Kịch bản nghiệm thu

- [ ] Guest từ chối chia sẻ vị trí vẫn tìm được sân theo khu vực.
- [ ] Guest đặt sân với tên, số điện thoại, OTP rồi trả cọc: thấy thành công, nhận SMS, giờ tự lên lịch sân.
- [ ] Guest nhập sai OTP: không giữ chỗ, khung giờ vẫn trống.
- [ ] Guest hủy trước mốc hủy bằng đường dẫn trong SMS: khung giờ trống lại, hoàn đủ cọc.
- [ ] Guest đăng ký sau bằng cùng số điện thoại: thấy lại các giờ đã đặt.
- [ ] Hai người cùng đặt khung giờ cuối: một người giữ được, người kia được báo hết sân kèm giờ gợi ý.
- [ ] Đặt sân 7 ghép từ hai sân 5: cả hai sân 5 hiện đầy trong giờ đó.
- [ ] Không trả cọc trong 10 phút: báo mất chỗ, khung giờ trống lại.
- [ ] Cọc về trễ khi giờ đã có người khác: báo không còn sân, hoàn đủ.
- [ ] Chuyển thừa cọc: chưa tính đặt, báo ngay, hoàn toàn bộ; quét QR mới trả đúng thì thành công.
- [ ] Ngân hàng báo cùng giao dịch hai lần: chỉ ghi nhận một lần.
- [ ] Chủ sân hủy giờ đã đặt: người đặt nhận thông báo kèm lý do và hoàn 100% cọc.
- [ ] Chủ sân chưa khai báo cọc, mốc hủy hoặc tài khoản nhận tiền: không bật hiển thị được.
- [ ] Khách hủy sau mốc hủy: không hoàn, sau giờ đá chuyển cọc cho chủ sân.
- [ ] Yêu cầu cấp quyền với sân không có trên Google Maps: chưa cấp được.
- [ ] Khiếu nại mặt sân hỏng: hiện ở trang của đúng chủ sân, Admin không xử lý; chủ sân trả lời thì khách nhận thông báo.
- [ ] Tiền cọc vào không khớp lượt đặt nào: hiện ở màn hình tiền lệch, Admin gắn hoặc hoàn, nhật ký ghi người làm và lý do.
- [ ] Chủ sân nhập khách ngoài: guest thấy khung giờ đó đầy ngay.
- [ ] Đội đặt sân: chủ sân thấy tên đội, mọi thành viên thấy lịch đá.
- [ ] Doanh thu tháng khớp tổng tiền đã thu trong danh sách lượt đặt.
- [ ] Tài khoản chủ sân không tạo được đội và không đặt sân như người dùng.
- [ ] Chủ sân này không xem được lịch, lượt đặt, doanh thu của chủ sân khác.
