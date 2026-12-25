# Bản cơ bản: guest, người dùng và chủ sân

25 thg 12, 2026

Guest và người dùng chọn giờ, hệ thống tự kiểm tra sân trống và báo kết quả ngay. Còn trống thì trả cọc online là có sân; hết thì hệ thống gợi ý giờ khác. Không ai phải gửi, nhận hay duyệt đơn: giờ đã đặt tự lên lịch của chủ sân. Phần tiền còn lại trả tại sân.

## Phạm vi

| Vai trò | Là ai | Chức năng trong bản cơ bản |
| --- | --- | --- |
| Guest | Chưa đăng nhập | Tìm sân, xem chi tiết và giờ trống, đặt sân bằng số điện thoại, xem và hủy giờ đã đặt, gửi khiếu nại, đăng ký, đăng nhập |
| Người dùng | Đã có tài khoản | Đặt sân không cần nhập lại OTP, xem toàn bộ lịch đặt, đặt dưới tên đội, thêm hồ sơ, lập đội, chat, thông báo trên web |
| Chủ sân | Tài khoản được cấp quyền | Khai báo sân, bảng giá, xem lịch sân tự cập nhật, khách ngoài, doanh thu, chat, giải quyết khiếu nại |

Mỗi tài khoản chỉ có một vai trò: người dùng hoặc chủ sân. Mỗi tài khoản chủ sân quản lý đúng một cụm sân. Tài khoản mới luôn là người dùng; Admin cấp quyền thì tài khoản chuyển hẳn thành chủ sân. Admin có hai màn hình: cấp quyền chủ sân, và tiền cọc, gồm khoản bị lệch do lỗi hệ thống và số dư ví chi.

### Để giai đoạn sau

Ghép đối và Elo, người chơi lẻ tìm đội, đánh giá sau trận. Thiết kế của các phần này nằm ở tab Giai đoạn sau.

### Thuật ngữ

- **Cụm sân:** một địa điểm kinh doanh, có địa chỉ và giờ mở cửa, gồm nhiều sân con.
- **Sân con:** một mặt sân cụ thể loại 5, 7 hoặc 11 người.
- **Sân ghép:** sân con tạo từ nhiều sân nhỏ, ví dụ hai sân 5 thành một sân 7.
- **Khung giờ:** khoảng thời gian đặt được trên một sân con.
- **Khách ngoài:** khách gọi điện hoặc đến trực tiếp, do chủ sân nhập vào lịch.
- Lượt đặt: một khung giờ đã có người đặt. Hệ thống tự ghi lại, không ai phải gửi hay duyệt.

## Flow của guest

Guest tìm sân và đặt sân mà không cần tài khoản. Guest chỉ xác minh số điện thoại một lần cho mỗi lượt đặt, để chủ sân liên hệ được và tránh đặt ảo.

*Diagram: Guest trả cọc xong là có sân, không cần tài khoản hay chờ duyệt (Flow của guest, từ tìm sân đến đá xong)*

Tìm sân xung quanh hoặc theo khu vực\
Xem chi tiết sân, giá, giờ mở cửa, giờ trống\
Chọn giờ trống, bấm Đặt sân\
Nhập tên, số điện thoại và mã OTP\
Hệ thống kiểm tra trống, giữ chỗ 10 phút\
Quét mã QR để trả tiền cọc\
Hệ thống báo có sân, nhận SMS\
Xem hoặc hủy giờ đặt bằng link trong SMS\
Đến đá, trả phần còn lại tại sân

### Tìm và xem sân

1. Guest mở web. Web hỏi quyền vị trí; nếu từ chối, guest chọn tỉnh thành và phường xã (SB-01).
2. Lọc theo loại sân, ngày giờ, giá, còn trống; xem dạng danh sách hoặc bản đồ (SB-02, SB-03).
3. Mở chi tiết cụm sân để xem ảnh, địa chỉ, giờ mở cửa, bảng giá (SB-04).
4. Chọn ngày và loại sân để xem giờ nào trống, giờ nào đã đầy (SB-05).

### Đặt sân không cần tài khoản

1. Chọn giờ trống và thời lượng, xem tổng tiền và tiền cọc rồi bấm Đặt sân.
2. Nhập tên, số điện thoại và đồng ý cách dùng dữ liệu cá nhân.
3. Nhập mã OTP gửi về số đó. OTP đúng thì hệ thống tự kiểm tra sân trống và báo ngay: còn thì tự xếp sân con, giữ chỗ 10 phút; hết thì gợi ý giờ trống gần nhất (SB-06, QT-25).
4. Quét mã QR để trả cọc. Nhận được tiền, hệ thống báo đặt sân thành công trên màn hình và gửi SMS cho guest (SB-07, TB-02).
5. Đến sân đá và trả phần tiền còn lại tại sân.

### Xem và hủy giờ guest đã đặt

1. Mở đường dẫn riêng trong SMS để xem trạng thái, giờ đá, địa chỉ và số liên hệ của sân (SB-10).
2. Mất đường dẫn thì vào Tra cứu lịch đặt, nhập số điện thoại và OTP.
3. Hủy theo cùng chính sách hoàn cọc như người dùng.

### Đăng ký và đăng nhập (không bắt buộc)

1. Guest nhập số điện thoại, mật khẩu và xác minh OTP (TK-01).
2. Đồng ý điều khoản và cách dùng dữ liệu cá nhân.
3. Các lượt đặt bằng số điện thoại đó tự chuyển vào tài khoản mới.

| Tình huống | Cách xử lý |
| --- | --- |
| Đăng ký bằng số đã có tài khoản | Báo và chuyển sang đăng nhập |
| Guest đặt bằng số của một tài khoản người dùng | Vẫn đặt được sau khi nhập đúng OTP; lượt đặt tự vào lịch đặt của tài khoản đó |
| Guest đặt bằng số của tài khoản chủ sân | Không cho đặt, đề nghị dùng số khác |
| Khung giờ bị người khác đặt trong lúc nhập OTP | Báo ngay và gợi ý giờ trống gần nhất |
| OTP sai hoặc hết hạn | Cho gửi lại, giới hạn số lần gửi |
| Không có sân phù hợp bộ lọc | Gợi ý nới khu vực hoặc đổi giờ |

## Flow của người dùng

Người dùng đặt sân cho cá nhân hoặc cho đội mình làm trưởng, hệ thống tự kiểm tra và báo kết quả ngay.

### Đặt sân

*Diagram: Hệ thống tự kiểm tra rồi báo kết quả cho guest và người dùng (Flow đặt sân giữa người đặt và chủ sân)*

Guest, người dùng\
Hệ thống\
Lịch của chủ sân\
Còn trống?\
Đã nhận cọc?\
có\
báo hết, chọn giờ khác\
có\
có hoặc quá giờ

1. Chọn cụm sân, loại sân, ngày, giờ và thời lượng.
2. Chọn đặt cho cá nhân hoặc cho đội, xem tổng tiền và tiền cọc rồi bấm Đặt sân (SB-06).
3. Hệ thống tự kiểm tra sân trống và báo ngay trên màn hình. Còn thì tự xếp sân con và giữ chỗ 10 phút; hết thì gợi ý giờ trống gần nhất.
4. Quét mã QR để trả cọc. Nhận được tiền, hệ thống báo đặt sân thành công cho người dùng. Quá 10 phút chưa trả thì báo mất chỗ và mở lại khung giờ (SB-07, TB-02).
5. Đến sân đá và trả phần tiền còn lại tại sân.

### Xem và hủy giờ đã đặt

1. Mở Lịch đặt của tôi để xem các giờ sắp đá và đã đá (SB-08).
2. Hủy trước mốc hủy do sân khai báo, ví dụ 24 giờ trước giờ đá, thì được hoàn đủ cọc. Hủy sau mốc đó thì cọc thuộc về chủ sân. Màn hình hủy nói rõ điều này trước khi xác nhận.
3. Khi được hoàn cọc, người đặt nhập tài khoản ngân hàng nhận tiền, hệ thống tự chuyển lại (DS-09).
4. Trời mưa: người đặt tự quyết định đá hay không. Chọn không đá vì mưa thì hệ thống hoàn đủ cọc, mở lại khung giờ và báo cho chủ sân (QT-32).
5. Hủy xong, khung giờ trống lại ngay và chủ sân nhận thông báo.

### Gửi khiếu nại

1. Mở lượt đặt, bấm Khiếu nại. Guest mở từ đường dẫn trong SMS hoặc trang Tra cứu lịch đặt (SB-11).
2. Chọn loại vấn đề, mô tả và thêm ảnh nếu có.
3. Vấn đề ở sân được gửi tới chủ sân. Vấn đề về tiền cọc được gửi tới Admin.
4. Xem trả lời và trạng thái ngay trong lượt đặt: Mới, Đang xử lý hoặc Đã giải quyết.

### Lập và quản lý đội

1. Tạo đội với tên, loại sân hay đá, trình độ, khu vực. Người tạo là trưởng đội (DB-01, DB-02).
2. Mời thành viên hoặc duyệt người xin vào (DB-03).
3. Gán vị trí trên sân cho từng người (DB-04).
4. Cả đội nhắn tin trong phòng chat đội (CH-01).
5. Trưởng đội đặt sân dưới tên đội; thành viên đều thấy lịch đá.
6. Trưởng đội chuyển quyền trước khi rời đội, hoặc giải tán khi không còn lượt đặt chưa đá (DB-06 đến DB-08).

### Hồ sơ, chat và thông báo

1. Sửa tên, ảnh, khu vực, vị trí sở trường (TK-04); đổi mật khẩu hoặc xóa tài khoản (TK-02, TK-05).
2. Nhắn tin với chủ sân từ chính lượt đặt đó (CH-03).
3. Xem thông báo và bấm vào để mở đúng lượt đặt, đội hoặc phòng chat.
4. Muốn kinh doanh sân thì gửi yêu cầu cấp quyền chủ sân (TK-06).

## Flow của chủ sân

Chủ sân khai báo sân một lần, sau đó làm việc chủ yếu trên một màn hình lịch. Giờ khách đặt trên web tự hiện ở đó, cạnh khách ngoài và giờ bảo trì. Chủ sân không có màn hình nhận hay xử lý đơn.

*Diagram: Giờ đặt trên web, khách ngoài và bảo trì đều nằm trên một lịch sân (Flow quản lý sân của chủ sân)*

Thiết lập ban đầu\
Vận hành hằng ngày\
Khai báo thông tin chủ sân\
Tạo cụm sân: địa chỉ, ảnh, giờ mở cửa\
Khai báo sân con 5, 7, 11 và sân ghép\
Khai báo giá, mức cọc, mốc hủy, tài khoản\
Đủ thông tin?\
Bật hiển thị, khách đặt được trên web\
Khách đặt trên web: hệ thống tự ghi vào lịch\
Khách gọi điện: chủ sân tự nhập\
Bảo trì hoặc nghỉ: khóa khung giờ\
Lịch sân theo ngày và tuần, tự chặn trùng giờ Mỗi ô: trống, chờ cọc, đã đặt (tên đội) hoặc bảo trì\
Trước giờ đá: đổi sân, chat với người đặt\
Sau giờ đá: ghi tiền thu, Hoàn tất\
Xem doanh thu theo ngày, tuần, tháng\
đủ\
cần bổ sung

### Thiết lập sân

1. Tài khoản đã được cấp quyền khai thông tin kinh doanh (CS-01).
2. Tạo cụm sân với địa chỉ, vị trí bản đồ, ảnh, giờ mở cửa từng ngày (CS-02).
3. Khai báo sân con và sân ghép (CS-03, CS-04).
4. Đặt bảng giá (CS-05), khai báo mức cọc, mốc hủy và tài khoản ngân hàng nhận tiền (CS-11).
5. Bật hiển thị. Hệ thống kiểm tra đủ thông tin, thiếu mục nào thì chỉ ra mục đó.

### Giờ đặt trên web tự lên lịch

1. Khách trả cọc xong, hệ thống tự ghi vào lịch sân: tên và số điện thoại người đặt, nhãn Guest hoặc tên đội, giờ, sân con, tiền cọc. Chủ sân không phải bấm gì (DS-01).
2. Hệ thống đã tự xếp sân con; chủ sân đổi được sang sân cùng loại đang trống (DS-02, DS-05).
3. Khi cần trao đổi, nhắn tin với người dùng (CH-03) hoặc gọi điện cho guest.
4. Sân gặp sự cố thì hủy giờ đó kèm lý do. Hệ thống báo cho người đặt và người đặt được hoàn 100% cọc (DS-06).
5. Hệ thống tự hoàn cọc cho khách hoặc chuyển cọc cho chủ sân. Chủ sân chỉ theo dõi (DS-09).

### Vận hành lịch hằng ngày

1. Xem lịch theo ngày hoặc tuần: sân nào, giờ nào, đội nào đặt, còn trống hay đã đầy (CS-06).
2. Nhập khách ngoài ngay trên ô trống của lịch (CS-08).
3. Khóa khung giờ khi bảo trì hoặc nghỉ (CS-07).

### Sau giờ đá và doanh thu

1. Ghi số tiền thu tại sân và đánh dấu Hoàn tất, hoặc đánh dấu Không đến (DS-07).
2. Xem doanh thu theo ngày, tuần, tháng, theo sân con (DT-01).
3. Mở từ tổng số xuống danh sách lượt đặt để kiểm tra (DT-03).

### Giải quyết khiếu nại

1. Khiếu nại mới hiện trên dashboard, kèm lượt đặt, người gửi, mô tả và ảnh (DS-10).
2. Chủ sân trả lời, gọi điện hoặc chat với người đặt để thống nhất cách giải quyết.
3. Chủ sân ghi kết quả và đánh dấu Đã giải quyết. Người đặt nhận thông báo.
4. Nếu cần trả lại tiền sân đã thu, chủ sân tự trả cho khách, vì web không giữ khoản này.

| Tình huống | Cách xử lý |
| --- | --- |
| Hai người cùng đặt một khung giờ | Người đến trước được giữ chỗ, người sau được báo hết sân ngay (QT-01) |
| Khách gọi điện chưa được nhập, giờ đó bị đặt trên web | Đổi sân con cho một bên, hoặc hủy và hoàn 100% cọc. Vì web tự nhận đặt sân, chủ sân cần nhập khách gọi điện ngay khi nhận |
| Cần khóa giờ đã có người đặt | Phải đổi sân con hoặc hủy giờ đó trước |
| Đổi giá khi đã có người đặt | Người đã đặt giữ giá cũ (QT-07) |
| Khách không đến | Đánh dấu Không đến; hệ thống chuyển cọc cho chủ sân |

## Trạng thái của một lượt đặt

*Diagram: Lượt đặt đi qua ba bước, có ba cách kết thúc sớm (Vòng đời đơn đặt sân trong bản cơ bản)*

Chờ cọc\
Đã đặt\
Hoàn tất\
Hết hạn\
Đã hủy\
Không đến\
đã nhận cọc\
đã đá\
quá 10 phút\
một bên hủy\
khách vắng mặt

Hệ thống tự chuyển trạng thái khi nhận cọc hoặc hết giờ giữ chỗ. Lượt đã hủy có thêm tình trạng cọc: Hệ thống đang giữ, Đã hoàn cho khách hoặc Đã chuyển cho chủ sân. Khách ngoài do chủ sân nhập bắt đầu ngay ở Đã đặt và không cần cọc trên web.

## Yêu cầu chức năng

### Tài khoản

| Mã | Yêu cầu | Tiêu chí chấp nhận |
| --- | --- | --- |
| TK-01 | Đăng ký bằng số điện thoại và mật khẩu | Phải nhập đúng OTP; mỗi số chỉ có một tài khoản; tài khoản mới luôn là người dùng; lượt đặt cũ của số đó khi còn là guest hiện trong lịch đặt |
| TK-02 | Đăng nhập, đăng xuất, quên và đổi mật khẩu | Sai mật khẩu 5 lần thì khóa đăng nhập 15 phút; đặt lại mật khẩu qua OTP |
| TK-04 | Hồ sơ người dùng | Có tên, ảnh, khu vực, vị trí sở trường; người dùng khác không thấy số điện thoại, chủ sân chỉ thấy số của người đã đặt sân mình |
| TK-05 | Xóa tài khoản | Người dùng không xóa được khi còn lượt đặt chưa đá hoặc đang là trưởng đội; chủ sân không xóa được khi còn lượt đặt chưa đá, cọc chưa chuyển hoặc khiếu nại chưa giải quyết |
| TK-06 | Yêu cầu quyền chủ sân | Gửi từ trang hồ sơ kèm tên và địa chỉ sân; hệ thống tự kiểm tra sân có trên Google Maps không; không tìm thấy thì chưa cấp quyền được; người gửi xem được trạng thái chờ hoặc đã cấp |
| AD-01 | Admin cấp quyền chủ sân | Admin gọi số điện thoại của sân trên Google Maps và ghi kết quả xác minh trước khi cấp; chỉ cấp khi tài khoản không còn trong đội và không còn lượt đặt chưa đá; cấp xong thì mất chức năng người dùng |
| AD-05 | Admin xử lý tiền lệch | Có danh sách khoản lệch và khiếu nại về tiền cọc; gắn được khoản tiền vào đúng lượt đặt, hoàn cho khách hoặc chuyển lại cho chủ sân; bắt buộc nêu lý do và ghi nhật ký; không sửa được giá, lịch hay doanh thu |
| AD-06 | Admin theo dõi ví chi | Thấy số dư ví chi và tổng tiền sắp phải hoàn, chuyển; số dư không đủ thì được báo để nạp thêm; thiếu tiền thì hoàn cho khách trước |

### Tìm sân và đặt sân

| Mã | Vai trò | Yêu cầu | Tiêu chí chấp nhận |
| --- | --- | --- | --- |
| SB-01 | Guest, người dùng | Xem sân xung quanh | Có vị trí thì xếp theo khoảng cách; từ chối vị trí vẫn tìm được theo khu vực |
| SB-02 | Guest, người dùng | Tìm sân trong thành phố | Lọc theo tỉnh thành, phường xã, loại sân, ngày giờ, khoảng giá, còn trống |
| SB-03 | Guest, người dùng | Xem trên bản đồ | Bấm vào điểm trên bản đồ mở thẻ tóm tắt cụm sân |
| SB-04 | Guest, người dùng | Xem chi tiết cụm sân | Có ảnh, địa chỉ, giờ mở cửa, loại và số sân con, bảng giá, tiện ích |
| SB-05 | Guest, người dùng | Xem khung giờ trống | Theo ngày và loại sân; chỉ hiện trống hoặc đã đầy, không lộ tên người đặt |
| SB-06 | Guest, người dùng | Đặt sân, hệ thống tự kiểm tra | Thấy tổng tiền, tiền cọc và chính sách hoàn cọc trước khi đặt; bấm Đặt sân là thấy ngay còn hay hết, còn thì được giữ chỗ, hết thì được gợi ý giờ khác; guest nhập tên, số điện thoại và OTP; chỉ trưởng đội đặt được dưới tên đội |
| SB-07 | Guest, người dùng | Trả cọc online | Mã QR có sẵn số tiền và mã đặt sân; có đồng hồ đếm ngược; trang tự báo đặt sân thành công khi nhận được tiền, không cần gửi ảnh chuyển khoản |
| SB-08 | Người dùng | Xem lịch đặt và hủy | Tách giờ sắp đá và đã đá; trước khi hủy hiện rõ có được hoàn cọc không; xem được tình trạng hoàn cọc |
| SB-10 | Guest | Tra cứu lịch đặt và hủy | Mở bằng đường dẫn riêng khó đoán, hoặc số điện thoại và OTP; chỉ thấy lượt đặt của số đó; cùng chính sách hoàn cọc với người dùng |
| SB-11 | Guest, người dùng | Gửi khiếu nại | Chỉ gửi được từ lượt đặt của chính mình; bắt buộc chọn loại vấn đề và mô tả; loại tiền cọc tới Admin, loại khác tới chủ sân; xem được trả lời và trạng thái |

### Đội bóng

| Mã | Yêu cầu | Tiêu chí chấp nhận |
| --- | --- | --- |
| DB-01 | Tạo đội | Bắt buộc có tên, loại sân hay đá (5, 7, 11), trình độ, khu vực; người tạo là trưởng đội |
| DB-02 | Khai trình độ | Năm mức: Yếu, Trung bình yếu, Trung bình, Khá, Giỏi; trưởng đội tự chọn và sửa được |
| DB-03 | Mời và duyệt thành viên | Mời qua đường dẫn hoặc số điện thoại; người xin vào chờ trưởng đội duyệt |
| DB-04 | Gán vị trí thành viên | Thủ môn, hậu vệ, tiền vệ, tiền đạo; một vị trí chính, tối đa hai vị trí phụ |
| DB-06 | Chuyển quyền trưởng đội | Người nhận là thành viên và bấm đồng ý; đội luôn có đúng một trưởng đội |
| DB-07 | Rời đội, xóa thành viên | Trưởng đội phải chuyển quyền trước khi rời |
| DB-08 | Giải tán đội | Chỉ khi không còn lượt đặt chưa đá; lịch sử đặt sân vẫn giữ |
| DB-09 | Trang đội | Hiện tên, trình độ, loại sân, khu vực, thành viên và vị trí |

### Chat

| Mã | Yêu cầu | Tiêu chí chấp nhận |
| --- | --- | --- |
| CH-01 | Phòng chat đội | Tự tạo cùng đội; vào đội là có quyền, rời đội là mất quyền |
| CH-03 | Chat giữa người dùng đã đặt và chủ sân | Tự tạo khi người dùng đặt sân thành công; đóng 7 ngày sau giờ đá, vẫn xem lại được; guest không có phòng chat |
| CH-05 | Gửi chữ và ảnh theo thời gian thực | Có đã xem và số tin chưa đọc; mất mạng thì gửi tiếp khi có lại, không gửi trùng |

### Chủ sân

| Mã | Yêu cầu | Tiêu chí chấp nhận |
| --- | --- | --- |
| CS-01 | Khai báo thông tin chủ sân | Phải có tên kinh doanh và số liên hệ trước khi bật hiển thị cụm sân |
| CS-02 | Quản lý cụm sân | Mỗi tài khoản một cụm sân, khớp với địa điểm đã kiểm tra trên Google Maps; sửa địa chỉ, vị trí, ảnh, tiện ích, giờ mở cửa từng ngày; tự bật hoặc tắt hiển thị |
| CS-03 | Quản lý sân con | Có tên, loại 5, 7 hoặc 11, trạng thái hoạt động hoặc bảo trì |
| CS-04 | Khai báo sân ghép | Đặt sân ghép thì khóa các sân thành phần và ngược lại |
| CS-05 | Bảng giá | Theo loại sân, ngày trong tuần, khung giờ và ngày lễ; giá tính theo giờ; lượt đặt qua nhiều khung giá thì tính theo số phút ở mỗi khung; danh sách ngày lễ có sẵn trong hệ thống, chưa đặt giá lễ thì dùng giá ngày thường |
| CS-06 | Lịch tổng quan | Xem theo ngày và tuần; mỗi ô cho biết trống, chờ cọc, đã đặt kèm tên, hoặc bảo trì |
| CS-07 | Khóa khung giờ | Không khóa được giờ đã có người đặt |
| CS-08 | Nhập khách ngoài | Chỉ cần tên và giờ, số điện thoại tùy chọn; cũng bị chặn nếu trùng giờ |
| CS-11 | Khai báo cọc và mốc hủy | Chủ sân nhập mức cọc, mốc hủy tính bằng giờ trước giờ đá và tài khoản nhận tiền; thiếu một mục thì không bật hiển thị được; không có nút tắt cọc |
| DS-01 | Lịch sân tự cập nhật | Giờ vừa đặt và đã trả cọc hiện ngay trên lịch, không cần tải lại trang; phân biệt được guest, người dùng và đội; không có nút nhận hay duyệt |
| DS-02 | Tự động xếp sân con | Hệ thống chọn một sân con đúng loại đang trống, ưu tiên sân không làm khóa thêm sân khác; hết sân thì không cho đặt |
| DS-05 | Đổi sân con sau khi đã đặt | Cùng loại, cùng giờ, không tăng giá; người đặt nhận thông báo |
| DS-06 | Hủy giờ đã đặt | Bắt buộc nêu lý do; người đặt nhận thông báo ngay; tự tạo khoản hoàn 100% cọc |
| DS-07 | Ghi nhận sau giờ đá | Đánh dấu Hoàn tất kèm số tiền thu tại sân, hoặc Không đến |
| DS-09 | Theo dõi tiền cọc | Mỗi lượt đặt cho thấy cọc đang được giữ, đã hoàn cho khách hay đã chuyển cho chủ sân, kèm số tiền và thời điểm; chủ sân không phải tự chuyển tiền |
| DS-10 | Giải quyết khiếu nại | Danh sách trên dashboard, lọc theo trạng thái; trả lời được trong khiếu nại; phải ghi kết quả mới đánh dấu Đã giải quyết được; chỉ thấy khiếu nại của sân mình |
| DT-01 | Tổng quan doanh thu | Theo ngày, tuần, tháng; lọc theo sân con và nguồn đặt (web hoặc khách ngoài) |
| DT-02 | Tách nguồn tiền | Tách cọc hệ thống đang giữ, cọc đã chuyển cho chủ sân, cọc đã hoàn và tiền thu tại sân |
| DT-03 | Chi tiết theo lượt đặt | Tổng danh sách lượt đặt phải khớp tổng doanh thu |

Doanh thu bằng tổng tiền cọc và tiền thu tại sân của các lượt đặt Hoàn tất, cộng tiền cọc giữ lại từ lượt Không đến hoặc hủy muộn. Tiền cọc của trận chưa đá hiện riêng, chưa tính vào doanh thu.

### Hệ thống giữ cọc và chuyển tiền

Hệ thống chỉ giữ tiền cọc. Phần tiền sân còn lại chủ sân tự thu tại sân.

1. Khách trả cọc qua mã QR của payOS, payOS báo về, hệ thống đối chiếu mã đặt sân và số tiền rồi báo đặt sân thành công.
2. Khách hủy trước mốc hủy, chủ sân hủy, hoặc khách không đá vì mưa: hệ thống hoàn đủ cọc cho khách.
3. Qua mốc hủy mà khách không hủy: cọc thuộc về chủ sân. Hệ thống vẫn giữ đến khi hết giờ đá, vì còn trường hợp trời mưa hoặc chủ sân hủy.
4. Ngày làm việc kế tiếp sau trận, hệ thống chuyển cọc cho chủ sân kèm danh sách lượt đặt.
5. Mỗi ngày hệ thống so khớp với payOS. Khoản lệch được giữ lại để Admin kiểm tra, rồi gắn đúng lượt đặt, hoàn hoặc chuyển lại (AD-05).

Việc thu, hoàn và chuyển cọc đi qua payOS. Lệnh chuyển tiền lấy từ một ví chi riêng phải nạp trước, nên Admin cần giữ đủ số dư (AD-06). Cách tích hợp nằm ở tab Kỹ thuật backend.

## Quy tắc và thông báo

Mọi quy tắc được kiểm tra ở máy chủ. Các con số là đề xuất ban đầu và để trong cấu hình để chỉnh sau.

| Mã | Quy tắc |
| --- | --- |
| QT-01 | Một sân con không có hai lượt đặt còn hiệu lực trùng giờ, tính cả sân ghép và sân thành phần |
| QT-02 | Lượt Chờ cọc cũng giữ chỗ như lượt Đã đặt, cho đến khi hết thời gian chờ trả cọc |
| QT-03 | Giờ đá nằm trọn trong giờ mở cửa; cho phép ca qua nửa đêm nếu cụm sân mở qua đêm |
| QT-04 | Giờ bắt đầu theo bước 30 phút; thời lượng 60, 90 hoặc 120 phút, chủ sân bật theo cụm sân |
| QT-05 | Đặt trước ít nhất 2 giờ và không quá 30 ngày; chủ sân nhập khách ngoài không bị giới hạn 2 giờ |
| QT-06 | Mỗi số điện thoại có tối đa 3 lượt Chờ cọc cùng lúc, tính chung guest và người dùng |
| QT-07 | Giá, tỉ lệ cọc và chính sách hoàn cọc được chụp lại lúc đặt, thay đổi sau đó không ảnh hưởng lượt đã đặt |
| QT-08 | Đổi giờ mở cửa hoặc ngưng sân con phải đổi sân hoặc hủy hết các giờ đã đặt bị ảnh hưởng trước |
| QT-09 | Tên đội từ 3 đến 50 ký tự, không trùng trong cùng tỉnh thành |
| QT-10 | Một người tham gia tối đa 5 đội và làm trưởng tối đa 2 đội |
| QT-25 | Guest chỉ được giữ chỗ sau khi OTP đúng; đang nhập OTP thì chưa giữ chỗ |
| QT-26 | Mọi lượt đặt trên web đều phải trả cọc, ở mọi sân, đặt nguyên sân hay ghép đối; chủ sân không tắt được. Khách ngoài do chủ sân tự nhập thì không cần |
| QT-15 | Lượt đặt chỉ thành Đã đặt khi máy chủ nhận được báo có tiền, hoặc hỏi lại đối tác thanh toán và thấy đã đủ tiền; không dựa vào màn hình của người đặt |
| QT-16 | Một giao dịch được báo nhiều lần chỉ ghi nhận một lần |
| QT-17 | Tiền về sau khi hết giờ giữ chỗ: khung giờ còn trống thì vẫn đặt thành công, đã có người khác thì hoàn 100% cọc |
| QT-22 | Tiền lưu bằng số nguyên VND; phần cọc lẻ làm tròn lên 1.000 đồng |
| QT-27 | Chuyển thiếu thì chưa tính là đã đặt và báo số còn thiếu; hết giờ giữ chỗ vẫn thiếu thì hoàn lại. Chuyển thừa thì phần thừa trừ vào tiền sân; khách hủy sau mốc hủy thì phần thừa hoàn cho khách, chủ sân nhận đúng mức cọc |
| QT-31 | Hủy trước mốc hủy của sân thì hoàn 100% cọc, sau mốc thì cọc thuộc về chủ sân. Đặt sân khi đã qua mốc hủy thì phải báo rõ là không được hoàn nếu hủy. Khách tự hủy được khi đang Chờ cọc: nhả chỗ ngay, tiền đã chuyển thiếu hoặc về sau đó thì hoàn 100% |
| QT-32 | Nút Không đá vì mưa chỉ mở trước giờ đá và khi dữ liệu thời tiết cho thấy khu vực sân đang mưa; dùng nút này thì hoàn 100% cọc kể cả sau mốc hủy |
| QT-33 | Cọc chỉ được chuyển cho chủ sân sau khi hết giờ đá; mỗi khoản cọc chỉ hoàn hoặc chuyển đúng một lần |
| QT-35 | Khiếu nại về sân gửi được đến 7 ngày sau giờ đá và do chủ sân giải quyết, Admin không phân xử. Khiếu nại này không làm dừng việc chuyển cọc |
| QT-36 | Khoản cọc bị lệch hoặc có khiếu nại về tiền cọc thì tạm giữ, chưa hoàn hay chuyển, cho đến khi Admin xử lý xong |

| Thời hạn | Giá trị ban đầu | Ghi chú |
| --- | --- | --- |
| Giữ chỗ chờ trả cọc | 10 phút | Hết giờ mà chưa nhận được cọc thì nhả chỗ |
| Tỉ lệ cọc | 30% tiền sân | Chủ sân khai báo; giới hạn đề xuất từ 10% đến 50% |
| Mốc hủy được hoàn cọc | 24 giờ trước giờ đá | Chủ sân khai báo; giới hạn đề xuất từ 2 đến 48 giờ |
| Hệ thống hoàn cọc | Trong 24 giờ sau khi có tài khoản nhận | Chuyển lỗi thì thử lại và nhờ khách kiểm tra số tài khoản |
| Hệ thống chuyển cọc cho chủ sân | Ngày làm việc kế tiếp sau trận | Gộp các lượt đặt trong ngày thành một lần chuyển |
| Tự chuyển Hoàn tất | 2 giờ sau giờ kết thúc | Khi chủ sân chưa ghi nhận; tiền thu tạm lấy bằng giá lúc đặt, chủ sân sửa được |

### Thông báo

| Mã | Sự kiện | Người nhận |
| --- | --- | --- |
| TB-01 | Có giờ vừa được đặt và đã trả cọc; chỉ để biết, không cần thao tác | Chủ sân |
| TB-02 | Đặt sân thành công, hoặc mất chỗ vì chưa trả cọc | Guest hoặc người dùng đã đặt; cả đội khi đặt cho đội thành công |
| TB-05 | Giờ đã đặt bị hủy hoặc đổi sân con | Bên còn lại |
| TB-15 | Cọc đã được hoàn, hoặc cọc đã chuyển cho chủ sân | Người đặt khi được hoàn, chủ sân khi được chuyển tiền |
| TB-16 | Khách không đá vì mưa, khung giờ đã trống lại | Chủ sân |
| TB-17 | Có khiếu nại mới; nhắc lại sau 24 giờ nếu chưa trả lời | Chủ sân, hoặc Admin nếu là tiền cọc |
| TB-18 | Khiếu nại có trả lời hoặc đã giải quyết | Người gửi khiếu nại |
| TB-19 | Ví chi không đủ tiền cho các khoản sắp hoàn hoặc chuyển | Admin |
| TB-08 | Nhắc lịch trước 24 giờ và 2 giờ | Người dùng đã đặt, thành viên đội |
| TB-11 | Lời mời vào đội, xin vào đội, được duyệt | Trưởng đội, người liên quan |
| TB-12 | Tin nhắn mới khi không mở phòng chat | Thành viên phòng |
| TB-14 | Được cấp quyền chủ sân | Người yêu cầu |

Thông báo lưu trong web và gửi thêm thông báo đẩy của trình duyệt. SMS chỉ dùng cho OTP và để báo guest theo TB-02, TB-05, TB-15, TB-18, vì guest không có nơi nhận thông báo trên web.

## Dữ liệu và yêu cầu phi chức năng

| Đối tượng | Thông tin chính | Quan hệ |
| --- | --- | --- |
| Tài khoản | Số điện thoại, hồ sơ, vai trò (chỉ một), trạng thái | Người dùng thuộc nhiều đội; mỗi chủ sân có một cụm sân |
| Đội | Tên, loại sân, trình độ, khu vực | Có nhiều thành viên, một trưởng đội |
| Thành viên đội | Vị trí chính, vị trí phụ, vai trò | Nối Tài khoản với Đội |
| Cụm sân | Mã địa điểm Google Maps, địa chỉ, tọa độ, giờ mở cửa, hiển thị | Thuộc một chủ sân, có nhiều sân con |
| Sân con | Tên, loại, trạng thái, sân thành phần | Thuộc một cụm sân |
| Bảng giá | Loại sân, ngày, khung giờ, giá | Thuộc một cụm sân |
| Giờ khóa | Sân con, thời gian, lý do | Thuộc một sân con |
| Lượt đặt | Tên và số điện thoại người đặt, giờ, giá và tiền cọc đã chụp, tiền thu tại sân, trạng thái, tình trạng hoàn cọc, nguồn | Thuộc một sân con; của guest, người dùng, đội hoặc khách ngoài |
| Giao dịch | Số tiền, loại (cọc, hoàn cọc, chuyển cho chủ sân, thu tại sân), mã giao dịch ngân hàng, thời điểm | Thuộc một lượt đặt |
| Khiếu nại | Loại vấn đề, mô tả, ảnh, các trả lời, trạng thái, kết quả | Thuộc một lượt đặt; do chủ sân hoặc Admin xử lý |
| Cài đặt cọc của chủ sân | Ngân hàng, số tài khoản, tên chủ tài khoản, mức cọc, mốc hủy | Thuộc một chủ sân |
| Phòng chat, tin nhắn | Nội dung, đã xem | Gắn với đội hoặc lượt đặt |
| Thông báo | Loại, nội dung, đã đọc | Thuộc một tài khoản |

| Mã | Nhóm | Yêu cầu |
| --- | --- | --- |
| PC-01 | Tốc độ | 95% lượt tìm sân trả kết quả dưới 2 giây với 1.000 người dùng cùng lúc |
| PC-02 | Thời gian thực | 95% tin nhắn và lượt đặt mới tới người nhận đang mở web dưới 1 giây |
| PC-03 | Chính xác | 100 yêu cầu đồng thời cho sân con cuối cùng còn trống chỉ có đúng một người giữ được chỗ |
| PC-04 | Sẵn sàng | 99,5% mỗi tháng; bảo trì ngoài khung 16 đến 23 giờ |
| PC-05 | Thiết bị | Dùng tốt từ màn hình rộng 360 px; hai phiên bản mới nhất của Chrome, Safari, Edge |
| PC-06 | Bảo mật | HTTPS toàn bộ, mật khẩu băm, kiểm tra quyền trên từng đối tượng, giới hạn số lần gửi OTP |
| PC-07 | Tiền | 95% lượt đặt được báo thành công trong 30 giây sau khi ngân hàng báo có tiền; giao dịch không khớp lượt đặt nào thì cảnh báo Admin |
| PC-08 | Dữ liệu | Sao lưu hằng ngày, giữ 30 ngày; ghi nhật ký mọi thay đổi về lượt đặt và tiền thu |
| PC-09 | Ngôn ngữ | Tiếng Việt, giờ Việt Nam, tiền VND |

### Pháp luật cần lưu ý

Phần này cần luật sư xác nhận trước khi ra mắt.

- **Dữ liệu cá nhân:** theo [Luật 91/2025/QH15](https://thuvienphapluat.vn/van-ban/Bo-may-hanh-chinh/Luat-Bao-ve-du-lieu-ca-nhan-2025-so-91-2025-QH15-625628.aspx), phải xin đồng ý riêng cho từng mục đích (Điều 9) và cho người dùng tùy chọn về dữ liệu vị trí (Điều 31). Dữ liệu trẻ em có quy định riêng (Điều 24), nên đề xuất chỉ nhận người từ đủ 16 tuổi.
- **Thương mại điện tử:** web là nền tảng trung gian nên phải do một công ty đứng tên và được Bộ Công Thương xác nhận đăng ký trước khi vận hành. Web phải thu thông tin định danh của chủ sân, và xác thực điện tử từ 01/01/2027 (Nghị định 248/2026/NĐ-CP). Bảng việc cần làm nằm cuối tab Spec.
- **Giữ cọc:** thu hộ, chi hộ là dịch vụ trung gian thanh toán, cần giấy phép của Ngân hàng Nhà nước, nên web thu, hoàn và chuyển cọc qua đối tác đã có giấy phép. Hợp đồng điện tử với chủ sân phải ghi cách giữ tiền, đối soát, thanh toán và rút tiền. Cần luật sư và đối tác xác nhận cách làm này.
- **Thuế:** khi web vừa cho đặt vừa giữ tiền, web có thể phải khấu trừ và nộp thuế thay chủ sân là hộ hoặc cá nhân kinh doanh. Cần kế toán xác nhận cách tính trên tiền cọc; nếu áp dụng thì số chuyển cho chủ sân sẽ trừ phần thuế này.

## Thứ tự làm và nghiệm thu

1. **Tài khoản:** đăng ký, đăng nhập, hồ sơ, cấp quyền chủ sân.
2. **Sân của chủ sân:** cụm sân, sân con, bảng giá, lịch, khách ngoài, khóa giờ.
3. **Guest:** tìm sân, bản đồ, chi tiết, khung giờ trống.
4. **Đặt sân:** kiểm tra sân trống và tự xếp sân, trả cọc và tự báo kết quả, tra cứu lịch đặt, hủy và hoàn cọc, thông báo, SMS, doanh thu.
5. **Đội và chat:** lập đội, thành viên, chat đội, chat với chủ sân.
6. Khiếu nại và tiền lệch: gửi khiếu nại, dashboard của chủ sân, màn hình tiền lệch của Admin.

### Kịch bản nghiệm thu

- [ ] Guest từ chối chia sẻ vị trí vẫn tìm được sân theo khu vực.
- [ ] Guest đặt sân với tên, số điện thoại và OTP rồi trả cọc: guest thấy đặt thành công và nhận SMS, giờ đó tự lên lịch sân, chủ sân không phải bấm gì.
- [ ] Guest nhập sai OTP: không giữ chỗ, khung giờ vẫn trống.
- [ ] Guest hủy trước mốc hủy bằng đường dẫn trong SMS: khung giờ trống lại, hệ thống hoàn đủ cọc.
- [ ] Guest đăng ký sau bằng cùng số điện thoại: thấy lại các giờ đã đặt.
- [ ] Hai người cùng đặt khung giờ cuối cùng: một người được giữ chỗ, người kia được báo hết sân ngay kèm giờ gợi ý.
- [ ] Đặt sân 7 ghép từ hai sân 5: cả hai sân 5 hiện đã đầy trong giờ đó.
- [ ] Người đặt không trả cọc trong 10 phút: người đặt được báo mất chỗ, khung giờ trống lại.
- [ ] Cọc về trễ khi khung giờ đã có người khác: người đặt được báo không còn sân, hệ thống hoàn đủ khoản cọc.
- [ ] Ngân hàng báo cùng một giao dịch hai lần: hệ thống chỉ ghi nhận một lần.
- [ ] Chủ sân hủy một giờ đã đặt: người đặt nhận thông báo kèm lý do và được hoàn 100% cọc.
- [ ] Chủ sân chưa khai báo mức cọc, mốc hủy hoặc tài khoản nhận tiền: không bật hiển thị được cụm sân.
- [ ] Khách hủy sau mốc hủy: không được hoàn, sau giờ đá hệ thống chuyển cọc cho chủ sân.
- [ ] Trời đang mưa ở khu vực sân, khách chọn không đá: được hoàn đủ cọc, chủ sân nhận thông báo.
- [ ] Yêu cầu cấp quyền với sân không có trên Google Maps: chưa cấp được quyền chủ sân.
- [ ] Khách khiếu nại mặt sân hỏng: khiếu nại hiện trên dashboard của đúng chủ sân, Admin không phải xử lý; chủ sân trả lời thì khách nhận thông báo.
- [ ] Tiền cọc vào mà không khớp lượt đặt nào: khoản đó hiện ở màn hình tiền lệch, Admin gắn đúng lượt đặt hoặc hoàn lại, nhật ký ghi rõ người làm và lý do.
- [ ] Chủ sân nhập khách ngoài: guest thấy khung giờ đó đã đầy ngay.
- [ ] Đội đặt sân: chủ sân thấy tên đội, mọi thành viên thấy lịch đá.
- [ ] Tổng doanh thu tháng khớp với tổng tiền đã thu trong danh sách lượt đặt.
- [ ] Tài khoản chủ sân không tạo được đội và không đặt sân được như người dùng.
- [ ] Chủ sân này không xem được lịch, lượt đặt hay doanh thu của chủ sân khác.
