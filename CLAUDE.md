# Web đặt sân bóng: backend

Đọc trước khi code:

1. `docs/01-spec.md`: dự án làm gì, quyết định đã chốt, phạm vi.
2. `docs/02-ban-co-ban.md`: nghiệp vụ, mã yêu cầu, quy tắc, kịch bản nghiệm thu.
3. `docs/03-ky-thuat-backend.md`: công nghệ, cơ sở dữ liệu, payOS, job, API, thứ tự làm.

Nghiệp vụ khác nhau giữa các file thì theo file 02. Cách làm kỹ thuật thì theo file 03. Gặp điểm tài liệu chưa rõ thì hỏi, không tự đoán.

## Phạm vi

- Chỉ làm backend của bản cơ bản. Frontend chưa khai báo.
- Không làm ghép đối, Elo, đánh giá sau trận, diễn đàn, tỉ số, không đá vì mưa.
- Làm theo thứ tự 10 bước ở cuối file 03. Mỗi lần chỉ làm một bước.

## Công nghệ

NestJS, TypeScript strict, PostgreSQL trên Neon, Redis (Socket.IO, BullMQ), Prisma, payOS, Docker.

## Quy tắc không được vi phạm

- Không có hai lượt đặt trùng giờ trên một sân; ràng buộc nằm ở Postgres, tính cả sân ghép.
- Lượt đặt trên web chỉ thành `BOOKED` khi máy chủ xác nhận từ payOS đã nhận đúng số tiền cọc, không thiếu không thừa: nhận webhook đúng chữ ký, hoặc tự hỏi lại payOS khi webhook bị sót. Không bao giờ dựa vào màn hình của người đặt.
- Mỗi khoản cọc chỉ được hoàn hoặc chuyển đúng một lần. Chưa biết kết quả lệnh chi cũ thì không tạo lệnh mới.
- Tiền là số nguyên VND. Thời gian lưu `timestamptz`, tính theo giờ Asia/Ho_Chi_Minh.
- Một tài khoản chỉ có một vai trò. Admin không sửa được sân, giá, lượt đặt hay doanh thu.
- Dùng từ "lượt đặt", không dùng "đơn đặt". Chủ sân không có bước nhận hay duyệt.
- Không gọi payOS thật khi chạy test. Không đưa khóa bí mật vào git hay nhật ký.

## Khi làm xong một bước

Chạy test, kiểm tra kiểu và lint; báo mã yêu cầu nào đã đạt, mã nào chưa.

## Quy tắc làm việc

- **Code backend** nằm trong `backend/`. Cách chạy và kiểm tra ở `backend/README.md`.
- **Nhánh:** mỗi bước một nhánh, không sửa trực tiếp trên `main`.
- **Commit:** chia theo ngữ cảnh, mỗi thay đổi độc lập một commit, viết bằng tiếng Anh. Không thêm co-author hay dòng ghi công cho AI.
- **Push:** chỉ push sau khi `npm run check` đạt hết và đã tự đọc lại diff.
- **Chất lượng:** xong mỗi chức năng hoặc chỉnh sửa đều chạy `npm run check`. Không để lại code thừa, file tạm hay test bị bỏ qua.
- **Khối lượng lớn:** chia thành phần độc lập cho các subagent, mỗi subagent có phạm vi file riêng. Người điều phối đọc lại diff và chạy lại toàn bộ kiểm tra trước khi commit.
- **Xung đột nghiệp vụ hoặc thông tin cần người quyết định:** dừng phần đó và hỏi chủ dự án. Có câu trả lời thì cập nhật `docs/` cùng nhánh với code.
