# Quyền lợi soi sợi tóc — Mộcceutics

## Điểm tích lũy Mộcceutics

- Mỗi mã chai 20 ml cộng 1 điểm, chai 100 ml cộng 3 điểm. Mỗi 12 điểm đổi được một lượt soi tóc và điểm chưa dùng được giữ lại qua các tháng, các năm.
- Gửi yêu cầu giữ 12 điểm. Hủy trước khi duyệt hoặc bị từ chối trả lại điểm. Mỗi khách chỉ có một yêu cầu đang xử lý.
- Quyền dùng app dành cho mã mới hết hạn ở mốc đầu tháng kế tiếp theo giờ Việt Nam. Nhiều mã trong tháng vẫn cộng điểm nhưng không cộng thêm tháng miễn phí. Hạn tặng đã cấp trước khi đổi chính sách được giữ.
- Giá thuê bao cho tháng không có mã là 99.000đ. Hệ thống thanh toán thuê bao chưa được tích hợp.

## Bật hệ thống

1. Chạy `supabase/loyalty.sql` sau `microscopy.sql` và các tệp phụ thuộc. Nút sao chép SQL thiết lập đã gồm migration này.
2. Khi nhập bộ mã mới, chọn dung tích thật của chai. Với mã cũ, dùng mục **Xác nhận dung tích cho mã cũ** sau khi đối soát. Hệ thống không suy dung tích từ giá mua và giữ trạng thái các yêu cầu soi đã có.
3. Xác nhận người nhận mẫu, cách lấy và đóng gói, phí vận chuyển, thời gian xử lý và cách nhận kết quả trước khi bật tiếp nhận trong mục **Yêu cầu soi tóc**.

## Khách hàng

Ở cuối Tiến trình có thẻ quyền lợi và form: họ tên, số điện thoại liên hệ, email nhận liên hệ, xử lý hóa chất (tùy chọn), điều muốn kiểm tra (tùy chọn), đồng ý chia sẻ thông tin cho dịch vụ. Không yêu cầu địa chỉ nhà hoặc ảnh tóc khi chưa cần. Không tự gửi các trường da đầu/tuổi/giới tính riêng tư từ hồ sơ sang yêu cầu.

Khách chỉ gửi được khi máy chủ xác nhận đủ lượt và email khớp Auth đã xác nhận. Có thể chuẩn bị/lưu nháp khi chưa đủ điều kiện. Nháp **chưa được đội chăm sóc tiếp nhận**. Yêu cầu gửi thật dùng UUID cố định để thử lại khi mất mạng không tạo trùng. Khách hủy được khi chưa được duyệt; sau khi duyệt, liên hệ đội chăm sóc.

## Đội chăm sóc

Trạng thái: Chờ xác nhận → Đã duyệt → Đã nhận mẫu → Đang soi → Đã có nhận xét. Có thể từ chối trước nhận mẫu. Khi duyệt phải điền hướng dẫn gửi mẫu (địa chỉ, liên hệ, đóng gói, vận chuyển/phí và thời gian dự kiến); khi hoàn tất phải có nhận xét. Nội dung trả khách hiển thị trong app sau làm mới, **không tự gửi email/tin nhắn**. Kết quả gồm nhận xét và thư viện ảnh ngay trong từng yêu cầu. Chạy thêm `supabase/microscopy-images.sql` sau bốn tệp SQL trước để tạo bucket riêng tư `microscopy-results` và phân quyền. Quản trị tải tối đa 6 ảnh gốc JPG/PNG/WebP, mỗi ảnh tối đa 5 MB, kèm vị trí quan sát, độ phóng đại do người soi ghi và chú thích. Chỉ tải khi đang soi/đã hoàn tất; ảnh nháp không hiện cho khách cho đến khi yêu cầu hoàn tất. Khách bấm “Xem ảnh kết quả soi tóc” để mở ảnh và phóng to 100–300%. Không suy ra phép đo hoặc chẩn đoán từ ảnh.

Quyền miễn phí áp dụng dịch vụ soi, không tự khẳng định phí gửi/hoàn mẫu được bao gồm. Chưa có thao tác gửi vận đơn, đặt đơn vị vận chuyển, thanh toán hoặc đặt lịch soi tự động.

## Giới hạn và riêng tư

Soi sợi tóc có thể mô tả đặc điểm nhìn thấy của thân tóc, dấu hiệu gãy/hư tổn. Không xác định nguyên nhân rụng tóc, bệnh da đầu, thiếu dưỡng chất hoặc kê điều trị chỉ từ mẫu sợi tóc. Không nhổ tóc để lấy mẫu. Cách lấy mẫu phải do đơn vị soi hướng dẫn; chưa có quy cách hoặc địa chỉ thì chưa gửi mẫu. Các dấu hiệu đau/đỏ/rụng đột ngột cần khám da liễu.

Thông tin yêu cầu chỉ chủ hồ sơ và quản trị được cấp quyền đọc; khách không sửa số tiền/trạng thái/kết quả. Yêu cầu dịch vụ có đồng ý riêng và lưu tách với hồ sơ liên hệ chung. Xóa hồ sơ liên hệ không xóa các yêu cầu dịch vụ/lịch sử dùng lượt, để tránh tự đặt lại quyền lợi. Chủ thương hiệu cần có quy trình tiếp nhận yêu cầu xóa thông tin, thời hạn lưu và xử lý mẫu; nếu cần xóa tài khoản Auth toàn bộ, thao tác quản trị phải bảo đảm không cấp lại lượt/mã đã sử dụng. Không công bố danh sách mã hoặc dữ liệu khách trong repo.

Ảnh không được đưa vào GitHub hay localStorage. Bucket không công khai; khách chỉ đọc ảnh thuộc yêu cầu hoàn tất của mình, quản trị được cấp quyền đọc/quản lý. Liên kết có chữ ký hết hạn sau 5 phút; người có liên kết có thể xem đến lúc hết hạn, kể cả sau thao tác xóa quyền. Mở lại ảnh để lấy liên kết mới. Khi xóa ảnh, app xóa tệp qua Storage API trước rồi xóa metadata. Nếu upload lỗi, app thử dọn tệp; quản trị cần kiểm tra tệp mồ côi sau mất mạng hoặc sau xóa yêu cầu/tài khoản (cascade metadata không xóa byte trong Storage). Chủ thương hiệu cần đặt thời hạn giữ ảnh và quy trình xóa. Cấu hình Supabase hiện vẫn tắt: giao diện sẵn sàng, việc lưu ảnh thật cần kết nối backend và chạy SQL; kiểm thử dùng dữ liệu mô phỏng, chưa xác nhận Storage dự án thật.
