# Cài Mộcceutics và QR

- App: https://tiengiaphuoc.github.io/tgp/
- Trang hướng dẫn / tải QR: https://tiengiaphuoc.github.io/tgp/install.html
- QR PNG: `assets/mocceutics-qr.png`; bản vector: `assets/mocceutics-qr.svg`. Cùng mã hóa URL app gốc, không chứa thông tin khách hay mã ưu đãi. Giữ viền trắng khi in, không chèn logo vào mã; thử quét bản in trước khi sản xuất bao bì.
- Android Chrome: nút Cài Mộcceutics nếu trình duyệt phát `beforeinstallprompt`; nếu chưa đủ điều kiện, hướng dẫn menu cài/thêm màn hình chính. iPhone Safari: Chia sẻ → Thêm vào Màn hình chính. Trình duyệt trong Zalo/Facebook có hướng dẫn mở trình duyệt ngoài. Việc cài cần khách xác nhận.
- Manifest dùng đường dẫn tương đối cho GitHub Pages `/tgp/`, icon thường 192/512, maskable 512 và Apple 180. Start URL mở app gốc có `source=homescreen`; đăng nhập mới vẫn được yêu cầu.
- Service worker chỉ lưu trang thông báo mất mạng công khai. Không cache app HTML/JS, trang quản trị, ảnh khách, phản hồi API hoặc token. Điều hướng lấy mạng, thất bại mới hiện thông báo. Đây là app cài màn hình chính, chưa hỗ trợ sử dụng hồ sơ ngoại tuyến hay push nhắc lịch khi app đã đóng. Cập nhật từ link hiện tại khi có mạng.
- `scripts/install-smoke.cjs`: kiểm thử đường dẫn `/tgp/`, manifest/icon, nút prompt mô phỏng, hướng dẫn iPhone, tài nguyên QR và fallback mất mạng. Cần thử cài trên iPhone/Android thật để xác nhận giao diện hệ điều hành; browser automation không bấm hộ bước này.
