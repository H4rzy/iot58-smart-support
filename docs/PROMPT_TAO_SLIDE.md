# Prompt tạo slide thuyết trình (đề tài 58)

Cách dùng: copy toàn bộ khối bên dưới vào AI làm slide. Nếu AI đọc được file, gửi kèm `docs/ARCHITECTURE.md` và ảnh chụp thật (Wokwi, Dashboard, Telegram).

````text
Bạn là người thiết kế slide cho đồ án môn Internet of Things (HUIT). Hãy tạo bộ slide
16:9 bằng tiếng Việt có dấu, xuất file .pptx (nếu không xuất được thì trả nội dung từng
slide kèm bố cục và ghi chú người nói).

## 1. Quy tắc trình bày
- Đúng 14 slide chính + 1 slide phụ lục, thuyết trình khoảng 10 phút.
- Mỗi slide: 1 tiêu đề dạng kết luận, tối đa 5 dòng chữ (mỗi dòng ≤ 12 từ) HOẶC 1 bảng
  ≤ 7 dòng, kèm 1 sơ đồ/hình nếu có. Phần giải thích dài đưa vào speaker notes.
- Nền sáng, 1 màu chính (xanh đậm) + 1 màu nhấn (cam). Chữ nội dung ≥ 18 pt, tiêu đề ≥ 28 pt.
  Font hiển thị đúng dấu tiếng Việt (Segoe UI, Arial hoặc Be Vietnam Pro).
- Sơ đồ vẽ bằng shape/mũi tên, không dùng ảnh minh họa trang trí, không để chữ tràn khung.
- Góc dưới mỗi slide ghi nhỏ tiêu chí rubric mà slide đó chứng minh.
- Chỗ cần ảnh thật thì để khung ghi rõ "[ẢNH: ...]". Không tự vẽ/giả ảnh chụp màn hình.
- CHỈ dùng số liệu trong prompt này. Thiếu thì ghi "[CẦN BỔ SUNG]", không tự bịa.

## 2. Rubric 100 điểm (phải phủ đủ)
| Tiêu chí | Điểm | Slide |
|---|---:|---|
| Simulation & Embedded | 20 | 4, 5, 6 |
| Kiến trúc 4 tầng | 25 | 3, 7 |
| Automation / Control | 20 | 8, 9 |
| Application / Integration (bắt buộc demo từ xa) | 15 | 10, 11 |
| Demo & độ ổn định | 10 | 12, 13 |
| Báo cáo & deliverables | 10 | 14 |
| Hardware bonus (tùy chọn) | +5 | 5: ghi "Chưa lắp phần cứng thật" |
Điều kiện đạt: mô phỏng chạy được, đủ 4 tầng, ít nhất 1 uplink và 1 downlink.

## 3. Nội dung từng slide

S1. Bìa. "Máy lấy số / Gọi nhân viên hỗ trợ thông minh", Đề tài 58, môn IoT, HUIT.
Nhóm N20: Nguyễn Xuân Nhân (2001230602), Nguyễn Duy Phát (2001230644),
Cao Quốc Phú (2001230674). GVHD: Võ Hoàng Hải.

S2. Bài toán và mục tiêu. Nhiều khách gọi cùng lúc; yêu cầu dễ bị bỏ quên; chưa đo
thời gian phản hồi. Mục tiêu: Request → Queue → Notify → Acknowledge → Close, quá SLA
thì escalation. Bối cảnh GIẢ ĐỊNH: cửa hàng ~200 m², khu A iPhone, B Android,
C Phụ kiện, 3–4 nhân viên.

S3. Kiến trúc 4 tầng (sơ đồ khối ngang, mũi tên 2 chiều):
Physical: ESP32, nút, RGB, OLED, buzzer
Network: Wi-Fi + MQTT (broker.emqx.io:1883, chỉ dùng demo)
Middleware: Node-RED (hàng đợi, trạng thái, điều phối, SLA, phân tích, lưu JSON)
Application: Dashboard web, REST API, Telegram bot
Nhánh phụ: điện thoại Android (IP Webcam) → Middleware qua HTTP trong LAN.

S4. Mô phỏng Wokwi và cảm biến/cơ cấu chấp hành. Một ESP32 mô phỏng 3 điểm gọi
A01/B01/C01 (triển khai thật: mỗi điểm một node riêng). Thêm 3 biến trở trượt giả lập
số người theo khu (GPIO34/35/32). [ẢNH: mạch Wokwi đang chạy]

S5. BOM (làm 2 bảng, được tách 5a/5b nếu chật).
Bảng A – Mô phỏng và wiring (không phải mua):
| Linh kiện | SL | Kết nối |
| ESP32 DevKit C V4 | 1 | Wi-Fi/MQTT |
| Nút nhấn | 3 | GPIO18/19/23, INPUT_PULLUP, xuống GND |
| WS2812 RGB | 3 | Nối chuỗi từ GPIO25, 5V, chung GND |
| OLED SSD1306 128×64 | 1 | SDA21, SCL22, 3V3 |
| Buzzer | 1 | GPIO13 |
| Biến trở trượt (giả lập đếm người) | 3 | GPIO34/35/32 |
Bảng B – Một điểm gọi khi làm thật (VNĐ, ƯỚC TÍNH CHƯA XÁC MINH GIÁ):
| Linh kiện | SL | Dự toán |
| ESP32-C3 Super Mini | 1 | 35.000–65.000 |
| Nút nhấn | 1 | 2.000–5.000 |
| WS2812 + điện trở data | 1 | 3.000–10.000 |
| Nguồn USB / cáp | 1 | 10.000–25.000 |
| Hộp, dây, tụ | 1 bộ | 10.000–25.000 |
| Tổng bắt buộc | | 60.000–130.000 |
| Buzzer (tùy chọn) | 1 | +2.000–5.000 |
Ghi dưới bảng: 3 điểm ≈ 180.000–390.000, chưa gồm vận chuyển, công lắp, laptop.
Demo camera: điện thoại Android có sẵn + app IP Webcam, Telegram bot, Gemini gói miễn
phí; không mua thêm thiết bị. Chưa lắp phần cứng thật.

S6. Firmware. Nhấn ngắn <800 ms: tư vấn. Giữ ≥1500 ms: thanh toán. 800–1499 ms: không
hợp lệ. Nhấn đúp ≤400 ms: hủy. Sau ACK, nhấn nút: nhân viên đã đến; sau đó đánh giá
CSAT trong 15 s. Debounce 50 ms, không dùng delay(), chặn spam (≥5 lần/10 s → khóa 30 s),
hàng đợi offline LittleFS, gửi lại đến khi server xác nhận.

S7. MQTT hai chiều. BASE = huit/iot58/n20-smart-support/store/s1
Uplink: cp/{id}/event, simulator/status
Downlink: cp/{id}/cmd, display
Giám sát: queue, system/alert, system/metrics, system/vision, vision/{zone}
Sơ đồ tuần tự: nhấn nút → event → Node-RED lưu → trả receipt → ACK → LED xanh dương.
Notes: firmware publish QoS 0, bù bằng receipt + gửi lại + chống trùng msg_id.
Không được viết là QoS 1 hay exactly-once.

S8. Tự động hóa: ưu tiên và điều phối (công thức to, rõ).
Priority = trọng số (tư vấn 20, thanh toán 50) + 5 × phút chờ + 20 × cấp escalation.
Ví dụ: tư vấn chờ 7 phút = 55 > thanh toán mới = 50.
StaffScore = 100 × rảnh + 30 × đúng khu − 10 × số việc đã nhận trong ca.
NV01 An: A, C. NV02 Bình: B. NV03 Chi: A, B, C.

S9. Trạng thái, SLA, thích nghi. Sơ đồ: PENDING → ACKNOWLEDGED → ARRIVED → RESOLVED;
nhánh ESCALATED_L1/L2, CANCELLED. Ngưỡng ACK/L1/L2: thường 30/60/90 s, demo 8/15/25 s.
SLA phản hồi 120 s. Response = lúc đến nơi − lúc tạo.
AHT = EWMA (α = 0,3, khởi đầu 120 s). ETA = ceil(thứ hạng / max(1, NV rảnh)) × AHT.
P90 nearest-rank. Quá tải: số chờ > 2 × NV đang trực.
Dự báo nhân sự = ceil(λ × AHT(phút) / 0,8) từ 4 tuần DỮ LIỆU GIẢ LẬP (phải ghi nhãn).
Đây là luật và thống kê, không phải mô hình ML.

S10. Application: Dashboard (hàng đợi, ACK/DONE, trạng thái nhân viên, ảnh bàn,
analytics) + REST API + Telegram nút NHẬN/XONG. ACK/DONE chỉ từ Dashboard/Telegram,
ARRIVED và CSAT chỉ từ nút thiết bị. [ẢNH: Dashboard] [ẢNH: tin nhắn Telegram]

S11. Điểm nhấn: ảnh tại bàn. Khách gọi → server lấy ảnh từ điện thoại → gửi Telegram
kèm nút NHẬN → Gemini viết 1 câu nhận xét (tùy chọn).
Fail-open: camera/Gemini lỗi thì hàng đợi vẫn chạy. Gemini không quyết định ưu tiên
hay điều phối. Ảnh tối đa 50, xóa khi reset. Cần biển báo/đồng ý khi chụp; gói Gemini
miễn phí có thể dùng dữ liệu gửi lên.

S12. Kịch bản demo (timeline).
Bình thường: gọi A tư vấn → gọi B thanh toán → B xếp trước → nhận trên Telegram →
LED xanh → nhấn nút đã đến → DONE → CSAT.
Bất thường: không ai nhận → L1 → L2 (cảnh báo đỏ); nhấn spam → khóa; tắt camera →
hàng đợi vẫn nhận yêu cầu.

S13. Kết quả kiểm thử (bảng, trung thực).
| Hạng mục | Kết quả |
| Unit/runtime test | 138/138 PASS |
| 7 kịch bản MQTT (broker cục bộ, camera giả) | PASS |
| Kiểm tra Dashboard trên trình duyệt | PASS |
| Điện thoại thật + Telegram + Gemini (yêu cầu gửi bằng script) | PASS: ảnh ~1,2 s, Gemini ~4 s, bấm NHẬN thành công |
| Wokwi E2E, bản firmware CŨ (có mất mạng/reboot) | PASS: phản hồi 9.705 ms, ACK 549 ms |
| Nút Wokwi kèm ảnh; ảnh có người thật; chụp lại bằng điện thoại thật | Chưa kiểm chứng |
Số đo là của lần thử kỹ thuật, không phải hiệu quả kinh doanh.

S14. Deliverables, hạn chế, hướng phát triển.
Checklist: mã nguồn ESP32, sơ đồ 4 tầng, wiring, Node-RED flow, MQTT topics, bằng chứng
app/từ xa, link Wokwi [CẦN BỔ SUNG], video có 1 lượt thường + 1 lượt lỗi [CẦN BỔ SUNG],
báo cáo, slide, phân công từng thành viên [CẦN BỔ SUNG].
Hạn chế: broker công khai không xác thực, lưu JSON, chưa triển khai tại cửa hàng.
Hướng tiếp: node ESP32-C3 thật, MQTT TLS riêng, đăng nhập phân quyền, cơ sở dữ liệu.

S15 (phụ lục). 6 câu hỏi bảo vệ kèm trả lời 2 dòng: "Thông minh ở đâu?", "Sao không
dùng AI?", "Mất mạng thì sao?", "Tin trùng xử lý thế nào?", "Camera hỏng thì sao?",
"4 tầng gồm gì, uplink/downlink nào?". Chỉ trả lời bằng thông tin ở trên.

## 4. Tự kiểm tra trước khi trả kết quả
- Đủ mọi dòng rubric, có bảng BOM, có uplink và downlink, có demo thường và bất thường.
- Không slide nào quá 5 dòng hoặc bảng quá 7 dòng (trừ tách bảng), không chữ tràn.
- Không có token/API key, không cam kết điểm, không số liệu ngoài prompt.
````

## Trước khi thuyết trình

- Thay các khung ảnh bằng ảnh chụp thật; điền các mục `[CẦN BỔ SUNG]`.
- Mỗi thành viên phải giải thích được cả 4 tầng.
