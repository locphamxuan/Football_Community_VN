# Các tình huống chưa xử lý (edge case)

Edge case là tình huống ít gặp nhưng dễ gây lỗi, ví dụ khách chuyển thừa tiền. File này liệt kê các tình huống hệ thống **chưa** xử lý. Tình huống đã xử lý nằm trong các bảng kiểm tra dữ liệu ở [03-tinh-nang-theo-vai-tro.md](03-tinh-nang-theo-vai-tro.md).

## Cách bổ sung

1. Thêm một dòng vào đúng nhóm bên dưới, dùng mã `EC-xx` kế tiếp. Không dùng lại mã cũ. Mã kế tiếp: **EC-50**.
2. Nhóm A cần chủ dự án quyết định. Có câu trả lời thì ghi cách xử lý và chuyển sang nhóm B.
3. Làm xong và có test thì xóa dòng đó, ghi quy tắc vào file 03 trong cùng nhánh với code.

## A. Chưa có cách xử lý, cần chủ dự án quyết định

| Mã | Trường hợp | Hiện nay xảy ra gì | Đề xuất |
| --- | --- | --- | --- |
| EC-01 | Chưa nạp ngày lễ của năm sau (mới có năm 2027) | Ngày lễ bị tính theo giá ngày thường, không ai được báo | Báo Admin từ ngày 01/12 nếu chưa có lịch năm sau |
| EC-02 | Người dùng đổi hoặc mất số điện thoại | Không đổi số được; ai giữ số cũ thì đặt lại được mật khẩu qua OTP | Thêm chức năng đổi số, xác minh bằng mật khẩu và OTP gửi về số mới |
| EC-03 | Người lạ cố nhập sai mật khẩu 5 lần của người khác | Chủ tài khoản bị khóa đăng nhập 15 phút | Khóa theo cả số điện thoại lẫn mạng (IP) của người nhập sai |
| EC-04 | Mở web ở hai tab, cả hai cùng xin gia hạn đăng nhập một lúc | Hệ thống tưởng có người dùng trộm mã đăng nhập nên đăng xuất cả hai tab | Cho phép dùng lại mã cũ trong vài giây, hoặc giao diện chỉ gia hạn ở một tab |
| EC-05 | Khách được hoàn cọc nhưng không nhập tài khoản nhận tiền | Chưa có thời hạn, tiền nằm lại trong hệ thống | Nhắc vài lần, sau một thời hạn thì chuyển Admin |
| EC-06 | Chủ sân ngừng kinh doanh mà không hủy các lượt đặt | Khách đến sân không đá được; khiếu nại về chủ sân, Admin không phân xử | Cho Admin tạm giữ khoản cọc khi có nhiều khiếu nại |
| EC-07 | Một người dùng nhiều số điện thoại để giữ chỗ | Vượt được giới hạn 3 lượt Chờ cọc (QT-06) | Giới hạn thêm theo mạng (IP) hoặc thiết bị |
| EC-08 | Sân nghỉ hoặc mở giờ khác vào ngày lễ | Chủ sân phải khóa giờ từng sân con bằng tay | Thêm giờ mở cửa theo ngày cụ thể |
| EC-09 | Địa điểm trên Google Maps bị xóa hoặc đổi mã | Chủ sân không sửa được vị trí sân | Cho Admin gắn lại mã địa điểm |
| EC-10 | Ảnh tải lên có sẵn vị trí GPS bên trong | Ảnh lưu nguyên bản, người xem đọc được vị trí chụp | Xóa thông tin ẩn trong ảnh khi lưu |
| EC-11 | Người dưới 16 tuổi đăng ký | Không hỏi tuổi | Thêm ô xác nhận đủ 16 tuổi, chờ luật sư xác nhận |
| EC-12 | Máy chủ dừng giữa lúc lưu ảnh | Còn lại file không ai dùng | Tự dọn file định kỳ |
| EC-13 | Mã đăng nhập (refresh token) đã hết hạn | Nằm mãi trong cơ sở dữ liệu | Tự xóa định kỳ |
| EC-14 | Khách hủy đúng thời điểm mốc hủy | Tài liệu chỉ nói "trước" và "sau" | Đúng mốc vẫn được hoàn |
| EC-15 | payOS nhận giao dịch sai số tiền hay tự từ chối | Chưa có tài liệu xác nhận | Hỏi payOS trước bước 10; máy chủ vẫn luôn kiểm tra số tiền |
| EC-16 | Khấu trừ thuế trên khoản chuyển cho chủ sân | Chưa biết tính trên tiền cọc hay cả tiền sân | Hỏi thuế và kế toán trước khi nhận tiền thật |
| EC-17 | Đổi sân con (DS-05), ghi nhận sau giờ đá (DS-07) và lịch đặt của tôi (SB-08) chưa nằm trong bước nào | Có nguy cơ bị bỏ sót | Đưa cả ba vào bước 6 |
| EC-18 | Tài khoản Admin quên mật khẩu hoặc cần khóa | Đặt lại qua OTP như người dùng; không khóa được tài khoản Admin | Thêm lệnh khóa tài khoản chạy trên máy chủ |
| EC-49 | Gõ tìm kiếm không dấu, ví dụ "san bong go vap" | Không ra "Sân bóng Gò Vấp", phải gõ đúng dấu | Cho phép tìm không dấu, cần thêm một phần mở rộng của Postgres (`unaccent`) và một migration |

## B. Đã chốt cách xử lý, chờ làm

### Đặt sân

| Mã | Trường hợp | Cách xử lý | Bước |
| --- | --- | --- | --- |
| EC-19 | Hai người đặt cùng một giờ trên web | Người đến trước được giữ chỗ; người sau được báo hết sân, kèm giờ gợi ý. Phần chặn trùng giờ trong cơ sở dữ liệu đã có | 5 |
| EC-20 | Giờ bị đặt mất khi guest đang nhập OTP | Không giữ chỗ, chưa thu tiền, báo ngay kèm giờ gợi ý | 5 |
| EC-21 | Bấm Đặt sân nhiều lần hoặc mạng chập chờn | Chỉ ghi một lượt đặt, mở lại đúng lượt đang giữ chỗ | 5 |
| EC-22 | Guest đặt bằng số của tài khoản người dùng | Đặt được sau khi nhập đúng OTP, lượt đặt vào lịch đặt của tài khoản đó | 5 |
| EC-23 | Guest đặt bằng số của tài khoản chủ sân | Không cho đặt, đề nghị dùng số khác | 5 |
| EC-24 | Khách gọi điện chưa được nhập, giờ đó bị đặt trên web | Chủ sân đổi sân con hoặc hủy một bên; bên bị hủy được báo và hoàn 100% cọc | 6 |

### Tiền cọc

| Mã | Trường hợp | Cách xử lý | Bước |
| --- | --- | --- | --- |
| EC-25 | Quá 10 phút chưa trả cọc | Mở lại khung giờ, báo mất chỗ và có nút đặt lại | 5 |
| EC-26 | Tiền về sau khi hết giờ giữ chỗ | Giờ còn trống thì vẫn đặt thành công, đã có người khác thì hoàn 100% | 5, 6 |
| EC-27 | Chuyển thiếu | Chưa tính là đã đặt, báo số còn thiếu; hết giờ vẫn thiếu thì hoàn lại | 5, 6 |
| EC-28 | Chuyển thừa | Không nhận, báo ngay, hoàn lại toàn bộ; còn giờ giữ chỗ thì tạo mã QR mới | 5, 6 |
| EC-29 | Chuyển thêm khi đã đặt thành công | Hoàn khoản chuyển thêm, lượt đặt giữ nguyên | 5, 6 |
| EC-30 | Khách hủy khi đang chờ cọc rồi tiền mới về | Hoàn 100% | 6 |
| EC-31 | Tiền vào không khớp lượt đặt nào | Đưa vào danh sách tiền lệch để Admin kiểm tra | 6 |
| EC-32 | Đối tác báo một giao dịch hai lần | Chỉ ghi nhận một lần | 5 |
| EC-33 | payOS báo có tiền nhưng web không nhận được tin báo | Máy chủ tự hỏi lại payOS; đúng số tiền thì vẫn tính là đã đặt | 5 |
| EC-34 | Đối tác thanh toán bị gián đoạn | Tạm ngừng nhận lượt đặt mới, báo kèm số điện thoại sân; khi có lại thì đọc bù giao dịch | 5, 10 |
| EC-35 | Lệnh hoàn hoặc chuyển cọc bị lỗi, hoặc chưa rõ kết quả | Hỏi lại kết quả trước, không chuyển hai lần; vẫn lỗi thì báo Admin | 6 |
| EC-36 | Ví chi không đủ tiền | Hoàn cho khách trước, phần còn lại chờ, báo Admin nạp thêm | 6 |

### Tài khoản, sân và hệ thống

| Mã | Trường hợp | Cách xử lý | Bước |
| --- | --- | --- | --- |
| EC-37 | Người dùng xóa tài khoản hoặc được cấp quyền chủ sân khi còn lượt đặt chưa đá | Chặn | 5 |
| EC-38 | Chủ sân xóa tài khoản khi còn cọc chưa chuyển hoặc khiếu nại chưa giải quyết | Chặn | 6, 9 |
| EC-39 | Xóa tài khoản khi đang là trưởng đội, hoặc cấp quyền chủ sân khi còn trong đội | Chặn | 8 |
| EC-40 | Chủ sân hủy lượt đặt trên web | Báo người đặt ngay, hoàn 100% cọc. Hiện hủy được nhưng chưa có hoàn cọc và thông báo | 6, 7 |
| EC-41 | SMS báo kết quả đặt sân không gửi được | Thử lại; kết quả vẫn hiện trên màn hình, tra cứu được bằng số điện thoại và OTP | 7 |
| EC-42 | Mất mạng khi đang chat | Giữ tin và gửi lại khi có mạng, không gửi trùng | 8 |
| EC-43 | Nơi giữ danh sách việc chờ (Redis) bị mất dữ liệu | Mỗi phút hệ thống tự rà lại cơ sở dữ liệu chính và tạo lại việc còn thiếu | 5 |

## C. Để giai đoạn sau

| Mã | Trường hợp | Ghi chú |
| --- | --- | --- |
| EC-44 | Không đá được vì mưa (QT-32, TB-16) | Hiện theo quy tắc hủy thường: khách hủy theo mốc hủy, hoặc chủ sân hủy thì khách được hoàn đủ |
| EC-45 | Ghép đối: quận không còn sân trống | Không giữ chỗ, không thu cọc; gợi ý giờ khác hoặc quận lân cận |
| EC-46 | Ghép đối: chỉ một đội trả cọc trong 30 phút | Nhả sân, hoàn 100% cho đội đã trả, trừ 5 uy tín đội chưa trả |
| EC-47 | Ghép đối: một đội hủy sau khi chốt, hoặc phải bỏ sân đã đặt để đổi quận | Đội còn lại chọn hủy và nhận lại 100%, hoặc giữ sân và trả bù cọc. Đổi quận thì giữ sân cũ đến khi sân mới đủ cọc |
| EC-48 | Ghép đối: không tìm được đối thủ | Cứ 12 giờ lại nới rộng khoảng chênh lệch trình độ (điểm Elo) |

### Thiết kế ghép đối đã có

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
