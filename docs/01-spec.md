# Spec: web đặt sân bóng và ghép đối

25 thg 12, 2026

Web giúp người chơi tìm sân bóng còn trống, đặt và trả cọc online, có kết quả ngay mà không phải gọi điện. Chủ sân có một lịch sân tự cập nhật, không phải nhận hay duyệt từng lượt đặt. Khi hai đội muốn đá với nhau, hệ thống tự tìm sân và giữ chỗ cho cả hai.

Tab này là bản tổng hợp để hiểu cả dự án. Mã yêu cầu, sơ đồ và tiêu chí nghiệm thu nằm ở tab Bản cơ bản và tab Giai đoạn sau. Phần dành cho người code nằm ở tab Kỹ thuật backend. Mọi con số là đề xuất ban đầu và chỉnh được trong cấu hình. Cuối trang có các điểm đã chốt, kế hoạch làm và phần pháp lý.

## Project làm gì

| Vấn đề hiện nay | Web giải quyết thế nào |
| --- | --- |
| Người chơi phải gọi từng sân để hỏi giờ trống | Xem giờ trống theo khu vực, ngày, loại sân và đặt ngay |
| Hai người đặt trùng một giờ | Hệ thống kiểm tra và giữ chỗ, mỗi khung giờ chỉ một người giữ được |
| Khách đặt rồi không đến | Mọi lượt đặt trên web đều phải trả cọc |
| Chủ sân ghi lịch và tiền bằng sổ | Một lịch sân cho cả khách web lẫn khách gọi điện, doanh thu tự tổng hợp |
| Đội thiếu đối thủ, khó thống nhất sân | Tự kiếm đối thủ ngang trình độ, tự tìm và giữ sân |

Dự án chia hai giai đoạn:

1. **Bản cơ bản:** tìm sân, đặt sân, trả cọc, hủy, lịch sân, doanh thu, lập đội, chat, thông báo.
2. **Giai đoạn sau:** ghép đối, đánh giá và Elo, diễn đàn cho người chơi lẻ.

Dự án làm để kinh doanh thật, ra mắt ở TP. Hồ Chí Minh, miễn phí cho cả người chơi và chủ sân. Phương án thu phí chủ sân sẽ tính sau. Hiện chưa có chủ sân nào nhận dùng thử.

## Ai dùng

| Vai trò | Là ai | Làm được gì | Không làm được gì |
| --- | --- | --- | --- |
| Guest | Người chưa đăng nhập | Tìm sân, đặt sân bằng số điện thoại và OTP, trả cọc, xem và hủy giờ đã đặt, gửi khiếu nại | Lập đội, chat, ghép đối |
| Người dùng | Người chơi có tài khoản | Mọi việc của guest, thêm lịch đặt, hồ sơ, đội, chat, thông báo | Quản lý sân |
| Trưởng đội | Người dùng lập đội hoặc được chuyển quyền | Mời thành viên, đặt sân dưới tên đội, ghép đối, trả cọc trận, đánh giá đối thủ | Quản lý đội khác |
| Chủ sân | Tài khoản được Admin cấp quyền | Khai báo sân, giá, mức cọc, mốc hủy; xem lịch, nhập khách ngoài, khóa giờ, thu tiền tại sân, xem doanh thu, chat với người đặt, giải quyết khiếu nại | Đặt sân, lập đội, xem dữ liệu của chủ sân khác |
| Admin | Người vận hành web | Quản lý người dùng, xác minh và cấp quyền chủ sân, xử lý tiền cọc bị lệch do lỗi hệ thống | Sửa sân, giá, lượt đặt hay doanh thu; giải quyết khiếu nại về sân |

Một tài khoản chỉ có một vai trò, người dùng hoặc chủ sân. Mỗi cụm sân là một tài khoản chủ sân, nên người có hai cụm sân cần hai tài khoản với hai số điện thoại. Trưởng đội là người dùng có thêm quyền trong đội của mình.

## Luồng chính

### 1. Guest và người dùng đặt sân

1. Tìm sân theo vị trí hoặc khu vực, lọc theo ngày, giờ, loại sân, giá.
2. Mở chi tiết sân, chọn giờ trống và thời lượng, thấy tổng tiền, tiền cọc và chính sách hủy.
3. Bấm Đặt sân. Guest nhập thêm tên, số điện thoại và mã OTP.
4. Hệ thống kiểm tra sân trống và báo ngay. Còn thì tự xếp sân con và giữ chỗ 10 phút. Hết thì gợi ý giờ trống gần nhất.
5. Người đặt quét mã QR để trả cọc theo mức sân khai báo. Hệ thống giữ khoản cọc này.
6. Hệ thống nhận báo có tiền từ đối tác thanh toán, đối chiếu và báo đặt sân thành công. Guest nhận SMS, người dùng nhận thông báo trên web.
7. Giờ đã đặt tự hiện trên lịch của chủ sân.
8. Đến đá và trả phần tiền còn lại cho chủ sân tại sân.

### 2. Tiền cọc đi đâu

Hệ thống chỉ giữ tiền cọc. Mỗi sân tự khai báo mốc hủy, tính bằng số giờ trước giờ đá.

| Tình huống | Tiền cọc |
| --- | --- |
| Khách hủy trước mốc hủy | Hoàn đủ cho khách |
| Khách hủy sau mốc hủy | Chuyển cho chủ sân đúng mức cọc; phần chuyển thừa hoàn cho khách |
| Khách đến đá | Chuyển cho chủ sân, tính vào tiền sân |
| Khách không đến | Chuyển cho chủ sân |
| Chủ sân hủy | Hoàn đủ cho khách |
| Trời mưa, khách hoặc cả hai đội chọn không đá | Hoàn đủ cho khách, kể cả sau mốc hủy |

1. Trước khi trả cọc và trước khi hủy, khách luôn thấy mốc hủy và số tiền được hoàn.
2. Khi được hoàn, khách nhập tài khoản ngân hàng, hệ thống chuyển lại trong 24 giờ.
3. Phần cọc của chủ sân được giữ đến khi hết giờ đá, rồi chuyển vào ngày làm việc kế tiếp kèm danh sách lượt đặt.
4. Nút Không đá vì mưa chỉ mở khi dữ liệu thời tiết cho thấy khu vực sân đang mưa, để không ai dùng lý do mưa để né mốc hủy. Chủ sân nhận thông báo sau khi khách đã quyết định.

### 3. Trở thành chủ sân và mở sân

1. Người dùng gửi yêu cầu kèm tên và địa chỉ sân. Hệ thống tự kiểm tra sân có tồn tại trên Google Maps không. Có thì Admin gọi số điện thoại của sân trên Google Maps để xác minh đúng chủ, rồi cấp quyền. Tài khoản chuyển hẳn thành chủ sân.
2. Chủ sân khai báo cụm sân, sân con, sân ghép, giờ mở cửa và bảng giá.
3. Chủ sân khai báo mức cọc, mốc hủy và tài khoản ngân hàng nhận tiền.
4. Đủ thông tin thì bật hiển thị, khách tìm thấy và đặt được sân.

### 4. Chủ sân vận hành hằng ngày

1. Mở lịch sân theo ngày hoặc tuần. Mỗi ô cho biết trống, chờ cọc, đã đặt hoặc bảo trì.
2. Nhập khách gọi điện vào ô trống ngay khi nhận, khóa giờ khi bảo trì.
3. Đổi sân con hoặc hủy khi sân gặp sự cố, chat với người dùng hoặc gọi cho guest.
4. Sau giờ đá, ghi số tiền thu tại sân và đánh dấu Hoàn tất hoặc Không đến.
5. Xem doanh thu theo ngày, tuần, tháng.

### 5. Khiếu nại và tiền lệch

| Vấn đề | Ai xử lý | Cách xử lý |
| --- | --- | --- |
| Chuyện ở sân: mặt sân, giờ đá, dịch vụ, tiền thu tại sân | Chủ sân, trên dashboard của mình | Người đặt gửi khiếu nại từ lượt đặt, chủ sân trả lời và đánh dấu đã giải quyết |
| Tiền cọc lệch do lỗi hệ thống | Admin | Khoản lệch bị giữ lại, Admin đối chiếu rồi gắn đúng lượt đặt, hoàn hoặc chuyển lại |

Khi gửi khiếu nại, người đặt chọn loại vấn đề. Chọn tiền cọc thì khiếu nại đi thẳng tới Admin, các loại khác tới chủ sân.

### 6. Lập đội và chat

1. Người dùng tạo đội với tên, loại sân, trình độ, khu vực và trở thành trưởng đội.
2. Trưởng đội mời hoặc duyệt thành viên, gán vị trí trên sân.
3. Đội có phòng chat riêng. Người dùng đã đặt sân có phòng chat với chủ sân.

### 7. Ghép đối (giai đoạn sau)

1. Trưởng đội khai báo loại sân, khung giờ, và một trong ba kiểu: sân nào cũng được trong một quận, muốn một sân cụ thể, hoặc đã đặt sẵn sân.
2. Hệ thống tự kiếm đối thủ theo Elo, quận, giờ và loại sân.
3. Hệ thống tự chọn sân:
   - Cả hai đội đá sân nào cũng được trong quận A: chọn một sân trống trong quận A.
   - Một đội muốn sân A trong quận B, đội kia sân nào cũng được trong quận B: chọn sân A.
   - Một đội đã có sân A ở quận khác, đội kia muốn đá trong quận này: tìm sân trong quận này.
4. Hệ thống hiện màn hình cho hai trưởng đội xem đối thủ, sân, giờ và tiền cọc. Cả hai bấm Chấp nhận thì sang bước sau, một đội từ chối thì hệ thống tìm đối khác.
5. Hệ thống giữ chỗ 30 phút, mỗi đội trả một nửa cọc. Tiền sân còn lại hai đội trả cho chủ sân tại sân.
6. Đủ cọc thì sân được chốt. Chủ sân và hai đội cùng nhận thông báo.
7. Sau trận, hai trưởng đội chấm trình độ và thái độ của nhau. Hệ thống cập nhật Elo và uy tín, không ghi tỉ số.

## Dữ liệu lấy từ đâu

| Dữ liệu | Nguồn | Cập nhật khi nào | Nếu thiếu hoặc sai |
| --- | --- | --- | --- |
| Thông tin sân, ảnh, giờ mở cửa, giá | Chủ sân nhập | Khi chủ sân sửa | Chưa đủ thì không bật hiển thị được |
| Giờ trống | Hệ thống tính từ giờ mở cửa trừ giờ đã đặt, giờ đang giữ chỗ, khách ngoài và giờ khóa | Ngay khi có thay đổi | Kiểm tra lại ở máy chủ lúc bấm Đặt sân |
| Khách gọi điện, khách đến trực tiếp | Chủ sân nhập | Ngay khi nhận khách | Chưa nhập thì web vẫn bán giờ đó |
| Vị trí người tìm | Trình duyệt, khi người dùng cho phép | Mỗi lần tìm | Chọn khu vực bằng tay |
| Tọa độ sân và bản đồ | Google Maps. Web chỉ lưu lâu dài mã địa điểm, vì [quy định của Google](https://developers.google.com/maps/documentation/places/web-service/policies) hạn chế lưu các dữ liệu khác; tên và địa chỉ do chủ sân nhập | Khi tạo hoặc sửa cụm sân | Vẫn tìm được theo khu vực và danh sách |
| Sân có tồn tại hay không | Google Maps, tìm theo tên và địa chỉ | Khi gửi yêu cầu làm chủ sân | Chưa cấp quyền, hướng dẫn đưa sân lên Google Maps rồi gửi lại |
| Trời mưa tại khu vực sân | Dịch vụ thời tiết, chưa chọn nhà cung cấp | Trước và sát giờ đá | Chủ sân xác nhận có mưa để mở nút Không đá vì mưa |
| Danh sách tỉnh thành, phường xã | Danh mục hành chính của Nhà nước | Khi có thay đổi địa giới | Dùng bản gần nhất |
| Danh sách khu vực theo tên quận | Đội dự án tự lập theo tên quận quen dùng ở TP. Hồ Chí Minh, mỗi khu vực gồm nhiều phường | Khi mở thêm thành phố | Phường chưa gán thì không ghép đối theo quận được |
| Tên, số điện thoại người đặt | Guest hoặc người dùng nhập, xác minh bằng OTP | Khi đặt hoặc đăng ký | OTP sai thì không giữ chỗ |
| Giao dịch cọc | payOS | Khi tiền vào tài khoản | Xem phần Trường hợp lỗi |
| Mức cọc, mốc hủy | Chủ sân khai báo | Khi chủ sân sửa, chỉ áp dụng cho lượt đặt mới | Chưa khai báo thì không bật hiển thị được |
| Tiền thu tại sân | Chủ sân nhập sau giờ đá | Sau mỗi trận | Sau 2 giờ tạm lấy theo giá lúc đặt, chủ sân sửa được |
| Doanh thu | Hệ thống tính từ tiền cọc và tiền thu tại sân | Tự động | Mở danh sách lượt đặt để kiểm tra |
| Trình độ ban đầu của đội | Trưởng đội tự khai | Khi tạo đội | Elo chỉnh lại dần qua đánh giá |
| Elo, uy tín | Hệ thống tính từ đánh giá của đối thủ và việc giữ hẹn | Sau mỗi trận | Đối thủ không chấm thì Elo giữ nguyên |

## Trường hợp lỗi và cách xử lý

Nguyên tắc chung: không bán trùng giờ, không mất dấu tiền của khách, và luôn nói cho người dùng biết bước tiếp theo.

### Đặt sân

| Lỗi | Hệ thống xử lý | Người dùng thấy |
| --- | --- | --- |
| Hai người đặt cùng một giờ | Người đến trước được giữ chỗ | Người sau được báo hết sân, kèm giờ gợi ý |
| Giờ bị đặt mất khi guest đang nhập OTP | Không giữ chỗ, chưa thu tiền | Báo ngay, kèm giờ gợi ý |
| OTP sai, hết hạn hoặc không đến | Cho gửi lại, giới hạn số lần | Thời gian chờ trước khi gửi lại |
| Bấm Đặt sân nhiều lần hoặc mạng chập chờn | Chỉ ghi một lượt đặt | Mở lại đúng lượt đang giữ chỗ |
| Khách gọi điện chưa được nhập, giờ đó bị đặt trên web | Chủ sân đổi sân con hoặc hủy một bên | Bên bị hủy được báo và hoàn 100% cọc |

### Tiền cọc

| Lỗi | Hệ thống xử lý | Người dùng thấy |
| --- | --- | --- |
| Quá 10 phút chưa trả cọc | Mở lại khung giờ | Báo mất chỗ, có nút đặt lại |
| Tiền về sau khi hết giờ giữ chỗ | Giờ còn trống thì vẫn đặt thành công, đã có người khác thì hệ thống hoàn 100% | Kết quả và số tiền sẽ được hoàn |
| Chuyển thiếu | Chưa tính là đã đặt; hết giờ vẫn thiếu thì hoàn lại | Số tiền còn thiếu |
| Chuyển thừa | Trừ phần thừa vào tiền sân; khách hủy sau mốc hủy thì hoàn phần thừa cho khách | Số tiền còn phải trả tại sân, hoặc phần thừa sẽ được hoàn |
| Sai nội dung, không khớp lượt đặt nào | Đưa vào danh sách tiền lệch để Admin kiểm tra | Hướng dẫn liên hệ hỗ trợ của web |
| Đối tác báo một giao dịch hai lần | Chỉ ghi nhận một lần | Không ảnh hưởng |
| Đối tác thanh toán bị gián đoạn | Tạm ngừng nhận lượt đặt mới; khi có lại thì đọc bù giao dịch | Báo tạm thời chưa đặt online được, kèm số điện thoại sân |
| Chuyển tiền hoàn cọc hoặc trả chủ sân bị lỗi | Thử lại, không chuyển hai lần; vẫn lỗi thì báo Admin | Nhờ kiểm tra lại số tài khoản, tiền vẫn đang được giữ |

### Sân và chủ sân

| Lỗi | Hệ thống xử lý | Người dùng thấy |
| --- | --- | --- |
| Sân gặp sự cố, không phục vụ được | Chủ sân đổi sân con hoặc hủy kèm lý do | Báo ngay, hoàn 100% cọc nếu hủy |
| Trời mưa trước giờ đá | Hỏi khách có đá không; không đá thì hoàn cọc, mở lại giờ và báo chủ sân | Hai lựa chọn Đá hoặc Không đá vì mưa |
| Sân không tìm thấy trên Google Maps | Giữ yêu cầu ở trạng thái chờ, chưa cấp quyền chủ sân | Cách đưa sân lên Google Maps rồi gửi lại |
| Chủ sân khóa giờ đã có người đặt | Không cho khóa, yêu cầu đổi sân hoặc hủy trước | Người đặt không bị ảnh hưởng |
| Chủ sân đổi giá | Chỉ áp dụng cho lượt đặt mới | Người đã đặt giữ giá cũ |
| Khách không đến | Chủ sân đánh dấu Không đến, hệ thống chuyển cọc cho chủ sân | Lượt đặt ghi Không đến |

### Ghép đối

| Lỗi | Hệ thống xử lý | Người dùng thấy |
| --- | --- | --- |
| Quận không còn sân trống | Không giữ chỗ, không thu cọc | Gợi ý giờ khác hoặc quận lân cận |
| Chỉ một đội trả cọc trong 30 phút | Nhả sân, hoàn 100% cho đội đã trả, trừ 5 uy tín đội chưa trả | Hai đội được báo trận không thành |
| Đội phải bỏ sân đã đặt để đổi quận | Giữ sân cũ cho đến khi sân mới đủ cọc | Số cọc sân cũ được hoàn, hiện trước khi đồng ý |
| Một đội hủy sau khi chốt | Đội còn lại chọn hủy và nhận lại 100%, hoặc giữ sân và trả bù cọc | Hai lựa chọn kèm số tiền |
| Trời mưa, hai đội không thống nhất | Trận giữ nguyên, chỉ hoàn cọc khi cả hai cùng chọn không đá | Lựa chọn của đội kia và lời nhắc thống nhất |
| Không tìm được đối thủ | Nới dần khoảng Elo mỗi 12 giờ | Tình trạng đang tìm |

### Hệ thống và dịch vụ bên ngoài

| Lỗi | Hệ thống xử lý | Người dùng thấy |
| --- | --- | --- |
| SMS không gửi được | Thử lại; kết quả vẫn hiện trên màn hình | Có thể tra cứu bằng số điện thoại và OTP |
| Bản đồ không tải được | Chuyển sang danh sách theo khu vực | Tìm và đặt sân bình thường |
| Mất mạng khi đang chat | Giữ tin và gửi lại khi có mạng, không gửi trùng | Tin đang chờ gửi |
| Truy cập dữ liệu của người khác | Máy chủ từ chối và ghi nhật ký | Báo không có quyền |

## Ngoài phạm vi

**Để giai đoạn sau, đã có thiết kế:**

- Ghép đối, đánh giá đối thủ, Elo và uy tín.
- Diễn đàn cho người chơi lẻ tìm đội.

**Không làm:**

- Nhập tỉ số, bảng xếp hạng theo thắng thua.
- Ứng dụng di động riêng; web chạy tốt trên điện thoại.
- Thu hoặc giữ tiền sân; hệ thống chỉ giữ tiền cọc.
- Tổ chức giải đấu, thuê trọng tài, bán nước, bán đồ thể thao.
- Admin can thiệp vào lịch, giá hay doanh thu của chủ sân, hoặc phân xử khiếu nại về sân.
- Một tài khoản vừa là người chơi vừa là chủ sân.

## Các điểm đã chốt

Chủ dự án trả lời phỏng vấn ngày 25/12/2026.

| Chủ đề | Quyết định |
| --- | --- |
| Mục đích | Kinh doanh thật |
| Chủ sân xóa tài khoản | Được, khi không còn lượt đặt chưa đá, cọc chưa chuyển và khiếu nại chưa giải quyết |
| Cách tính giá | Bảng giá tính theo giờ; lượt đặt qua nhiều khung giá thì tính theo số phút ở mỗi khung |
| Ngày lễ | Hệ thống có sẵn danh sách lễ Việt Nam; chủ sân chỉ đặt giá, không đặt thì dùng giá ngày thường |
| Thời lượng đặt | Chủ sân bật 60, 90, 120 phút theo cụm sân |
| Chuyển thừa rồi hủy sau mốc | Hoàn phần thừa cho khách, chủ sân nhận đúng mức cọc |
| Webhook bị sót | Máy chủ hỏi lại payOS thấy đủ tiền thì vẫn tính là đã đặt |
| Hủy khi đang chờ cọc | Khách tự hủy được, nhả chỗ ngay |
| Nguồn lực | 2 người code. Làm đủ bản cơ bản, không cắt bớt; dự kiến ban đầu 2 tuần, xem kế hoạch bên dưới |
| Ghép đối | Làm ở giai đoạn sau |
| Nơi ra mắt | TP. Hồ Chí Minh, chưa có chủ sân dùng thử |
| Tiền cọc | Web giữ cọc, thu và chuyển qua payOS. Khách không hủy thì web tự chuyển cọc cho chủ sân; hủy trước mốc thì web hoàn cho khách |
| Công nghệ backend | NestJS, PostgreSQL trên Neon, Redis cho WebSocket và job chạy nền, Docker. Frontend khai báo sau |
| Mức cọc và mốc hủy | Do chủ sân khai báo. Hủy trước mốc thì hoàn cọc, hủy sau mốc thì không hoàn. Web phải báo rõ điều này cho khách trước khi trả cọc |
| Trời mưa | Hai đội tự quyết định; không đá thì hệ thống hoàn cọc; chủ sân chỉ biết sau khi hai đội đã quyết định. Hệ thống kiểm tra trời có mưa thật không |
| Kiểm tra chủ sân | Hệ thống kiểm tra sân có trên Google Maps, rồi Admin gọi số điện thoại trên đó để xác minh trước khi cấp quyền |
| Kiếm đối thủ | Hệ thống tự kiếm, hai trưởng đội xem và bấm chấp nhận |
| Bỏ sân đã đặt để đổi quận | Đội đó chịu mất cọc nếu đã qua mốc hủy |
| Tiền sân | Chủ sân tự thu tại sân |
| Tài khoản chủ sân | Mỗi cụm sân một tài khoản |
| Phí | Miễn phí hoàn toàn, thu phí chủ sân tính sau |
| Khiếu nại | Chuyện ở sân do chủ sân tự giải quyết trên dashboard; tiền lệch do lỗi hệ thống do Admin xử lý |
| Pháp lý | Làm sau khi xong sản phẩm. Trước đó chỉ chạy thử, không nhận tiền thật |

## Kế hoạch làm bản cơ bản

Làm đủ bản cơ bản cần khoảng 36 ngày công, tức 18 ngày làm việc cho 2 người. Tính thêm dự phòng thì khoảng 4 tuần, thay vì 2 tuần. Số ngày là ước lượng ban đầu, hai bạn code cần xem lại.

| Tuần | Phần làm | Ngày công |
| --- | --- | --- |
| 1 đến 2 | Tài khoản, OTP, vai trò, Admin cấp quyền | 2,5 |
| 1 đến 2 | Khai báo cụm sân, sân con, giá, mức cọc, mốc hủy, kiểm tra Google Maps | 3 |
| 1 đến 2 | Lịch sân, khách ngoài, khóa giờ | 3 |
| 1 đến 2 | Tìm sân dạng danh sách, chi tiết, giờ trống | 2,5 |
| 1 đến 2 | Đặt sân, giữ chỗ, mã QR, nhận báo có tiền | 3,5 |
| 1 đến 2 | Hủy, hoàn cọc, chuyển cọc cho chủ sân | 2,5 |
| 1 đến 2 | SMS, tra cứu lịch đặt, doanh thu tổng | 1 |
| 3 đến 4 | Lập và quản lý đội | 2 |
| 3 đến 4 | Chat đội, chat với chủ sân | 3 |
| 3 đến 4 | Bản đồ | 1,5 |
| 3 đến 4 | Sân ghép | 1,5 |
| 3 đến 4 | Thông báo trên web và thông báo đẩy | 1,5 |
| 3 đến 4 | Khiếu nại trên dashboard chủ sân | 1,5 |
| 3 đến 4 | Màn hình tiền lệch của Admin | 1 |
| 3 đến 4 | Không đá vì mưa, dữ liệu thời tiết | 1 |
| 3 đến 4 | Doanh thu chi tiết | 1 |
| 3 đến 4 | Kiểm thử, sửa lỗi | 4 |
|  | **Tổng** | **36** |

Hết tuần 2, web đã đặt sân và trả cọc thử được từ đầu đến cuối. Lúc này web dùng bản giả lập payOS, vì tài liệu của payOS không nêu môi trường thử. Trước khi ra mắt mới thử payOS thật bằng số tiền nhỏ của đội dự án.

**Việc cần làm ngay từ tuần đầu:**

1. Đăng ký payOS gồm kênh thanh toán và kênh chi. Hỏi rõ họ có cho giữ cọc rồi chuyển cho chủ sân không, phí, hạn mức và hồ sơ cần có.
2. Đăng ký dịch vụ SMS và Google Maps.
3. Mời 3 đến 5 chủ sân trong cùng một khu vực dùng thử. Không có sân thật thì khách không có gì để đặt.

**Sau khi xong sản phẩm, trước khi nhận tiền thật:** hoàn tất các việc ở phần Pháp lý cần kiểm tra bên dưới, gồm lập công ty và đăng ký nền tảng.

## Pháp lý cần kiểm tra

Các việc cần làm để web được giữ cọc và chuyển cho chủ sân. Đây là kết quả tra cứu ngày 25/12/2026, cần luật sư và kế toán xác nhận trước khi ra mắt.

| Việc | Yêu cầu | Căn cứ |
| --- | --- | --- |
| Lập công ty | Chủ quản nền tảng trung gian phải là pháp nhân; hộ kinh doanh không đủ | [Luật Thương mại điện tử 122/2025/QH15](https://hethongphapluat.com/law-no-122-2025-qh15-dated-december-10-2025-on-electronic-commerce.html), Điều 14 |
| Đăng ký nền tảng với Bộ Công Thương | Nộp trên Cổng dịch vụ công quốc gia: tờ khai, đề án hoạt động, mẫu hợp đồng với chủ sân. Trả lời trong 7 ngày làm việc khi hồ sơ hợp lệ. Chỉ được vận hành sau khi có xác nhận | [Nghị định 248/2026/NĐ-CP](https://congbaocdn.chinhphu.vn/180507251028987904/2026/7/18/469983-1784195076_v1_1784336573_signed.pdf), Điều 25, 27, 30 |
| Hợp đồng điện tử với chủ sân | Ghi rõ cách giữ tiền, đối soát, thanh toán và rút tiền | Nghị định 248/2026/NĐ-CP, Điều 26 khoản 2 |
| Xác nhận với payOS và ký dịch vụ | Web không tự làm dịch vụ thu hộ, chi hộ. payOS thu cọc, hoàn cọc và chuyển cho chủ sân theo lệnh của web; tiền chi lấy từ ví Bảo Kim. Cần họ xác nhận bằng văn bản mô hình này được phép | [Nghị định 52/2024/NĐ-CP](https://luatminhkhue.vn/van-ban/nghi-dinh-52-2024-nd-cp.aspx), Điều 8 và 22 |
| Khấu trừ thuế thay chủ sân | Nền tảng có cả đặt hàng và thanh toán phải khấu trừ, nộp thay thuế cho người bán là hộ hoặc cá nhân kinh doanh. Dịch vụ là 7% doanh thu mỗi giao dịch. Cần hỏi thuế xem tính trên tiền cọc hay cả tiền sân | [Nghị định 252/2026/NĐ-CP, theo bài tổng hợp](https://vnen.vn/bai-viet/san-tmdt-khau-tru-thue-nguoi-ban-2026) |
| Xác thực danh tính chủ sân | Thu thông tin định danh trước khi cho mở sân; xác thực điện tử áp dụng từ 01/01/2027 | Nghị định 248/2026/NĐ-CP, Điều 18 và 52 |

Dữ liệu cá nhân nằm ở phần Pháp luật cần lưu ý trong tab Bản cơ bản.
