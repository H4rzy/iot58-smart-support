# Báo cáo và tài liệu demo IoT58

Bản cập nhật ngày 12/12/2026, nhóm N20, đề tài máy lấy số và gọi nhân viên hỗ trợ thông minh.

- [Báo cáo Word đã rà soát](Bao_cao_IOT58_NhomN20_Da_ra_soat.docx)
- [Báo cáo PDF có ảnh Wokwi và Node-RED](Bao_cao_IOT58_NhomN20_Da_ra_soat.pdf)
- [Slide 15 trang](IOT58_Slide_15_trang.pdf)
- [Kịch bản nói theo 15 slide](IOT58_Kich_ban_15_slide.pdf)
- [Hướng dẫn thao tác Wokwi và hỏi đáp nhanh](IOT58_Huong_dan_demo_nhanh_Wokwi_va_hoi_dap.pdf)
- [Kết quả kiểm tra và hướng dẫn demo](IOT58_Kiem_tra_va_huong_dan_demo_2026-12-12.txt)
- [Slide trên Canva](https://www.canva.com/design/DAHdce2sx9g/edit)

## Camera của lượt demo cập nhật

Điện thoại Android chạy IP Webcam đã lấy ảnh JPEG thành công qua USB. Dùng `adb forward tcp:18080 tcp:8080`, đặt `PHONE_CAMERA_URL=http://127.0.0.1:18080/shot.jpg` trong cấu hình riêng rồi khởi động lại Node-RED. scrcpy chiếu màn hình, IP Webcam cung cấp JPEG. Hướng dẫn TXT ghi lại thời điểm thử ảnh mẫu trước đó; PDF hướng dẫn nhanh và báo cáo đã rà soát có cập nhật camera USB.

## Phạm vi bằng chứng

Các kiểm tra phần mềm, thao tác nút, MQTT, giao diện và bản dựng firmware đã có kết quả đạt trong lượt kiểm tra. Telegram NHẬN/XONG và camera USB đã được kiểm tra riêng. Wokwi hiện có mạch, log kết nối và áp dụng lệnh, nhưng chưa xác nhận trọn lượt Wokwi, ảnh thật, Telegram và CSAT cùng phiên. Bằng chứng Wokwi cũ còn lệch mã băm với firmware hiện tại. Forecast dùng dữ liệu giả lập; ngân sách BOM là dự toán chưa xác minh giá.

Repo không chứa cấu hình `.env` thật, token Telegram/Gemini, ảnh camera cá nhân hoặc dữ liệu trạng thái phiên chạy. Dùng `node-red/.env.example` để tạo cấu hình riêng. Thư viện cài lại từ các lockfile.
