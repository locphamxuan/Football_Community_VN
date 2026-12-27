# Luồng chính của hệ thống

Đọc file này trước để hiểu tổng quan. Chi tiết nằm ở ba file còn lại:

- [02-edge-case.md](02-edge-case.md): các tình huống đặc biệt (edge case) hệ thống chưa xử lý.
- [03-tinh-nang-theo-vai-tro.md](03-tinh-nang-theo-vai-tro.md): mỗi vai trò làm được gì, dữ liệu nhập vào bị kiểm tra thế nào và các quy tắc.
- [04-ky-thuat.md](04-ky-thuat.md): công nghệ, dùng để làm gì và cách làm.

## Hệ thống làm gì

Web giúp người chơi tìm sân bóng còn trống, đặt và trả cọc online, có kết quả ngay mà không phải gọi điện. Chủ sân có một lịch sân tự cập nhật, không phải nhận hay duyệt từng lượt đặt.

Dự án làm để kinh doanh thật, ra mắt ở TP. Hồ Chí Minh, miễn phí cho cả người chơi và chủ sân. Hiện chỉ làm phần máy chủ (backend) của bản cơ bản, chưa làm giao diện.

## Ai dùng

| Vai trò | Là ai | Việc chính |
| --- | --- | --- |
| Guest | Người chưa đăng nhập | Tìm sân, đặt sân bằng số điện thoại và OTP |
| Người dùng | Người chơi có tài khoản | Như guest, thêm lịch đặt, hồ sơ, đội, chat |
| Trưởng đội | Người dùng lập đội hoặc được chuyển quyền | Quản lý đội, đặt sân dưới tên đội |
| Chủ sân | Tài khoản được Admin cấp quyền | Khai báo sân, vận hành lịch, thu tiền tại sân |
| Admin | Người vận hành web | Cấp quyền chủ sân, xử lý tiền cọc bị lệch |

Một tài khoản chỉ có một vai trò. Mỗi tài khoản chủ sân quản lý đúng một cụm sân.

## Từ hay dùng

- **Cọc:** phần tiền trả trước để giữ sân. Web giữ khoản này, phần còn lại trả tại sân.
- **Mốc hủy:** số giờ trước giờ đá mà khách còn được hủy và lấy lại cọc, ví dụ 24 giờ.
- **Giữ chỗ:** khung giờ được để riêng 10 phút cho khách trả cọc, người khác không đặt được.
- **OTP:** mã 6 số gửi qua tin nhắn để xác minh số điện thoại.
- **payOS:** dịch vụ thanh toán web dùng để thu, hoàn và chuyển tiền cọc.
- **Ví chi:** ví riêng web phải nạp tiền trước, dùng để hoàn cọc cho khách và chuyển cọc cho chủ sân.
- **Tiền lệch:** khoản tiền không khớp với lượt đặt nào hoặc sai số tiền.
- **Cụm sân:** một địa điểm kinh doanh, có địa chỉ và giờ mở cửa, gồm nhiều sân con.
- **Sân con:** một mặt sân cụ thể loại 5, 7 hoặc 11 người.
- **Sân ghép:** sân con tạo từ nhiều sân nhỏ, ví dụ hai sân 5 thành một sân 7.
- **Khung giờ:** khoảng thời gian đặt được trên một sân con.
- **Khách ngoài:** khách gọi điện hoặc đến trực tiếp, do chủ sân nhập vào lịch.
- **Lượt đặt:** một khung giờ đã có người đặt. Hệ thống tự ghi lại, không ai phải gửi hay duyệt.

## Bức tranh chung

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

## Luồng 1: trở thành chủ sân và mở sân

1. Người dùng gửi yêu cầu kèm tên và địa chỉ sân. Hệ thống tự kiểm tra sân có tồn tại trên Google Maps không. Có thì Admin gọi số điện thoại của sân trên Google Maps để xác minh đúng chủ, rồi cấp quyền. Tài khoản chuyển hẳn thành chủ sân.
2. Chủ sân khai báo cụm sân, sân con, sân ghép, giờ mở cửa và bảng giá.
3. Chủ sân khai báo mức cọc, mốc hủy và tài khoản ngân hàng nhận tiền.
4. Đủ thông tin thì bật hiển thị, khách tìm thấy và đặt được sân.

## Luồng 2: đặt sân

1. Tìm sân theo vị trí hoặc khu vực, lọc theo ngày, giờ, loại sân, giá.
2. Mở chi tiết sân, chọn giờ trống và thời lượng, thấy tổng tiền, tiền cọc và chính sách hủy.
3. Bấm Đặt sân. Guest nhập thêm tên, số điện thoại và mã OTP.
4. Hệ thống kiểm tra sân trống và báo ngay. Còn thì tự xếp sân con và giữ chỗ 10 phút. Hết thì gợi ý giờ trống gần nhất.
5. Người đặt quét mã QR để trả cọc theo mức sân khai báo. Hệ thống giữ khoản cọc này.
6. Hệ thống nhận báo có tiền từ đối tác thanh toán, đối chiếu và báo đặt sân thành công. Guest nhận SMS, người dùng nhận thông báo trên web.
7. Giờ đã đặt tự hiện trên lịch của chủ sân.
8. Đến đá và trả phần tiền còn lại cho chủ sân tại sân.

## Luồng 3: tiền cọc

Hệ thống chỉ giữ tiền cọc. Mỗi sân tự khai báo mốc hủy, tính bằng số giờ trước giờ đá.

| Tình huống | Tiền cọc |
| --- | --- |
| Khách hủy trước mốc hủy | Hoàn đủ cho khách |
| Khách hủy sau mốc hủy | Chuyển cho chủ sân |
| Khách đến đá | Chuyển cho chủ sân, tính vào tiền sân |
| Khách không đến | Chuyển cho chủ sân |
| Chủ sân hủy | Hoàn đủ cho khách |

1. Trước khi trả cọc và trước khi hủy, khách luôn thấy mốc hủy và số tiền được hoàn.
2. Khi được hoàn, khách nhập tài khoản ngân hàng, hệ thống chuyển lại trong 24 giờ.
3. Phần cọc của chủ sân được giữ đến khi hết giờ đá, rồi chuyển vào ngày làm việc kế tiếp kèm danh sách lượt đặt.

## Luồng 4: chủ sân vận hành hằng ngày

1. Mở lịch sân theo ngày hoặc tuần. Mỗi ô cho biết trống, chờ cọc, đã đặt hoặc bảo trì.
2. Nhập khách gọi điện vào ô trống ngay khi nhận, khóa giờ khi bảo trì.
3. Đổi sân con hoặc hủy khi sân gặp sự cố, chat với người dùng hoặc gọi cho guest.
4. Sau giờ đá, ghi số tiền thu tại sân và đánh dấu Hoàn tất hoặc Không đến.
5. Xem doanh thu theo ngày, tuần, tháng.

## Luồng 5: khiếu nại và tiền lệch

| Vấn đề | Ai xử lý | Cách xử lý |
| --- | --- | --- |
| Chuyện ở sân: mặt sân, giờ đá, dịch vụ, tiền thu tại sân | Chủ sân, trên trang quản lý của mình | Người đặt gửi khiếu nại từ lượt đặt, chủ sân trả lời và đánh dấu đã giải quyết |
| Tiền cọc lệch do lỗi hệ thống | Admin | Khoản lệch bị giữ lại, Admin đối chiếu rồi gắn đúng lượt đặt, hoàn hoặc chuyển lại |

Khi gửi khiếu nại, người đặt chọn loại vấn đề. Chọn tiền cọc thì khiếu nại đi thẳng tới Admin, các loại khác tới chủ sân.

## Luồng 6: đội và chat

1. Người dùng tạo đội với tên, loại sân, trình độ, khu vực và trở thành trưởng đội.
2. Trưởng đội mời hoặc duyệt thành viên, gán vị trí trên sân.
3. Đội có phòng chat riêng. Người dùng đã đặt sân có phòng chat với chủ sân.

## Vòng đời một lượt đặt

```mermaid
stateDiagram-v2
    state "Chờ cọc" as P
    state "Đã đặt" as B
    state "Hoàn tất" as C
    state "Hết hạn" as E
    state "Đã hủy" as X
    state "Không đến" as N
    [*] --> P: khách bấm Đặt sân
    [*] --> B: chủ sân nhập khách ngoài
    P --> B: đã nhận đúng số tiền cọc
    P --> E: quá 10 phút
    P --> X: khách hủy
    E --> B: tiền về trễ, giờ còn trống
    B --> C: đã đá
    B --> X: một bên hủy
    B --> N: khách vắng mặt
```

Hệ thống tự chuyển trạng thái khi nhận cọc hoặc hết giờ giữ chỗ. Khách ngoài do chủ sân nhập bắt đầu ngay ở Đã đặt và không cần cọc trên web.

## Làm đến đâu rồi

Làm theo 10 bước, xem bảng đầy đủ ở [04-ky-thuat.md](04-ky-thuat.md#thứ-tự-làm-10-bước).

| Luồng | Tình trạng |
| --- | --- |
| 1. Trở thành chủ sân và mở sân | Đã có |
| 2. Đặt sân | Đã có tìm sân và xem giờ trống; đặt sân và trả cọc ở bước 5 |
| 3. Tiền cọc | Bước 5 và 6 |
| 4. Vận hành hằng ngày | Đã có lịch, khách ngoài, khóa giờ, hủy; còn lại ở các bước sau |
| 5. Khiếu nại và tiền lệch | Bước 6 và 9 |
| 6. Đội và chat | Bước 8 |

## Dữ liệu lấy từ đâu

| Dữ liệu | Nguồn | Cập nhật khi nào | Nếu thiếu hoặc sai |
| --- | --- | --- | --- |
| Thông tin sân, ảnh, giờ mở cửa, giá | Chủ sân nhập | Khi chủ sân sửa | Chưa đủ thì không bật hiển thị được |
| Giờ trống | Hệ thống tính từ giờ mở cửa trừ giờ đã đặt, giờ đang giữ chỗ, khách ngoài và giờ khóa | Ngay khi có thay đổi | Kiểm tra lại ở máy chủ lúc bấm Đặt sân |
| Khách gọi điện, khách đến trực tiếp | Chủ sân nhập | Ngay khi nhận khách | Chưa nhập thì web vẫn bán giờ đó |
| Vị trí người tìm | Trình duyệt, khi người dùng cho phép | Mỗi lần tìm | Chọn khu vực bằng tay |
| Tọa độ sân và bản đồ | Google Maps. Web chỉ lưu lâu dài mã địa điểm, vì [quy định của Google](https://developers.google.com/maps/documentation/places/web-service/policies) hạn chế lưu các dữ liệu khác; tên và địa chỉ do chủ sân nhập | Khi tạo hoặc sửa cụm sân | Vẫn tìm được theo khu vực và danh sách |
| Sân có tồn tại hay không | Google Maps, tìm theo tên và địa chỉ | Khi gửi yêu cầu làm chủ sân | Chưa cấp quyền, hướng dẫn đưa sân lên Google Maps rồi gửi lại |
| Danh sách tỉnh thành, phường xã | Danh mục hành chính của Nhà nước | Khi có thay đổi địa giới | Dùng bản gần nhất |
| Danh sách khu vực theo tên quận | Đội dự án tự lập theo tên quận quen dùng ở TP. Hồ Chí Minh, mỗi khu vực gồm nhiều phường | Khi mở thêm thành phố | Phường chưa gán thì không ghép đối theo quận được |
| Tên, số điện thoại người đặt | Guest hoặc người dùng nhập, xác minh bằng OTP | Khi đặt hoặc đăng ký | OTP sai thì không giữ chỗ |
| Giao dịch cọc | payOS | Khi tiền vào tài khoản | Xem phần Trường hợp lỗi |
| Mức cọc, mốc hủy | Chủ sân khai báo | Khi chủ sân sửa, chỉ áp dụng cho lượt đặt mới | Chưa khai báo thì không bật hiển thị được |
| Tiền thu tại sân | Chủ sân nhập sau giờ đá | Sau mỗi trận | Sau 2 giờ tạm lấy theo giá lúc đặt, chủ sân sửa được |
| Doanh thu | Hệ thống tính từ tiền cọc và tiền thu tại sân | Tự động | Mở danh sách lượt đặt để kiểm tra |
| Trình độ ban đầu của đội | Trưởng đội tự khai | Khi tạo đội | Elo chỉnh lại dần qua đánh giá |

## Ngoài phạm vi

**Để giai đoạn sau, đã có thiết kế:**

- Ghép đối, đánh giá đối thủ, Elo và uy tín.
- Diễn đàn cho người chơi lẻ tìm đội.
- Không đá vì mưa: khách (hoặc cả hai đội khi ghép đối) tự quyết định, hệ thống kiểm tra khu vực sân có mưa thật, hoàn đủ cọc kể cả sau mốc hủy, mở lại giờ rồi báo chủ sân. Ghép đối mà hai đội không thống nhất thì trận giữ nguyên. Khi chưa có phần này, trời mưa theo đúng quy tắc hủy thường: khách hủy theo mốc hủy, hoặc chủ sân hủy thì khách được hoàn đủ.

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
| Danh mục phường, xã | Theo địa giới từ 01/7/2025, gồm cả Bình Dương và Bà Rịa - Vũng Tàu cũ: 168 đơn vị |
| Ngày lễ | Hệ thống có sẵn danh sách lễ Việt Nam, tính cả ngày nghỉ bù; chủ sân chỉ đặt giá, không đặt thì dùng giá ngày thường |
| Thời lượng đặt | Chủ sân bật 60, 90, 120 phút theo cụm sân |
| Số tiền cọc | Khách phải trả đúng số tiền. Chuyển thừa thì không nhận, báo ngay và hoàn lại toàn bộ (chốt ngày 27/12/2026) |
| payOS báo có tiền nhưng web không nhận được tin báo | Máy chủ tự hỏi lại payOS, thấy đúng số tiền thì vẫn tính là đã đặt |
| Hủy khi đang chờ cọc | Khách tự hủy được, nhả chỗ ngay |
| Nguồn lực | 2 người code. Làm đủ bản cơ bản, không cắt bớt; dự kiến ban đầu 2 tuần, ước lượng lại là khoảng 4 tuần |
| Ghép đối | Làm ở giai đoạn sau |
| Nơi ra mắt | TP. Hồ Chí Minh, chưa có chủ sân dùng thử |
| Tiền cọc | Web giữ cọc, thu và chuyển qua payOS. Khách không hủy thì web tự chuyển cọc cho chủ sân; hủy trước mốc thì web hoàn cho khách |
| Công nghệ backend | NestJS, PostgreSQL trên Neon, Redis cho cập nhật tức thì và việc chạy nền, Docker. Frontend khai báo sau |
| Mức cọc và mốc hủy | Do chủ sân khai báo. Hủy trước mốc thì hoàn cọc, hủy sau mốc thì không hoàn. Web phải báo rõ điều này cho khách trước khi trả cọc |
| Trời mưa | Chưa làm ở bản cơ bản, để giai đoạn sau (chốt ngày 27/12/2026). Trong lúc đó áp dụng quy tắc hủy thường |
| Kiểm tra chủ sân | Hệ thống kiểm tra sân có trên Google Maps, rồi Admin gọi số điện thoại trên đó để xác minh trước khi cấp quyền |
| Kiếm đối thủ | Hệ thống tự kiếm, hai trưởng đội xem và bấm chấp nhận |
| Bỏ sân đã đặt để đổi quận | Đội đó chịu mất cọc nếu đã qua mốc hủy |
| Tiền sân | Chủ sân tự thu tại sân |
| Tài khoản chủ sân | Mỗi cụm sân một tài khoản |
| Phí | Miễn phí hoàn toàn, thu phí chủ sân tính sau |
| Khiếu nại | Chuyện ở sân do chủ sân tự giải quyết trên trang quản lý; tiền lệch do lỗi hệ thống do Admin xử lý |
| Pháp lý | Làm sau khi xong sản phẩm. Trước đó chỉ chạy thử, không nhận tiền thật |
| Tài khoản mẫu | Ba tài khoản mẫu đăng nhập bằng email, chỉ có khi chạy thử (ngày 27/12/2026). Người dùng thật vẫn đăng ký bằng số điện thoại và OTP |

## Trước khi ra mắt

Việc cần làm sớm:

1. Đăng ký payOS gồm kênh thanh toán và kênh chi. Hỏi rõ họ có cho giữ cọc rồi chuyển cho chủ sân không, phí, hạn mức và hồ sơ cần có.
2. Đăng ký dịch vụ SMS và Google Maps.
3. Mời 3 đến 5 chủ sân trong cùng một khu vực dùng thử.

### Pháp lý cần kiểm tra

Các việc cần làm để web được giữ cọc và chuyển cho chủ sân. Đây là kết quả tra cứu ngày 25/12/2026, cần luật sư và kế toán xác nhận trước khi ra mắt.

| Việc | Yêu cầu | Căn cứ |
| --- | --- | --- |
| Lập công ty | Chủ quản nền tảng trung gian phải là pháp nhân; hộ kinh doanh không đủ | [Luật Thương mại điện tử 122/2025/QH15](https://hethongphapluat.com/law-no-122-2025-qh15-dated-december-10-2025-on-electronic-commerce.html), Điều 14 |
| Đăng ký nền tảng với Bộ Công Thương | Nộp trên Cổng dịch vụ công quốc gia: tờ khai, đề án hoạt động, mẫu hợp đồng với chủ sân. Trả lời trong 7 ngày làm việc khi hồ sơ hợp lệ. Chỉ được vận hành sau khi có xác nhận | [Nghị định 248/2026/NĐ-CP](https://congbaocdn.chinhphu.vn/180507251028987904/2026/7/18/469983-1784195076_v1_1784336573_signed.pdf), Điều 25, 27, 30 |
| Hợp đồng điện tử với chủ sân | Ghi rõ cách giữ tiền, đối soát, thanh toán và rút tiền | Nghị định 248/2026/NĐ-CP, Điều 26 khoản 2 |
| Xác nhận với payOS và ký dịch vụ | Web không tự làm dịch vụ thu hộ, chi hộ. payOS thu cọc, hoàn cọc và chuyển cho chủ sân theo lệnh của web; tiền chi lấy từ ví Bảo Kim. Cần họ xác nhận bằng văn bản mô hình này được phép | [Nghị định 52/2024/NĐ-CP](https://luatminhkhue.vn/van-ban/nghi-dinh-52-2024-nd-cp.aspx), Điều 8 và 22 |
| Khấu trừ thuế thay chủ sân | Nền tảng có cả đặt hàng và thanh toán phải khấu trừ, nộp thay thuế cho người bán là hộ hoặc cá nhân kinh doanh. Dịch vụ là 7% doanh thu mỗi giao dịch. Cần hỏi thuế xem tính trên tiền cọc hay cả tiền sân | [Nghị định 252/2026/NĐ-CP, theo bài tổng hợp](https://vnen.vn/bai-viet/san-tmdt-khau-tru-thue-nguoi-ban-2026) |
| Xác thực danh tính chủ sân | Thu thông tin định danh trước khi cho mở sân; xác thực điện tử áp dụng từ 01/01/2027 | Nghị định 248/2026/NĐ-CP, Điều 18 và 52 |

- **Dữ liệu cá nhân:** theo [Luật 91/2025/QH15](https://thuvienphapluat.vn/van-ban/Bo-may-hanh-chinh/Luat-Bao-ve-du-lieu-ca-nhan-2025-so-91-2025-QH15-625628.aspx), phải xin đồng ý riêng cho từng mục đích (Điều 9) và cho người dùng tùy chọn về dữ liệu vị trí (Điều 31). Dữ liệu trẻ em có quy định riêng (Điều 24), nên đề xuất chỉ nhận người từ đủ 16 tuổi.
