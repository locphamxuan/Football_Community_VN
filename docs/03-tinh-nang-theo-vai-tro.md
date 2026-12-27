# Mỗi vai trò làm được gì và dữ liệu được kiểm tra thế nào

Mỗi vai trò có ba phần: các bước sử dụng, danh sách tính năng, và phần kiểm tra dữ liệu (validate) kèm mã lỗi trả về. Quy tắc dùng chung (QT), thời hạn và thông báo (TB) nằm ở cuối file.

- **Đã có** là đã viết code và test. **Bước N** là chưa làm, sẽ làm ở bước đó trong [04-ky-thuat.md](04-ky-thuat.md#thứ-tự-làm-10-bước).
- Bảng kiểm tra dữ liệu chỉ ghi phần đã có trong code. Làm thêm tính năng thì bổ sung vào bảng trong cùng nhánh.
- Trường hợp chưa xử lý nằm ở [02-edge-case.md](02-edge-case.md).

## Kiểm tra dùng chung

Lỗi luôn có dạng `{ code, message, details }`: `code` cố định để giao diện dựa vào, `message` là câu tiếng Việt để hiện cho người dùng.

| Việc | Điều kiện | Mã lỗi khi sai |
| --- | --- | --- |
| Dữ liệu gửi lên | Thiếu thông tin, sai kiểu hoặc gửi thừa thông tin lạ đều bị từ chối; `details` ghi rõ mục nào sai | `VALIDATION_FAILED` |
| Đăng nhập | Chưa đăng nhập, hoặc phiên đăng nhập đã hết hạn | `UNAUTHORIZED` |
| Vai trò | API của vai trò nào chỉ vai trò đó gọi được | `ROLE_NOT_ALLOWED`, `FORBIDDEN` |
| Số điện thoại tài khoản | Số di động Việt Nam, nhận dạng 0, 84 hoặc +84, lưu thành +84 | `VALIDATION_FAILED` |
| Số liên hệ | Số di động hoặc số bàn Việt Nam | `VALIDATION_FAILED` |
| Ảnh | JPG, PNG hoặc WebP, tối đa 5 MB, nhận dạng theo nội dung file chứ không theo tên | `FILE_REQUIRED`, `UNSUPPORTED_IMAGE`, `PAYLOAD_TOO_LARGE` |
| Chữ | Không chứa ký tự rỗng (NUL), vì cơ sở dữ liệu không lưu được | `VALIDATION_FAILED` |
| Thời gian | Đúng chuẩn ISO 8601 có múi giờ, ví dụ `2027-01-31T18:30:00+07:00`; phút chỉ là 00 hoặc 30; ngày phải có thật (30/02 bị từ chối) | `VALIDATION_FAILED` |
| Ô tìm kiếm | 1 đến 100 ký tự, không phân biệt chữ hoa, chữ thường; số điện thoại gõ kiểu 09 hay +84 đều được, cần ít nhất 3 số | `VALIDATION_FAILED` |
| Danh sách | Trang từ 1 đến 100.000, mỗi trang 1 đến 100 dòng; chỉ sắp xếp được theo các cột cho phép. Trang sau trang cuối trả danh sách rỗng nhưng vẫn đúng tổng số | `VALIDATION_FAILED` |
| Lỗi khác | Không tìm thấy đường dẫn, lỗi không lường trước | `NOT_FOUND`, `REQUEST_FAILED`, `INTERNAL_ERROR` |

## Tài khoản (mọi vai trò)

### Tính năng

| Mã | Tính năng | Tiêu chí chấp nhận | Tình trạng |
| --- | --- | --- | --- |
| TK-01 | Đăng ký bằng số điện thoại và mật khẩu | Phải nhập đúng OTP; mỗi số chỉ có một tài khoản; tài khoản mới luôn là người dùng; lượt đặt cũ của số đó khi còn là guest hiện trong lịch đặt | Đã có; nối lượt đặt cũ của guest ở bước 5 |
| TK-02 | Đăng nhập, đăng xuất, quên và đổi mật khẩu | Sai mật khẩu 5 lần thì khóa đăng nhập 15 phút; đặt lại mật khẩu qua OTP | Đã có |
| TK-04 | Hồ sơ người dùng | Có tên, ảnh, khu vực, vị trí sở trường; người dùng khác không thấy số điện thoại, chủ sân chỉ thấy số của người đã đặt sân mình | Đã có |
| TK-05 | Xóa tài khoản | Người dùng không xóa được khi còn lượt đặt chưa đá hoặc đang là trưởng đội; chủ sân không xóa được khi còn lượt đặt chưa đá, cọc chưa chuyển hoặc khiếu nại chưa giải quyết | Đã có; các điều kiện chặn còn lại ở bước 5, 6, 8, 9 |

Người dùng, chủ sân và Admin đều xem được tài khoản đang đăng nhập qua `GET /me`. Admin không sửa hồ sơ và không tự xóa tài khoản.

### Kiểm tra dữ liệu

| Việc | Điều kiện | Mã lỗi khi sai |
| --- | --- | --- |
| Gửi OTP | Cách nhau 60 giây, tối đa 5 lần mỗi giờ cho một số và 30 lần mỗi giờ cho một mạng (IP). Giới hạn theo số chỉ tính mã đã gửi; giới hạn theo mạng tính cả lần bị từ chối | `OTP_LIMIT_REACHED` |
| Nhập OTP | 6 số, sống 5 phút, sai 5 lần thì hủy mã; mã đăng ký không dùng để đặt lại mật khẩu | `OTP_INCORRECT`, `OTP_EXPIRED` |
| Đăng ký | Số chưa có tài khoản; mật khẩu 8 đến 128 ký tự; bắt buộc đồng ý cả điều khoản và cách dùng dữ liệu cá nhân | `PHONE_ALREADY_REGISTERED` |
| Đăng nhập | Gửi số điện thoại hoặc email (email chỉ tài khoản mẫu mới có). Sai 5 lần thì khóa 15 phút, đếm chung cho số điện thoại và email. Không nói rõ sai tài khoản hay sai mật khẩu | `INVALID_CREDENTIALS`, `LOGIN_LOCKED` |
| Quên mật khẩu | Số phải có tài khoản; đặt lại xong thì mọi phiên bị đăng xuất | `ACCOUNT_NOT_FOUND` |
| Đổi mật khẩu | Phải đúng mật khẩu hiện tại; các thiết bị khác bị đăng xuất | `INVALID_CREDENTIALS` |
| Phiên đăng nhập | Mã truy cập (access token) sống 15 phút; mã gia hạn (refresh token) sống 30 ngày và chỉ dùng một lần, dùng lại thì bị đăng xuất, kể cả khi hai lần dùng cùng lúc | `SESSION_EXPIRED` |
| Hồ sơ | Tên 2 đến 50 ký tự; khu vực phải có trong danh mục; vị trí là thủ môn, hậu vệ, tiền vệ hoặc tiền đạo | `AREA_NOT_FOUND`, `USER_NOT_FOUND` |
| Xóa tài khoản | Chủ sân còn lượt đặt chưa đá thì chưa xóa được. Xóa xong thì xóa dữ liệu cá nhân, số điện thoại đăng ký lại được | `BOOKINGS_AFFECTED` |

## Guest

Guest tìm sân và đặt sân mà không cần tài khoản. Guest chỉ xác minh số điện thoại một lần cho mỗi lượt đặt, để chủ sân liên hệ được và tránh đặt ảo.

### Các bước

**Tìm và xem sân**

1. Guest mở web. Web hỏi quyền vị trí; nếu từ chối, guest chọn tỉnh thành và phường xã (SB-01).
2. Lọc theo loại sân, ngày giờ, giá, còn trống; xem dạng danh sách hoặc bản đồ (SB-02, SB-03).
3. Mở chi tiết cụm sân để xem ảnh, địa chỉ, giờ mở cửa, bảng giá (SB-04).
4. Chọn ngày và loại sân để xem giờ nào trống, giờ nào đã đầy (SB-05).

**Đặt sân không cần tài khoản**

1. Chọn giờ trống và thời lượng, xem tổng tiền và tiền cọc rồi bấm Đặt sân.
2. Nhập tên, số điện thoại và đồng ý cách dùng dữ liệu cá nhân.
3. Nhập mã OTP gửi về số đó. OTP đúng thì hệ thống tự kiểm tra sân trống và báo ngay: còn thì tự xếp sân con, giữ chỗ 10 phút; hết thì gợi ý giờ trống gần nhất (SB-06, QT-25).
4. Quét mã QR để trả cọc. Nhận được tiền, hệ thống báo đặt sân thành công trên màn hình và gửi SMS cho guest (SB-07, TB-02).
5. Đến sân đá và trả phần tiền còn lại tại sân.

**Xem và hủy giờ đã đặt**

1. Mở đường dẫn riêng trong SMS để xem trạng thái, giờ đá, địa chỉ và số liên hệ của sân (SB-10).
2. Mất đường dẫn thì vào Tra cứu lịch đặt, nhập số điện thoại và OTP.
3. Hủy theo cùng chính sách hoàn cọc như người dùng.

### Tính năng

| Mã | Tính năng | Tiêu chí chấp nhận | Tình trạng |
| --- | --- | --- | --- |
| SB-01 | Xem sân xung quanh | Có vị trí thì xếp theo khoảng cách; từ chối vị trí vẫn tìm được theo khu vực | Đã có |
| SB-02 | Tìm sân trong thành phố | Lọc theo tỉnh thành, phường xã, loại sân, ngày giờ, khoảng giá, còn trống | Đã có |
| SB-03 | Xem trên bản đồ | Bấm vào điểm trên bản đồ mở thẻ tóm tắt cụm sân | Đã có |
| SB-04 | Xem chi tiết cụm sân | Có ảnh, địa chỉ, giờ mở cửa, loại và số sân con, bảng giá, tiện ích | Đã có |
| SB-05 | Xem khung giờ trống | Theo ngày và loại sân; chỉ hiện trống hoặc đã đầy, không lộ tên người đặt | Đã có |
| SB-06 | Đặt sân, hệ thống tự kiểm tra | Thấy tổng tiền, tiền cọc và chính sách hoàn cọc trước khi đặt; bấm Đặt sân là thấy ngay còn hay hết, còn thì được giữ chỗ, hết thì được gợi ý giờ khác; guest nhập tên, số điện thoại và OTP; chỉ trưởng đội đặt được dưới tên đội | Bước 5 |
| SB-07 | Trả cọc online | Mã QR có sẵn số tiền và mã đặt sân; có đồng hồ đếm ngược; trang tự báo đặt sân thành công khi nhận được tiền, không cần gửi ảnh chuyển khoản | Bước 5 |
| SB-10 | Tra cứu lịch đặt và hủy | Mở bằng đường dẫn riêng khó đoán, hoặc số điện thoại và OTP; chỉ thấy lượt đặt của số đó; cùng chính sách hoàn cọc với người dùng | Bước 7 |
| SB-11 | Gửi khiếu nại | Chỉ gửi được từ lượt đặt của chính mình; bắt buộc chọn loại vấn đề và mô tả; loại tiền cọc tới Admin, loại khác tới chủ sân; xem được trả lời và trạng thái | Bước 9 |

SB-03 đã có dữ liệu tọa độ, phần vẽ bản đồ do giao diện (frontend) làm.

### Kiểm tra dữ liệu

| Việc | Điều kiện | Mã lỗi khi sai |
| --- | --- | --- |
| Tìm theo vị trí | Vĩ độ và kinh độ phải gửi cùng nhau | `VALIDATION_FAILED` |
| Sắp xếp sân | Theo khoảng cách, tên hoặc giá; theo khoảng cách thì phải có vị trí | `LOCATION_REQUIRED` |
| Lọc theo giờ | Giờ bắt đầu và thời lượng phải gửi cùng nhau; lọc "còn trống" bắt buộc có giờ | `TIME_REQUIRED` |
| Lọc theo giá | Giá mỗi giờ, từ 0 đến 100.000.000. Có chọn giờ thì so với giá của đúng trận đó, qua nhiều khung giá thì lấy trung bình theo giờ; không chọn giờ thì chỉ cần một khung giá phù hợp. Chỉ tính loại sân mà cụm sân đang có | `VALIDATION_FAILED` |
| Giờ đặt được | Đặt trước ít nhất 2 giờ và không quá 30 ngày (QT-05); nằm trong giờ mở cửa; đúng thời lượng sân bật | không có |
| Xem chi tiết sân | Cụm sân đang ẩn thì coi như không có | `VENUE_NOT_FOUND` |

Giờ không hợp lệ không báo lỗi mà chỉ không hiện trong danh sách giờ trống.

## Người dùng

Người dùng làm được mọi việc của guest mà không phải nhập lại OTP, và có thêm lịch đặt, đội, chat.

### Các bước

**Đặt sân**

1. Chọn cụm sân, loại sân, ngày, giờ và thời lượng.
2. Chọn đặt cho cá nhân hoặc cho đội, xem tổng tiền và tiền cọc rồi bấm Đặt sân (SB-06).
3. Hệ thống tự kiểm tra sân trống và báo ngay trên màn hình. Còn thì tự xếp sân con và giữ chỗ 10 phút; hết thì gợi ý giờ trống gần nhất.
4. Quét mã QR để trả cọc. Nhận được tiền, hệ thống báo đặt sân thành công. Quá 10 phút chưa trả thì báo mất chỗ và mở lại khung giờ (SB-07, TB-02).
5. Đến sân đá và trả phần tiền còn lại tại sân.

**Xem và hủy giờ đã đặt**

1. Mở Lịch đặt của tôi để xem các giờ sắp đá và đã đá (SB-08).
2. Hủy trước mốc hủy do sân khai báo, ví dụ 24 giờ trước giờ đá, thì được hoàn đủ cọc. Hủy sau mốc đó thì cọc thuộc về chủ sân. Màn hình hủy nói rõ điều này trước khi xác nhận.
3. Khi được hoàn cọc, người đặt nhập tài khoản ngân hàng nhận tiền, hệ thống tự chuyển lại (DS-09).
4. Hủy xong, khung giờ trống lại ngay và chủ sân nhận thông báo.

**Gửi khiếu nại**

1. Mở lượt đặt, bấm Khiếu nại. Guest mở từ đường dẫn trong SMS hoặc trang Tra cứu lịch đặt (SB-11).
2. Chọn loại vấn đề, mô tả và thêm ảnh nếu có.
3. Vấn đề ở sân được gửi tới chủ sân. Vấn đề về tiền cọc được gửi tới Admin.
4. Xem trả lời và trạng thái ngay trong lượt đặt: Mới, Đang xử lý hoặc Đã giải quyết.

**Hồ sơ, chat và thông báo**

1. Sửa tên, ảnh, khu vực, vị trí sở trường (TK-04); đổi mật khẩu hoặc xóa tài khoản (TK-02, TK-05).
2. Nhắn tin với chủ sân từ chính lượt đặt đó (CH-03).
3. Xem thông báo và bấm vào để mở đúng lượt đặt, đội hoặc phòng chat.
4. Muốn kinh doanh sân thì gửi yêu cầu cấp quyền chủ sân (TK-06).

### Tính năng

Gồm các tính năng của guest (trừ SB-10) và:

| Mã | Tính năng | Tiêu chí chấp nhận | Tình trạng |
| --- | --- | --- | --- |
| TK-06 | Yêu cầu quyền chủ sân | Gửi từ trang hồ sơ kèm tên và địa chỉ sân; hệ thống tự kiểm tra sân có trên Google Maps không; không tìm thấy thì chưa cấp quyền được; người gửi xem được trạng thái chờ hoặc đã cấp | Đã có |
| SB-08 | Xem lịch đặt và hủy | Tách giờ sắp đá và đã đá; trước khi hủy hiện rõ có được hoàn cọc không; xem được tình trạng hoàn cọc | Chưa gán bước (EC-17), hủy ở bước 6 |
| CH-03 | Chat giữa người dùng đã đặt và chủ sân | Tự tạo khi người dùng đặt sân thành công; đóng 7 ngày sau giờ đá, vẫn xem lại được; guest không có phòng chat | Bước 8 |
| CH-05 | Gửi chữ và ảnh theo thời gian thực | Có đã xem và số tin chưa đọc; mất mạng thì gửi tiếp khi có lại, không gửi trùng | Bước 8 |

### Kiểm tra dữ liệu

| Việc | Điều kiện | Mã lỗi khi sai |
| --- | --- | --- |
| Gửi yêu cầu làm chủ sân | Chỉ tài khoản người dùng; tên sân 2 đến 100 ký tự, địa chỉ 5 đến 200 ký tự; mỗi lúc chỉ một yêu cầu đang chờ | `ALREADY_OWNER`, `OWNER_REQUEST_PENDING` |
| Sân không có trên Google Maps | Yêu cầu giữ ở trạng thái chờ; đưa sân lên Google Maps rồi gửi lại thì hệ thống kiểm tra lại | không có |
| Google Maps bị lỗi | Không ghi yêu cầu, báo thử lại sau | `MAPS_UNAVAILABLE` |
| Xem yêu cầu | Chưa từng gửi thì báo không có | `OWNER_REQUEST_NOT_FOUND` |

## Trưởng đội

Trưởng đội là người dùng có thêm quyền trong đội của mình. Toàn bộ phần này làm ở bước 8, nên chưa có phần kiểm tra dữ liệu; quy tắc sẽ áp dụng là QT-09 và QT-10.

### Các bước

1. Tạo đội với tên, loại sân hay đá, trình độ, khu vực. Người tạo là trưởng đội (DB-01, DB-02).
2. Mời thành viên hoặc duyệt người xin vào (DB-03).
3. Gán vị trí trên sân cho từng người (DB-04).
4. Cả đội nhắn tin trong phòng chat đội (CH-01).
5. Trưởng đội đặt sân dưới tên đội; thành viên đều thấy lịch đá.
6. Trưởng đội chuyển quyền trước khi rời đội, hoặc giải tán khi không còn lượt đặt chưa đá (DB-06 đến DB-08).

### Tính năng

| Mã | Tính năng | Tiêu chí chấp nhận | Tình trạng |
| --- | --- | --- | --- |
| DB-01 | Tạo đội | Bắt buộc có tên, loại sân hay đá (5, 7, 11), trình độ, khu vực; người tạo là trưởng đội | Bước 8 |
| DB-02 | Khai trình độ | Năm mức: Yếu, Trung bình yếu, Trung bình, Khá, Giỏi; trưởng đội tự chọn và sửa được | Bước 8 |
| DB-03 | Mời và duyệt thành viên | Mời qua đường dẫn hoặc số điện thoại; người xin vào chờ trưởng đội duyệt | Bước 8 |
| DB-04 | Gán vị trí thành viên | Thủ môn, hậu vệ, tiền vệ, tiền đạo; một vị trí chính, tối đa hai vị trí phụ | Bước 8 |
| DB-06 | Chuyển quyền trưởng đội | Người nhận là thành viên và bấm đồng ý; đội luôn có đúng một trưởng đội | Bước 8 |
| DB-07 | Rời đội, xóa thành viên | Trưởng đội phải chuyển quyền trước khi rời | Bước 8 |
| DB-08 | Giải tán đội | Chỉ khi không còn lượt đặt chưa đá; lịch sử đặt sân vẫn giữ | Bước 8 |
| DB-09 | Trang đội | Hiện tên, trình độ, loại sân, khu vực, thành viên và vị trí | Bước 8 |
| CH-01 | Phòng chat đội | Tự tạo cùng đội; vào đội là có quyền, rời đội là mất quyền | Bước 8 |

## Chủ sân

Chủ sân khai báo sân một lần, sau đó làm việc chủ yếu trên một màn hình lịch. Giờ khách đặt trên web tự hiện ở đó, cạnh khách ngoài và giờ bảo trì. Chủ sân không có bước nhận hay duyệt.

### Các bước

**Thiết lập sân**

1. Tài khoản đã được cấp quyền khai thông tin kinh doanh (CS-01).
2. Tạo cụm sân với địa chỉ, vị trí bản đồ, ảnh, giờ mở cửa từng ngày (CS-02).
3. Khai báo sân con và sân ghép (CS-03, CS-04).
4. Đặt bảng giá (CS-05), khai báo mức cọc, mốc hủy và tài khoản ngân hàng nhận tiền (CS-11).
5. Bật hiển thị. Hệ thống kiểm tra đủ thông tin, thiếu mục nào thì chỉ ra mục đó.

**Giờ đặt trên web tự lên lịch**

1. Khách trả cọc xong, hệ thống tự ghi vào lịch sân: tên và số điện thoại người đặt, nhãn Guest hoặc tên đội, giờ, sân con, tiền cọc. Chủ sân không phải bấm gì (DS-01).
2. Hệ thống đã tự xếp sân con; chủ sân đổi được sang sân cùng loại đang trống (DS-02, DS-05).
3. Khi cần trao đổi, nhắn tin với người dùng (CH-03) hoặc gọi điện cho guest.
4. Sân gặp sự cố thì hủy giờ đó kèm lý do. Hệ thống báo cho người đặt và người đặt được hoàn 100% cọc (DS-06).
5. Hệ thống tự hoàn cọc cho khách hoặc chuyển cọc cho chủ sân. Chủ sân chỉ theo dõi (DS-09).

**Vận hành lịch hằng ngày**

1. Xem lịch theo ngày hoặc tuần: sân nào, giờ nào, đội nào đặt, còn trống hay đã đầy (CS-06).
2. Nhập khách ngoài ngay trên ô trống của lịch (CS-08).
3. Khóa khung giờ khi bảo trì hoặc nghỉ (CS-07).
4. Tìm lại một lượt đặt cũ hoặc đã hủy trong danh sách lượt đặt (CS-12).

**Sau giờ đá và doanh thu**

1. Ghi số tiền thu tại sân và đánh dấu Hoàn tất, hoặc đánh dấu Không đến (DS-07).
2. Xem doanh thu theo ngày, tuần, tháng, theo sân con (DT-01).
3. Mở từ tổng số xuống danh sách lượt đặt để kiểm tra (DT-03).

**Giải quyết khiếu nại**

1. Khiếu nại mới hiện trên trang quản lý, kèm lượt đặt, người gửi, mô tả và ảnh (DS-10).
2. Chủ sân trả lời, gọi điện hoặc chat với người đặt để thống nhất cách giải quyết.
3. Chủ sân ghi kết quả và đánh dấu Đã giải quyết. Người đặt nhận thông báo.
4. Nếu cần trả lại tiền sân đã thu, chủ sân tự trả cho khách, vì web không giữ khoản này.

### Tính năng

| Mã | Tính năng | Tiêu chí chấp nhận | Tình trạng |
| --- | --- | --- | --- |
| CS-01 | Khai báo thông tin chủ sân | Phải có tên kinh doanh và số liên hệ trước khi bật hiển thị cụm sân | Đã có |
| CS-02 | Quản lý cụm sân | Mỗi tài khoản một cụm sân, khớp với địa điểm đã kiểm tra trên Google Maps; sửa địa chỉ, vị trí, ảnh, tiện ích, giờ mở cửa từng ngày; tự bật hoặc tắt hiển thị | Đã có |
| CS-03 | Quản lý sân con | Có tên, loại 5, 7 hoặc 11, trạng thái hoạt động hoặc bảo trì | Đã có |
| CS-04 | Khai báo sân ghép | Đặt sân ghép thì khóa các sân thành phần và ngược lại | Đã có |
| CS-05 | Bảng giá | Theo loại sân, ngày trong tuần, khung giờ và ngày lễ; giá tính theo giờ; lượt đặt qua nhiều khung giá thì tính theo số phút ở mỗi khung; danh sách ngày lễ có sẵn trong hệ thống, chưa đặt giá lễ thì dùng giá ngày thường | Đã có |
| CS-06 | Lịch tổng quan | Xem theo ngày và tuần; mỗi ô cho biết trống, chờ cọc, đã đặt kèm tên, hoặc bảo trì | Đã có |
| CS-07 | Khóa khung giờ | Không khóa được giờ đã có người đặt | Đã có |
| CS-08 | Nhập khách ngoài | Chỉ cần tên và giờ, số điện thoại tùy chọn; cũng bị chặn nếu trùng giờ | Đã có |
| CS-11 | Khai báo cọc và mốc hủy | Chủ sân nhập mức cọc, mốc hủy tính bằng giờ trước giờ đá và tài khoản nhận tiền; thiếu một mục thì không bật hiển thị được; không có nút tắt cọc | Đã có |
| CS-12 | Danh sách lượt đặt | Thấy mọi lượt đặt của sân mình, gồm cả lượt đã hủy và hết hạn; tìm theo mã, tên, số điện thoại; lọc theo ngày đá, sân con, trạng thái, nguồn; có sắp xếp và chia trang | Đã có |
| DS-01 | Lịch sân tự cập nhật | Giờ vừa đặt và đã trả cọc hiện ngay trên lịch, không cần tải lại trang; phân biệt được guest, người dùng và đội; không có nút nhận hay duyệt | Bước 7 |
| DS-02 | Tự động xếp sân con | Hệ thống chọn một sân con đúng loại đang trống, ưu tiên sân không làm khóa thêm sân khác; hết sân thì không cho đặt | Bước 5 |
| DS-05 | Đổi sân con sau khi đã đặt | Cùng loại, cùng giờ, không tăng giá; người đặt nhận thông báo | Chưa gán bước (EC-17) |
| DS-06 | Hủy giờ đã đặt | Bắt buộc nêu lý do; người đặt nhận thông báo ngay; tự tạo khoản hoàn 100% cọc | Đã có hủy; hoàn cọc ở bước 6, thông báo ở bước 7 |
| DS-07 | Ghi nhận sau giờ đá | Đánh dấu Hoàn tất kèm số tiền thu tại sân, hoặc Không đến | Chưa gán bước (EC-17) |
| DS-09 | Theo dõi tiền cọc | Mỗi lượt đặt cho thấy cọc đang được giữ, đã hoàn cho khách hay đã chuyển cho chủ sân, kèm số tiền và thời điểm; chủ sân không phải tự chuyển tiền | Bước 6 |
| DS-10 | Giải quyết khiếu nại | Danh sách trên trang quản lý, lọc theo trạng thái; trả lời được trong khiếu nại; phải ghi kết quả mới đánh dấu Đã giải quyết được; chỉ thấy khiếu nại của sân mình | Bước 9 |
| DT-01 | Tổng quan doanh thu | Theo ngày, tuần, tháng; lọc theo sân con và nguồn đặt (web hoặc khách ngoài) | Bước 9 |
| DT-02 | Tách nguồn tiền | Tách cọc hệ thống đang giữ, cọc đã chuyển cho chủ sân, cọc đã hoàn và tiền thu tại sân | Bước 9 |
| DT-03 | Chi tiết theo lượt đặt | Tổng danh sách lượt đặt phải khớp tổng doanh thu | Bước 9 |

Doanh thu bằng tổng tiền cọc và tiền thu tại sân của các lượt đặt Hoàn tất, cộng tiền cọc giữ lại từ lượt Không đến hoặc hủy muộn. Tiền cọc của trận chưa đá hiện riêng, chưa tính vào doanh thu.

### Kiểm tra dữ liệu khi khai báo sân

| Việc | Điều kiện | Mã lỗi khi sai |
| --- | --- | --- |
| Thông tin cụm sân | Tên kinh doanh và tên sân 2 đến 100 ký tự; địa chỉ 5 đến 200; tối đa 20 tiện ích, mỗi tiện ích 1 đến 50 ký tự; thời lượng chọn trong 60, 90, 120 phút; phường, xã có trong danh mục | `WARD_NOT_FOUND`, `VALIDATION_FAILED` |
| Vị trí | Cách vị trí đã xác minh trên Google Maps không quá 500 m | `LOCATION_TOO_FAR`, `MAPS_UNAVAILABLE` |
| Ảnh cụm sân | Tối đa 10 ảnh; ảnh đầu tiên là ảnh đại diện | `TOO_MANY_IMAGES`, `IMAGE_NOT_FOUND` |
| Giờ mở cửa | Theo bước 30 phút, được mở qua đêm, hai ngày liền nhau không chồng giờ; còn lượt đặt bị ảnh hưởng thì chưa đổi được (QT-08) | `HOURS_OVERLAP`, `BOOKINGS_AFFECTED` |
| Bật hiển thị | Đủ thông tin kinh doanh, vị trí, ảnh, thời lượng, giờ mở cửa, sân con, giá phủ hết giờ mở cửa, cọc và tài khoản nhận tiền. Đang hiển thị thì không lưu được thay đổi làm thiếu mục nào | `VENUE_INCOMPLETE` |
| Sân con | Tên 1 đến 50 ký tự, không trùng trong cụm; loại 5, 7 hoặc 11; không đổi loại sau khi tạo | `PITCH_NAME_TAKEN`, `PITCH_NOT_FOUND` |
| Sân ghép | Từ 2 đến 10 sân nhỏ hơn, cùng cụm, không phải sân ghép | `INVALID_COMPONENTS` |
| Xóa sân con | Không đang thuộc sân ghép và chưa từng có lượt đặt | `PITCH_IN_COMBINED`, `PITCH_HAS_BOOKINGS` |
| Ngưng sân con | Không còn lượt đặt chưa đá bị ảnh hưởng | `BOOKINGS_AFFECTED` |
| Bảng giá | Giá mỗi giờ là bội số của 1.000 đồng, từ 1.000 đến 100.000.000; theo bước 30 phút; tối đa 500 dòng; không chồng nhau và không qua nửa đêm trong một dòng. Giờ chưa có giá được trả về để nhắc | `PRICES_OVERLAP`, `PRICE_CROSSES_MIDNIGHT` |
| Cọc và mốc hủy | Cọc 10% đến 50%, mốc hủy 2 đến 48 giờ | `DEPOSIT_SETTINGS_OUT_OF_RANGE` |
| Tài khoản nhận tiền | Mã ngân hàng 6 số; số tài khoản 6 đến 19 chữ hoặc số; tên 2 đến 100 ký tự. Số tài khoản được mã hóa, chỉ hiện 4 số cuối | `VALIDATION_FAILED` |

### Kiểm tra dữ liệu khi vận hành lịch

| Việc | Điều kiện | Mã lỗi khi sai |
| --- | --- | --- |
| Xem lịch | Theo 1 ngày hoặc 7 ngày | `VALIDATION_FAILED` |
| Danh sách lượt đặt | Ngày bắt đầu không sau ngày kết thúc; trạng thái và nguồn phải có trong danh mục; chỉ thấy lượt đặt của sân mình | `INVALID_TIME`, `VALIDATION_FAILED` |
| Nhập khách ngoài | Tên 1 đến 100 ký tự, số điện thoại tùy chọn; nằm trong giờ mở cửa, đúng thời lượng đã bật, không quá 30 ngày tới và chưa kết thúc; không bị giới hạn 2 giờ | `INVALID_TIME` |
| Sân con khi nhập khách | Đang hoạt động và khung giờ đã có giá | `PITCH_INACTIVE`, `PRICE_NOT_SET` |
| Trùng giờ | Chặn ở cơ sở dữ liệu, tính cả sân ghép và sân thành phần (QT-01) | `SLOT_UNAVAILABLE` |
| Khóa giờ | Lý do 1 đến 200 ký tự; giờ đã có người đặt thì phải đổi sân hoặc hủy trước | `SLOT_UNAVAILABLE`, `BLOCK_NOT_FOUND` |
| Hủy lượt đặt | Lý do 3 đến 300 ký tự; chỉ hủy được lượt còn hiệu lực của sân mình | `BOOKING_NOT_CANCELLABLE`, `BOOKING_NOT_FOUND` |

## Admin

Admin có hai màn hình: cấp quyền chủ sân, và tiền cọc (khoản bị lệch, số dư ví chi). Admin không sửa được sân, giá, lượt đặt hay doanh thu.

### Các bước

1. Đăng nhập, mở danh sách yêu cầu làm chủ sân.
2. Mở một yêu cầu, gọi số điện thoại của sân hiện trên Google Maps để xác minh.
3. Ghi kết quả rồi cấp quyền, hoặc từ chối kèm lý do. Cấp xong hệ thống tạo sẵn cụm sân cho chủ sân.
4. Khoản tiền lệch: đối chiếu rồi gắn đúng lượt đặt, hoàn hoặc chuyển lại kèm lý do.
5. Được báo khi ví chi sắp thiếu tiền để nạp thêm.

### Tính năng

| Mã | Tính năng | Tiêu chí chấp nhận | Tình trạng |
| --- | --- | --- | --- |
| AD-01 | Admin cấp quyền chủ sân | Admin gọi số điện thoại của sân trên Google Maps và ghi kết quả xác minh trước khi cấp; chỉ cấp khi tài khoản không còn trong đội và không còn lượt đặt chưa đá; cấp xong thì mất chức năng người dùng | Đã có; chặn khi còn lượt đặt ở bước 5, còn trong đội ở bước 8 |
| AD-05 | Admin xử lý tiền lệch | Có danh sách khoản lệch và khiếu nại về tiền cọc; gắn được khoản tiền vào đúng lượt đặt, hoàn cho khách hoặc chuyển lại cho chủ sân; bắt buộc nêu lý do và ghi nhật ký; không sửa được giá, lịch hay doanh thu | Bước 6 |
| AD-06 | Admin theo dõi ví chi | Thấy số dư ví chi và tổng tiền sắp phải hoàn, chuyển; số dư không đủ thì được báo để nạp thêm; thiếu tiền thì hoàn cho khách trước | Bước 6 |

### Kiểm tra dữ liệu

| Việc | Điều kiện | Mã lỗi khi sai |
| --- | --- | --- |
| Tạo tài khoản Admin | Chỉ bằng lệnh trên máy chủ, không có API; mật khẩu từ 12 ký tự | không có |
| Cấp quyền | Sân phải có trên Google Maps; sân chưa thuộc chủ sân khác; ghi kết quả xác minh 5 đến 500 ký tự | `VENUE_NOT_ON_MAPS`, `VENUE_ALREADY_OWNED` |
| Lọc danh sách yêu cầu | Ngày bắt đầu không sau ngày kết thúc | `INVALID_TIME` |
| Từ chối | Lý do 5 đến 500 ký tự, người gửi xem được | `VALIDATION_FAILED` |
| Hai Admin cùng xử lý | Chỉ người trước có hiệu lực | `OWNER_REQUEST_DECIDED`, `OWNER_REQUEST_NOT_FOUND` |

## Hệ thống tự làm

### Giữ cọc và chuyển tiền

Làm ở bước 5 và 6.

Hệ thống chỉ giữ tiền cọc. Phần tiền sân còn lại chủ sân tự thu tại sân.

1. Khách trả cọc qua mã QR của payOS, payOS báo về, hệ thống đối chiếu mã đặt sân và số tiền rồi báo đặt sân thành công.
2. Khách hủy trước mốc hủy hoặc chủ sân hủy: hệ thống hoàn đủ cọc cho khách.
3. Qua mốc hủy mà khách không hủy: cọc thuộc về chủ sân. Hệ thống vẫn giữ đến khi hết giờ đá, vì chủ sân vẫn có thể hủy.
4. Ngày làm việc kế tiếp sau trận, hệ thống chuyển cọc cho chủ sân kèm danh sách lượt đặt.
5. Mỗi ngày hệ thống so khớp với payOS. Khoản lệch được giữ lại để Admin kiểm tra, rồi gắn đúng lượt đặt, hoàn hoặc chuyển lại (AD-05).

Việc thu, hoàn và chuyển cọc đi qua payOS. Lệnh chuyển tiền lấy từ một ví chi riêng phải nạp trước, nên Admin cần giữ đủ số dư (AD-06). Cách tích hợp nằm ở [04-ky-thuat.md](04-ky-thuat.md#tích-hợp-payos).

## Quy tắc nghiệp vụ

Mọi quy tắc được kiểm tra ở máy chủ. Các con số là đề xuất ban đầu và chỉnh được trong cấu hình.

| Mã | Quy tắc | Tình trạng |
| --- | --- | --- |
| QT-01 | Một sân con không có hai lượt đặt còn hiệu lực trùng giờ, tính cả sân ghép và sân thành phần | Đã có |
| QT-02 | Lượt Chờ cọc cũng giữ chỗ như lượt Đã đặt, cho đến khi hết thời gian chờ trả cọc | Bước 5 |
| QT-03 | Giờ đá nằm trọn trong giờ mở cửa; cho phép ca qua nửa đêm nếu cụm sân mở qua đêm | Đã có |
| QT-04 | Giờ bắt đầu theo bước 30 phút; thời lượng 60, 90 hoặc 120 phút, chủ sân bật theo cụm sân | Đã có |
| QT-05 | Đặt trước ít nhất 2 giờ và không quá 30 ngày; chủ sân nhập khách ngoài không bị giới hạn 2 giờ | Đã có |
| QT-06 | Mỗi số điện thoại có tối đa 3 lượt Chờ cọc cùng lúc, tính chung guest và người dùng | Bước 5 |
| QT-07 | Giá, tỉ lệ cọc và chính sách hoàn cọc được chụp lại lúc đặt, thay đổi sau đó không ảnh hưởng lượt đã đặt | Giá đã có; cọc ở bước 5 |
| QT-08 | Đổi giờ mở cửa hoặc ngưng sân con phải đổi sân hoặc hủy hết các giờ đã đặt bị ảnh hưởng trước | Đã có |
| QT-09 | Tên đội từ 3 đến 50 ký tự, không trùng trong cùng tỉnh thành | Bước 8 |
| QT-10 | Một người tham gia tối đa 5 đội và làm trưởng tối đa 2 đội | Bước 8 |
| QT-25 | Guest chỉ được giữ chỗ sau khi OTP đúng; đang nhập OTP thì chưa giữ chỗ | Bước 5 |
| QT-26 | Mọi lượt đặt trên web đều phải trả cọc, ở mọi sân, đặt nguyên sân hay ghép đối; chủ sân không tắt được. Khách ngoài do chủ sân tự nhập thì không cần | Bước 5 |
| QT-15 | Lượt đặt chỉ thành Đã đặt khi máy chủ nhận được báo có tiền, hoặc hỏi lại đối tác thanh toán và thấy đã nhận đúng số tiền cọc; không dựa vào màn hình của người đặt | Bước 5 |
| QT-16 | Một giao dịch được báo nhiều lần chỉ ghi nhận một lần | Bước 5 |
| QT-17 | Tiền về sau khi hết giờ giữ chỗ: khung giờ còn trống thì vẫn đặt thành công, đã có người khác thì hoàn 100% cọc | Bước 5 |
| QT-22 | Tiền lưu bằng số nguyên VND; phần cọc lẻ làm tròn lên 1.000 đồng | Đã có; làm tròn cọc ở bước 5 |
| QT-27 | Chuyển thiếu thì chưa tính là đã đặt và báo số còn thiếu; hết giờ giữ chỗ vẫn thiếu thì hoàn lại. Chuyển thừa thì không nhận: chưa tính là đã đặt, báo ngay cho người đặt và hoàn lại toàn bộ số đã chuyển; còn giờ giữ chỗ thì được trả lại bằng mã QR mới. Tiền chuyển thêm sau khi đã đặt thành công cũng được hoàn lại, lượt đặt giữ nguyên | Bước 5, hoàn tiền ở bước 6 |
| QT-31 | Hủy trước mốc hủy của sân thì hoàn 100% cọc, sau mốc thì cọc thuộc về chủ sân. Đặt sân khi đã qua mốc hủy thì phải báo rõ là không được hoàn nếu hủy. Khách tự hủy được khi đang Chờ cọc: nhả chỗ ngay, tiền đã chuyển thiếu hoặc về sau đó thì hoàn 100% | Bước 6 |
| QT-33 | Cọc chỉ được chuyển cho chủ sân sau khi hết giờ đá; mỗi khoản cọc chỉ hoàn hoặc chuyển đúng một lần | Bước 6 |
| QT-35 | Khiếu nại về sân gửi được đến 7 ngày sau giờ đá và do chủ sân giải quyết, Admin không phân xử. Khiếu nại này không làm dừng việc chuyển cọc | Bước 9 |
| QT-36 | Khoản cọc bị lệch hoặc có khiếu nại về tiền cọc thì tạm giữ, chưa hoàn hay chuyển, cho đến khi Admin xử lý xong | Bước 6 |

### Thời hạn

| Thời hạn | Giá trị ban đầu | Ghi chú |
| --- | --- | --- |
| Giữ chỗ chờ trả cọc | 10 phút | Hết giờ mà chưa nhận được cọc thì nhả chỗ |
| Tỉ lệ cọc | 30% tiền sân | Chủ sân khai báo; giới hạn đề xuất từ 10% đến 50% |
| Mốc hủy được hoàn cọc | 24 giờ trước giờ đá | Chủ sân khai báo; giới hạn đề xuất từ 2 đến 48 giờ |
| Hệ thống hoàn cọc | Trong 24 giờ sau khi có tài khoản nhận | Chuyển lỗi thì thử lại và nhờ khách kiểm tra số tài khoản |
| Hệ thống chuyển cọc cho chủ sân | Ngày làm việc kế tiếp sau trận | Gộp các lượt đặt trong ngày thành một lần chuyển |
| Tự chuyển Hoàn tất | 2 giờ sau giờ kết thúc | Khi chủ sân chưa ghi nhận; tiền thu tạm lấy bằng giá lúc đặt, chủ sân sửa được |

## Thông báo

Làm ở bước 7.

| Mã | Sự kiện | Người nhận |
| --- | --- | --- |
| TB-01 | Có giờ vừa được đặt và đã trả cọc; chỉ để biết, không cần thao tác | Chủ sân |
| TB-02 | Đặt sân thành công, hoặc mất chỗ vì chưa trả cọc | Guest hoặc người dùng đã đặt; cả đội khi đặt cho đội thành công |
| TB-05 | Giờ đã đặt bị hủy hoặc đổi sân con | Bên còn lại |
| TB-15 | Cọc đã được hoàn, hoặc cọc đã chuyển cho chủ sân | Người đặt khi được hoàn, chủ sân khi được chuyển tiền |
| TB-17 | Có khiếu nại mới; nhắc lại sau 24 giờ nếu chưa trả lời | Chủ sân, hoặc Admin nếu là tiền cọc |
| TB-18 | Khiếu nại có trả lời hoặc đã giải quyết | Người gửi khiếu nại |
| TB-19 | Ví chi không đủ tiền cho các khoản sắp hoàn hoặc chuyển | Admin |
| TB-08 | Nhắc lịch trước 24 giờ và 2 giờ | Người dùng đã đặt, thành viên đội |
| TB-11 | Lời mời vào đội, xin vào đội, được duyệt | Trưởng đội, người liên quan |
| TB-12 | Tin nhắn mới khi không mở phòng chat | Thành viên phòng |
| TB-14 | Được cấp quyền chủ sân | Người yêu cầu |

Thông báo lưu trong web và gửi thêm thông báo đẩy của trình duyệt. SMS chỉ dùng cho OTP và để báo guest theo TB-02, TB-05, TB-15, TB-18, vì guest không có nơi nhận thông báo trên web.

## Kịch bản nghiệm thu

- [ ] Guest từ chối chia sẻ vị trí vẫn tìm được sân theo khu vực.
- [ ] Guest đặt sân với tên, số điện thoại và OTP rồi trả cọc: guest thấy đặt thành công và nhận SMS, giờ đó tự lên lịch sân, chủ sân không phải bấm gì.
- [ ] Guest nhập sai OTP: không giữ chỗ, khung giờ vẫn trống.
- [ ] Guest hủy trước mốc hủy bằng đường dẫn trong SMS: khung giờ trống lại, hệ thống hoàn đủ cọc.
- [ ] Guest đăng ký sau bằng cùng số điện thoại: thấy lại các giờ đã đặt.
- [ ] Hai người cùng đặt khung giờ cuối cùng: một người được giữ chỗ, người kia được báo hết sân ngay kèm giờ gợi ý.
- [ ] Đặt sân 7 ghép từ hai sân 5: cả hai sân 5 hiện đã đầy trong giờ đó.
- [ ] Người đặt không trả cọc trong 10 phút: người đặt được báo mất chỗ, khung giờ trống lại.
- [ ] Cọc về trễ khi khung giờ đã có người khác: người đặt được báo không còn sân, hệ thống hoàn đủ khoản cọc.
- [ ] Khách chuyển thừa tiền cọc: chưa tính là đã đặt, khách được báo ngay và được hoàn toàn bộ; quét mã QR mới, trả đúng số tiền thì đặt thành công.
- [ ] Ngân hàng báo cùng một giao dịch hai lần: hệ thống chỉ ghi nhận một lần.
- [ ] Chủ sân hủy một giờ đã đặt: người đặt nhận thông báo kèm lý do và được hoàn 100% cọc.
- [ ] Chủ sân chưa khai báo mức cọc, mốc hủy hoặc tài khoản nhận tiền: không bật hiển thị được cụm sân.
- [ ] Khách hủy sau mốc hủy: không được hoàn, sau giờ đá hệ thống chuyển cọc cho chủ sân.
- [ ] Yêu cầu cấp quyền với sân không có trên Google Maps: chưa cấp được quyền chủ sân.
- [ ] Khách khiếu nại mặt sân hỏng: khiếu nại hiện trên trang quản lý của đúng chủ sân, Admin không phải xử lý; chủ sân trả lời thì khách nhận thông báo.
- [ ] Tiền cọc vào mà không khớp lượt đặt nào: khoản đó hiện ở màn hình tiền lệch, Admin gắn đúng lượt đặt hoặc hoàn lại, nhật ký ghi rõ người làm và lý do.
- [ ] Chủ sân nhập khách ngoài: guest thấy khung giờ đó đã đầy ngay.
- [ ] Đội đặt sân: chủ sân thấy tên đội, mọi thành viên thấy lịch đá.
- [ ] Tổng doanh thu tháng khớp với tổng tiền đã thu trong danh sách lượt đặt.
- [ ] Tài khoản chủ sân không tạo được đội và không đặt sân được như người dùng.
- [ ] Chủ sân này không xem được lịch, lượt đặt hay doanh thu của chủ sân khác.
