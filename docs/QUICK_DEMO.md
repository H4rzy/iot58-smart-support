# Thẻ thao tác web Wokwi — 5 phút

Lời nói mẫu và tác dụng từng chức năng: [DEMO_SCRIPT_FINAL.md](DEMO_SCRIPT_FINAL.md). Đây là tổng thời gian thuyết trình + thao tác, không cộng một lượt demo khác.

| Mốc | Làm gì | Ý chính cần nói |
|---|---|---|
| 00:00–00:20 | Mạch Wokwi + Dashboard bên cạnh | Gọi hỗ trợ A/B/C, giảm bỏ sót và đo lúc nhân viên tới. |
| 00:20–01:05 | /red/: Ingest → Engine/Queue → Dispatch/SLA → Downlink | Node-RED nhận/validate/dedup, xếp hàng, điều phối, cảnh báo, phát MQTT. |
| 01:05–01:40 | Click nút A short, B long trên Wokwi; B trước A | Queue chung; PAYMENT50 > CONSULT20; aging +5/phút. |
| 01:40–02:20 | NV02 AVAILABLE → ACK B ngay → LED blue | Tự phân công, downlink; DONE khóa trước ARRIVED. |
| 02:20–03:00 | CAM B=2; nút B → ARRIVED; Dashboard DONE; nút B short CSAT trong15s | Response thật, service cập nhật AHT/ETA, đánh giá. |
| 03:00–03:35 | NV02 BUSY; CAM C=1, nút C short; CAM C→0; chờ10s server | CAM giả lập số người → tự hủy khi khách bỏ đi; không camera thu hình. |
| 03:35–04:00 | Chỉ A waiting, alert L1/L2 | Chống bỏ quên; thử người tiếp theo khi có ứng viên. |
| 04:00–04:45 | Response/P90, AHT/CSAT, forecast | Đo chất lượng, thích nghi, đề xuất người từ lịch sử giả lập. |
| 04:45–05:00 | Kết | Đủ 4 tầng, MQTT hai chiều; smart ở middleware. |

**Chuẩn bị ngoài giờ:** web Wokwi compile/Play xong, mở Dashboard/Node-RED, MQTT ONLINE; RESET KPI, staff BUSY, CAM A/B/C=1. Forecast đặt trước09/10/2026 17:45, Pause. Kiểm tra số người từ Dashboard, không đoán vị trí slider. Giữ CAM A=1 cả lượt; chỉ kéo C về0 ở bước khách bỏ đi. Chia màn hình để simulation tiếp tục chạy.

**Khởi động middleware riêng:** `npm --prefix node-red start` từ root nếu chưa có server. Mở https://wokwi.com/projects/new/esp32 và chép đủ4 file theo [Wokwi README](../wokwi-demo/README.md); hoặc mở project nhóm đã lưu. Không chạy start_demo.ps1 mặc định, run_demo.js hoặc publisher vision khác trong lượt này vì sẽ phát event/counts trùng nguồn. Chuẩn bị IP Webcam theo [hướng dẫn](HUONG_DAN_LAY_KEY.txt), cùng Wi-Fi với laptop; kiểm tra ảnh trước giờ demo.

**Giữ thời gian:** ACK trong8s sau khi staff AVAILABLE; ARRIVED/DONE/CSAT liền nhau rồi mới giải thích. A tự lên L1/L2 trong lúc demo, không chờ lại25s. Cancel/spam/replay và công thức để Q&A tại [hướng dẫn đầy đủ](HUONG_DAN_DEMO.md).


## Bổ sung ảnh bàn trong bước REQUEST → ACK (2026-11-28)

Mở sẵn Telegram nội bộ và IP Webcam Android, đặt camera trước bàn chỉ có vật mẫu hoặc thành viên đồng ý; tham khảo [thiết lập IP Webcam/Telegram/Gemini](HUONG_DAN_LAY_KEY.txt). Nhóm dùng manager/group cùng chat ID, để trống NV01..03. Không chụp dữ liệu nhạy cảm; reset demo xóa ảnh server (mặc định giữ tối đa 50), ảnh đã gửi Telegram không bị reset thu hồi. Gemini miễn phí có thể dùng ảnh để cải thiện dịch vụ.

**Thao tác dự kiến:** Khách bấm → ảnh tới Telegram → bấm **NHẬN** trên Telegram → Dashboard ACKNOWLEDGED; mở ảnh nhỏ trên hàng đợi để xem lớn. Thay ACK Dashboard bằng NHẬN Telegram trong cùng khung thời gian, không thêm lượt demo; nếu camera/Telegram lỗi, tiếp tục ACK Dashboard và nêu mã lỗi. Gemini chỉ nhận xét, không đổi điều phối.

**Giới hạn bằng chứng:** ngày 2026-11-28 đã thử Android/Telegram/Gemini thật bằng REQUEST do script phát lên broker public, ảnh khoảng 1,2 giây, nhận xét khoảng 4 giây, NHẬN → ACKNOWLEDGED (NV02). Nút Wokwi với tính năng ảnh, ảnh có người thật và chụp lại bằng điện thoại thật chưa được xác minh; bước nút Wokwi trên đây là kịch bản cần diễn tập, chưa phải kết quả PASS.
