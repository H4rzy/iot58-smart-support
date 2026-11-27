# Demo trực tiếp trên web Wokwi — 5 phút tổng cộng

**Lời thoại và thao tác nằm trong cùng 5 phút, không cộng một lượt demo riêng.** Dùng đồng hồ bấm giờ, dừng ở 05:00. Node-RED có 45 giây trình bày riêng. [Thẻ thao tác](QUICK_DEMO.md) · [Tra cứu chi tiết](HUONG_DAN_DEMO.md).

## Chuẩn bị trước khi bấm giờ

- Mở sẵn Dashboard http://localhost:1880/, Node-RED http://localhost:1880/red/ và Wokwi đã compile, MQTT ONLINE. Không cài package hoặc chờ compile trong 5 phút.
- Wokwi dùng đủ sketch, diagram, libraries và partitions.csv; broker/BASE khớp middleware. CAM A/B/C=1 để không tự hủy do khu trống. Thanh trượt CAM giả lập số người, không phải camera thu hình.
- DEMO MODE, RESET KPI, cả 3 staff BUSY, thiết bị READY. Khi đến bước queue mới nhấn A/B. Không chạy auto runner cùng Wokwi.
- Bản 5 phút này dùng **nút và thanh trượt trên web Wokwi** để tạo toàn bộ input. Không chạy tools/run_demo.js, start_demo.ps1 mặc định hoặc publisher vision khác vì chúng có thể tạo/reset ticket hoặc phát số người trùng nguồn. Chuẩn bị Android/IP Webcam và Telegram; ảnh bàn chụp tự động theo REQUEST, độc lập thanh trượt CAM.
- Đặt clock forecast **09/10/2026 17:45**, Pause, để khớp history giả lập. Trong demo chỉ đọc kết quả, không nhập lại ngày.
- Khởi động riêng middleware nếu chưa chạy: mở terminal tại repository root, chạy `npm --prefix node-red start`. Không mở thêm server nếu port1880 đã có Node-RED. Dashboard và Node-RED ở hai tab phụ; input/output thiết bị nằm tại tab web Wokwi.
- Trên [web Wokwi](https://wokwi.com/projects/new/esp32), chép bốn file trong wokwi-demo rồi Play. Giữ tab simulation hiển thị khi cần thao tác hoặc chờ đọc CAM; tốt nhất chia màn hình Wokwi và Dashboard. Click giữ phần tròn của nút A/B/C, không click chữ nhãn. Thời gian gesture tính bằng millis simulation: short<800ms, long≥1500ms; khi tốc độ khoảng50%, short khoảng0.6s và long khoảng4.5s ngoài đời để luyện trước.
- Kéo CAM tới khi Dashboard báo đúng1 người mỗi khu; không suy số người từ vị trí giữa thanh trượt. Để thử khách bỏ đi, đầu thấp nhất phải báo0. Sau khi đổi CAM, chờ heartbeat và kiểm tra Dashboard trước khi giải thích kết quả.

## 00:00–00:20 — Bài toán cửa hàng (20 giây)

**Màn hình:** Mạch trên web Wokwi, Dashboard bên cạnh.

**Nói:** “Nhóm em trình bày Máy lấy số / gọi nhân viên hỗ trợ thông minh. Khách ở các khu iPhone, Android và phụ kiện có thể gọi hỗ trợ cùng lúc. Hệ thống xếp hàng, phân công nhân viên và đo thời gian nhân viên thực sự đến nơi.”

**Tác dụng:** Giảm bỏ sót yêu cầu, có số liệu phản hồi thực.

## 00:20–01:05 — Node-RED là trung tâm xử lý (45 giây)

**Thao tác:** Chuyển tab /red/. Chỉ nhanh 4 khu flow, không mở code hoặc Deploy:

1. **01 MQTT INGEST:** nhận topic và kiểm tra dữ liệu.
2. **02 TICKET ENGINE / 03 PRIORITY QUEUE:** quản lý trạng thái và queue.
3. **04 STAFF DISPATCH / 05 SLA:** chọn nhân viên, timeout và cảnh báo.
4. **06 DEVICE DOWNLINK:** phát lệnh về thiết bị.

**Nói:** “Đây là Node-RED, tầng middleware và trung tâm xử lý. MQTT Ingest nhận yêu cầu từ ESP32, kiểm tra dữ liệu và chống trùng. Ticket Engine quản lý trạng thái, Queue xếp ưu tiên, Dispatch chọn nhân viên. Nhánh SLA theo dõi quá hạn. Khi bấm ACK trên Dashboard, Node-RED cập nhật ticket rồi phát MQTT xuống ESP32 đổi màu LED. Dashboard và REST cũng do Node-RED phục vụ. Như vậy có đủ bốn tầng: thiết bị, kết nối, middleware và ứng dụng.”

**Tác dụng:** Quyết định dùng chung ở server; thiết bị tại quầy chỉ cần nút và LED. MQTT đi cả hai chiều, không chỉ giám sát.

## 01:05–01:40 — Hai yêu cầu, một queue (35 giây)

**Thao tác:** Trên web Wokwi, click giữ rồi nhả nút **A01/iPhone** ngắn; giữ **B01/Android** lâu rồi thả. Chờ hai ticket xuất hiện trên Dashboard, chỉ B đứng trước A, OLED top B và LED vàng. Không tạo ticket bằng terminal/REST.

**Nói:** “A gọi tư vấn, B gọi thanh toán. Hai quầy vào cùng queue; B có trọng số 50, cao hơn A là 20 nên đứng trước. Mỗi phút chờ cộng thêm 5 điểm, giúp ticket tư vấn cũ không bị bỏ quên.”

**Tác dụng:** Ưu tiên theo nhu cầu và có aging chống chờ mãi. Không chờ 7 phút để minh họa aging.

## 01:40–02:20 — Tự phân công, ACK và downlink (40 giây)

**Thao tác:** NV02 Bình → AVAILABLE. Quan sát assignment B; chọn NV02 trên ticket nếu cần và **ACK ngay trong 8 giây** sau khi staff khả dụng, rồi mới giải thích. Cho thấy LED B blue. DONE còn khóa.

**Nói:** “Khi Bình rảnh, engine xét khu vực và khối lượng đã nhận để phân công. ACK nghĩa là nhận việc. Node-RED gửi MQTT downlink, LED B xanh dương báo đã có người tiếp nhận. DONE vẫn khóa vì nhận việc chưa có nghĩa là đã đến nơi.”

**Tác dụng:** Tự điều phối và phản hồi cho khách. Ticket đã L1/L2 trong lúc nói vẫn ACK được nếu chọn nhân viên khả dụng.

## 02:20–03:00 — ARRIVED, DONE, CSAT (40 giây)

**Thao tác liên tiếp:** Kéo **CAM B** trên Wokwi đến Dashboard báo2 người; nhấn nút B trên mạch → ARRIVED/cyan. Bấm DONE trên Dashboard → green. Trong15 giây, quay Wokwi nhấn ngắn B → SATISFIED. Xong thao tác mới giải thích; không mở webcam giữa cửa sổ CSAT.

**Nói:** “Nhân viên tới quầy và nhấn nút mới ghi ARRIVED. Response time tính từ lúc tạo yêu cầu đến lúc này, khác với ACK latency. Sau phục vụ, DONE kết thúc ticket và cập nhật thời gian phục vụ trung bình bằng EWMA. Khách đánh giá hài lòng bằng một lần nhấn.”

**Tác dụng:** Đo đúng mốc, ngăn DONE sớm, học AHT/ETA và ghi CSAT. Camera thấy 2 người chỉ hỗ trợ ngữ cảnh, không nhận diện ai là nhân viên.

## 03:00–03:35 — CAM Wokwi: khách bỏ đi (35 giây)

**Thao tác:** Đổi NV02 BUSY sau khi xong B để không nhận C ngoài ý muốn. CAM C vẫn1; nhấn ngắn nút **C01** trên web Wokwi, chờ ticket C waiting. Kéo **CAM C về đầu0**, giữ simulation chạy; xem Dashboard báo0 người. Chờ khoảng10 giây thực tính từ khi server nhận count0, ticket C tự CANCELLED/ABANDONED_VISION. Giữ CAM A=1 để A còn chờ cho bước cảnh báo. Nói lời thoại trong lúc chờ, không reset.

**Nói:** “Wokwi dùng thanh trượt CAM để giả lập số người, không thu hình thật. Khi em kéo khu C về0, ESP32 gửi số người qua MQTT. Node-RED thấy khu trống liên tục đủ10 giây demo nên tự hủy yêu cầu chờ, tránh queue ảo khi khách bỏ đi. Tín hiệu camera là bổ trợ; khi mất heartbeat, hệ thống không coi đó là khu trống mà vẫn cho nút hoạt động.”

**Tác dụng:** Kết hợp nút gọi với ngữ cảnh có mặt, tránh giữ ticket không còn khách. Không tự hủy từ một frame đơn lẻ. Camera count0 cần heartbeat còn hoạt động; nếu mất tín hiệu, luật fail-open. Nếu quá mốc03:35 chưa có kết quả, chuyển bước và kiểm tra alert sau, không kéo dài5 phút.

## 03:35–04:00 — Cảnh báo không bỏ quên (25 giây)

**Thao tác:** Chỉ ticket A vẫn chờ, alert L1/L2 và LED đỏ nếu Wokwi đang chạy. Không reset hoặc chờ lại timeout.

**Nói:** “A chưa được nhận nên hệ thống tự nâng cấp cảnh báo L1/L2. Khi có nhiều nhân viên phù hợp, không ACK sẽ thử người tiếp theo. Demo rút ngắn ngưỡng để dễ quan sát; đây là cách tránh bỏ quên khách, không phụ thuộc quản lý luôn nhìn màn hình.”

**Tác dụng:** Xử lý bất thường tự động. Reassignment, spam, cancel và offline có kịch bản riêng cho Q&A, không chạy toàn bộ ở đây.

## 04:00–04:45 — KPI và forecast (45 giây)

**Thao tác:** Mở Phân tích, chỉ response/P90, AHT/ETA, CSAT vừa có dữ liệu. Đổi NV03 OFFLINE nếu cần minh họa thiếu người; đọc forecast tại mốc đã chuẩn bị, không cam kết số staff cố định.

**Nói:** “KPI cho biết tốc độ phản hồi và mức hài lòng. P90 giúp nhìn các lần chờ lâu thay vì chỉ xem trung bình. AHT theo từng khu cập nhật sau DONE để ETA thích nghi. Forecast lấy nhu cầu cùng thứ, cùng giờ trong bốn tuần trước và đề xuất nhân sự với mức sử dụng mục tiêu 80%. Lịch sử hiện là dữ liệu giả lập để chứng minh thuật toán. Đồng hồ ảo chỉ dùng dự báo, không tua nhanh SLA.”

**Tác dụng:** Đo chất lượng và bố trí người trước giờ cao điểm. Không đồng nhất footfall camera với số ticket lịch sử trong forecast hiện tại.

## 04:45–05:00 — Kết thúc (15 giây)

**Nói:** “Demo đã thể hiện thiết bị, MQTT hai chiều, Node-RED xử lý và Dashboard điều khiển. Phần thông minh là queue, điều phối, cảnh báo và thống kê thích nghi. Camera điện thoại chụp bàn khi gọi hỗ trợ; Gemini nhận xét tùy chọn. Nhóm em kết thúc demo và sẵn sàng trả lời câu hỏi.”

**Dừng ở 05:00.** Mở sẵn Telegram trước khi bắt đầu; không chạy test hoặc đọc thêm slide sau đoạn kết.

## Thẻ nhắc khi đứng demo

**20s bài toán → 45s Node-RED → 35s nút/queue → 40s ACK → 40s ARRIVED/DONE/CSAT → 35s CAM C/khách bỏ đi → 25s alert → 45s analytics → 15s kết = 300s.**

Nếu chậm: giữ Node-RED, ACK/downlink và ARRIVED; rút lời giải thích camera/forecast. Không hứa mọi chức năng đều được thao tác trong 5 phút; [hướng dẫn đầy đủ](HUONG_DAN_DEMO.md) dành cho chuẩn bị và Q&A.

**Nguồn thao tác:** REQUEST, ARRIVED, CSAT và số người đều từ mạch web Wokwi; ACK/DONE/staff/clock từ Dashboard; Node-RED là middleware thật. Không dùng lệnh MQTT để thay thao tác nút trong bản thuyết trình này. Ảnh bàn lấy từ điện thoại Android thật; thanh trượt CAM chỉ giả lập số người.


## Bổ sung ảnh bàn trong bước REQUEST → ACK (2026-11-28)

Mở sẵn Telegram nội bộ và IP Webcam Android, đặt camera trước bàn chỉ có vật mẫu hoặc thành viên đồng ý; tham khảo [thiết lập IP Webcam/Telegram/Gemini](HUONG_DAN_LAY_KEY.txt). Nhóm dùng manager/group cùng chat ID, để trống NV01..03. Không chụp dữ liệu nhạy cảm; reset demo xóa ảnh server (mặc định giữ tối đa 50), ảnh đã gửi Telegram không bị reset thu hồi. Gemini miễn phí có thể dùng ảnh để cải thiện dịch vụ.

**Thao tác dự kiến:** Khách bấm → ảnh tới Telegram → bấm **NHẬN** trên Telegram → Dashboard ACKNOWLEDGED; mở ảnh nhỏ trên hàng đợi để xem lớn. Thay ACK Dashboard bằng NHẬN Telegram trong cùng khung thời gian, không thêm lượt demo; nếu camera/Telegram lỗi, tiếp tục ACK Dashboard và nêu mã lỗi. Gemini chỉ nhận xét, không đổi điều phối.

**Giới hạn bằng chứng:** ngày 2026-11-28 đã thử Android/Telegram/Gemini thật bằng REQUEST do script phát lên broker public, ảnh khoảng 1,2 giây, nhận xét khoảng 4 giây, NHẬN → ACKNOWLEDGED (NV02). Nút Wokwi với tính năng ảnh, ảnh có người thật và chụp lại bằng điện thoại thật chưa được xác minh; bước nút Wokwi trên đây là kịch bản cần diễn tập, chưa phải kết quả PASS.
