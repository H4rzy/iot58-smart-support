# Thiết kế: Camera điện thoại chụp bàn → Telegram, Gemini nhận xét, Dashboard gọn

Ngày: 2026-11-28 · Đề tài 58 (nhóm N20)

## Mục đích

Giảng viên yêu cầu gắn camera: **khi khách bấm nút gọi hỗ trợ, camera chụp bàn/quầy và gửi ảnh qua Telegram** cho nhân viên. Nhóm sẽ demo trực tiếp bằng điện thoại Android đặt trước bàn.

Cùng đợt đó, Dashboard admin hiện tại quá dài và khó dùng: hàng đợi bị đẩy xuống dưới, chữ nhỏ, nhiều chú thích thuật toán. Cần làm lại thành một trang gọn cho người vận hành.

Nếu còn thời gian: Gemini xem ảnh và viết **một câu nhận xét nhanh** để nhân viên biết trước tình huống.

## Mục tiêu

1. Khách bấm REQUEST (nút Wokwi A/B/C) → middleware chụp một ảnh từ điện thoại → gửi ảnh kèm thông tin ticket vào Telegram (có nút NHẬN).
2. Ảnh được lưu trên máy chạy Node-RED và hiện trên Dashboard, gắn với ticket. Có nút "Chụp lại".
3. Dashboard admin mới: một trang, hàng đợi ở trên cùng, thao tác ACK/DONE/đổi trạng thái nhân viên nhanh.
4. (Tùy chọn, làm cuối) Gemini nhận xét ảnh, hiện trên ticket và Telegram.

## Không làm

- Gemini **không** quyết định phân nhân viên và **không** đổi priority. Dispatch giữ nguyên công thức đã test (StaffScore). Nhóm đã chọn phương án "chỉ nhận xét".
- Không nhận diện khuôn mặt hay danh tính.
- Không thay luồng đếm người (`vision/`, topic `BASE/vision/{zone}`, slider CAM trong Wokwi). Luồng đó giữ nguyên.
- Không hỗ trợ iPhone làm camera trong đợt này.
- Không đưa ảnh qua MQTT, không gửi ảnh xuống firmware.

## Thất bại dù vẫn chạy được (anti-goals)

- Camera, Telegram hoặc Gemini lỗi/chậm làm ticket không được tạo, tạo chậm, hoặc làm kẹt receipt/FIFO của firmware. **Ticket và receipt phải độc lập hoàn toàn với ảnh.**
- Lộ token Telegram, Gemini key hoặc mật khẩu camera trong log, audit, `state.json`, Dashboard, ảnh chụp màn hình hay commit.
- Ảnh khách bị commit vào git hoặc lưu không giới hạn.
- Demo trước thầy phụ thuộc vào một thứ không lặp lại được (ví dụ IP điện thoại đổi mà không biết).

## Ràng buộc

- Điện thoại Android chạy app **IP Webcam**, cùng mạng Wi-Fi với laptop. Ảnh lấy bằng HTTP GET `PHONE_CAMERA_URL` (ví dụ `http://192.168.1.23:8080/shot.jpg`), có thể kèm Basic Auth.
- Node-RED là source of truth; business logic trong `node-red/lib/`; Function node chỉ gọi một dòng vào `global.iot58` (xem CLAUDE.md).
- `ticket-engine.js` không làm I/O. Mọi HTTP tới điện thoại/Telegram/Gemini và ghi file ảnh nằm ngoài engine (lớp runtime hoặc module mới), giống cách Telegram đang làm.
- Dashboard vanilla HTML/CSS/JS, không framework, không CDN, render dữ liệu server bằng `textContent`.
- Node ≥ 20.17 / 22.9: dùng `fetch`, `FormData`, `Blob` có sẵn, không thêm dependency.
- Key và cấu hình nằm trong `node-red/.env`, đọc qua `lib/config.js`. Hướng dẫn lấy key: `docs/HUONG_DAN_LAY_KEY.txt`.

## Cách tiếp cận đã cân nhắc

| Cách | Ưu | Nhược |
|---|---|---|
| **A. App IP Webcam, Node-RED tự kéo ảnh** *(đã chọn)* | Ít code; không cần HTTPS; không cần mở trang nào trên điện thoại; server chủ động chụp đúng lúc ticket tạo | Chỉ Android; điện thoại và laptop phải cùng mạng; IP có thể đổi |
| B. Điện thoại mở trang web camera, đẩy ảnh lên server | Chạy cả iPhone | Bắt buộc HTTPS → phải tunnel; tunnel port 1880 làm lộ editor Node-RED không mật khẩu; phải giữ tab mở |
| C. Điện thoại làm webcam ảo cho laptop, dùng panel webcam cũ | Tận dụng code cũ | Cần app phụ trên cả hai máy; phải giữ tab Dashboard mở mới chụp được; ảnh chỉ nằm trong trình duyệt |

Chọn A vì điện thoại demo là Android và cách này để server tự chụp, không phụ thuộc trình duyệt.

Về Gemini: đã cân nhắc (1) chỉ nhận xét, (2) cộng priority khi Gemini nói "gấp", (3) Gemini chọn nhân viên. Nhóm chọn (1) để dispatch vẫn giải thích được bằng công thức và Gemini lỗi không ảnh hưởng hàng đợi.

## Thiết kế

### Luồng chính

```
Khách bấm nút (REQUEST)
 → engine tạo ticket, receipt gửi về firmware như cũ (không chờ ảnh)
 → runtime phát hiện ticket mới → chụp bất đồng bộ:
     GET PHONE_CAMERA_URL, timeout 3s, giới hạn kích thước (vd 3 MB), kiểm tra là JPEG
 → thành công: ghi node-red/data/photos/<ticket_id>.jpg
               ticket.photo = { status:"OK", captured_at }
   thất bại:   ticket.photo = { status:"FAILED", error:"<mã lỗi ngắn, không chứa URL/mật khẩu>" }
 → Telegram (nếu bật):
     OK     → sendPhoto vào group, caption: ticket · khu · intent · ETA, nút NHẬN
     FAILED → sendMessage như trên kèm "Không chụp được ảnh"
 → Gemini (nếu có GEMINI_API_KEY và ảnh OK): gửi ảnh, timeout ~10s
     → ticket.ai_note = "<1 câu tiếng Việt>"
     → trả lời (reply) vào tin ảnh trên Telegram bằng nhận xét đó
```

Ảnh chụp **sau** khi ticket đã tạo, không chặn ingest. Ticket ARRIVED/DONE/CANCEL không chụp thêm.

### Trường mới trên ticket

- `photo`: `null` (camera chưa cấu hình) | `{status:"PENDING"|"OK"|"FAILED", captured_at, error?}`
- `ai_note`: `null` | chuỗi ngắn (giới hạn độ dài, vd 200 ký tự)

State cũ không có hai trường này vẫn nạp được. Hai trường **không** đưa vào device snapshot/`display` MQTT.

### REST mới (dưới `/api/iot58`)

- `GET tickets/:id/photo` → `image/jpeg`, `Cache-Control: no-store`; 404 nếu không có ảnh.
- `POST tickets/:id/photo` → chụp lại cho ticket đó (cùng bảo vệ như các POST khác: same-origin, rate limit, `API_TOKEN` nếu có). Trả `{ok:true, photo}`.
- `GET health` thêm `phone_camera: {configured, last_ok_at, last_error}` để kiểm tra trước demo. Không trả URL camera.

### Lưu trữ ảnh

- Thư mục `node-red/data/photos/`, thêm vào `.gitignore`.
- Giữ tối đa 50 ảnh, xóa ảnh cũ nhất khi vượt.
- `POST demo/reset` xóa toàn bộ ảnh.
- Tên file chỉ từ `ticket_id` đã kiểm tra (`[\w-]+`), không lấy từ input người dùng thô.

### Cấu hình mới (`.env`, `.env.example`, `lib/config.js`)

`PHONE_CAMERA_URL` (trống = tắt tính năng chụp), `PHONE_CAMERA_USER`, `PHONE_CAMERA_PASSWORD`, `PHONE_CAMERA_TIMEOUT_SECONDS=3`, `PHOTO_MAX_FILES=50`, `GEMINI_API_KEY` (trống = tắt), `GEMINI_MODEL` (mặc định do builder chọn, model Flash hiện hành có hỗ trợ ảnh), `GEMINI_TIMEOUT_SECONDS=10`.

Tất cả tùy chọn: thiếu thì hệ thống chạy như hiện tại.

### Telegram

- Thêm gửi ảnh (`sendPhoto`, multipart) vào `lib/telegram.js`.
- Ảnh và nhận xét gửi vào **group** (`TELEGRAM_GROUP_CHAT_ID`); không có group thì gửi manager.
- Thông báo ASSIGNED/ESCALATED/... hiện có giữ nguyên.
- Nút NHẬN trên tin ảnh dùng callback `ack:<ticket_id>` sẵn có (đã có allowlist).

### Gemini

- Module riêng, gọi REST API Gemini với ảnh inline.
- Prompt cố định, yêu cầu **một câu tiếng Việt** mô tả tình huống tại bàn (số người, khách có vẻ cần gì/gấp không). Cấm đoán danh tính, tuổi, giới tính, dân tộc.
- Lỗi/timeout → `ai_note` giữ `null`, ghi audit, không retry vòng lặp.
- Kết quả chỉ để đọc; không ảnh hưởng priority, dispatch, ETA.

### Dashboard mới

Một trang, thay `application/index.html`, `app.js`, `styles.css`:

```
┌ Topbar: API ● | MQTT ● | Camera ĐT ● | Telegram ● | DEMO | [Reset] ┐
│ A01 ● Chờ #1     B01 ● Sẵn sàng     C01 ● Đã nhận                  │
│ HÀNG ĐỢI (to, trên cùng)                                            │
│ [ảnh] T-0002 B THANH TOÁN chờ 0:42 [Bình ▼] [NHẬN]                  │
│       "1 khách đang cầm điện thoại, có vẻ gấp" (Gemini)            │
│ [ảnh] T-0001 A TƯ VẤN     chờ 1:10  An  ⏳ chờ bấm nút tại quầy     │
│ Nhân viên: An ●Rảnh  Bình ●Bận  Chi ●Rảnh  (bấm để đổi)             │
│ 4 số: Đang chờ | Phản hồi TB | Vi phạm SLA | CSAT                  │
└ ▸ Phân tích & dự báo (gập)   ▸ Công cụ demo: clock, mode, token (gập) ┘
```

- Bấm ảnh nhỏ → xem ảnh lớn; có nút "Chụp lại".
- Ảnh đang chụp / lỗi / chưa cấu hình hiển thị bằng trạng thái chữ, không để ô trống.
- Giữ đủ chức năng hiện có: ACK chọn nhân viên, DONE chỉ khi ARRIVED, đổi trạng thái nhân viên, reset có xác nhận, demo mode, clock ảo, token API, cảnh báo gần đây, thẻ đếm người vision, KPI/forecast (trong phần gập).
- Tiếng Việt, rõ chữ, dùng được trên laptop 1366×768 và màn hình chiếu.
- Bỏ panel webcam laptop cũ: xóa `application/camera.js`, `tools/webcam_smoke_test.js`, phần webcam trong `tools/run_demo.js`; giữ file evidence webcam cũ như lịch sử, không còn được nhắc là tính năng hiện hành.

### Công cụ thử không cần điện thoại

Thêm một server giả trong `tools/` phục vụ một ảnh JPEG mẫu (không có người thật) để test tự động và diễn tập khi chưa có điện thoại.

### Quyền riêng tư (nhóm đã chấp nhận)

Nhóm đồng ý bỏ cam kết cũ "không gửi, không lưu ảnh" cho tính năng này: ảnh chụp bàn được lưu cục bộ, gửi vào group Telegram nội bộ của nhóm, và (nếu bật) gửi tới Gemini API. Khi demo chỉ chụp thành viên nhóm hoặc người đã đồng ý, hoặc vật mẫu. Tài liệu ghi rõ: gói Gemini miễn phí có thể dùng dữ liệu để cải thiện dịch vụ; group Telegram chỉ gồm thành viên nhóm/giảng viên. Luồng đếm người R18 vẫn giữ nguyên "chỉ gửi số người".

### Tài liệu phải sửa

Các chỗ đang cam kết "không gửi, không lưu ảnh" hoặc mô tả webcam cũ: `IMPLEMENTATION_CONTRACT.md`, `README.md`, `application/README.md`, `docs/SECURITY.md`, `docs/REQUIREMENTS.md` (thêm yêu cầu mới, tách khỏi R18; bỏ dòng webcam laptop là phương án thay thế), `docs/RUBRIC_TRACEABILITY.md` (bỏ "Camera chỉ future work"; camera điện thoại là tính năng giảng viên yêu cầu, xếp vào Application/Integration và Automation), `docs/API.md`, `node-red/README.md`, `CLAUDE.md`, kịch bản demo. Panel webcam laptop cũ bị thay thế theo quyết định của nhóm, không còn là tính năng chấm. Nội dung mới: điện thoại chụp **bàn hỗ trợ** khi khách bấm; ảnh lưu cục bộ có giới hạn và gửi vào group Telegram nội bộ; có biển báo camera tại bàn; Gemini chỉ nhận xét.

## Kiểm chứng mong muốn

- Unit test (mock fetch): chụp OK/timeout/không phải JPEG/quá lớn; ticket vẫn tạo và receipt vẫn gửi khi camera lỗi; giới hạn 50 ảnh; reset xóa ảnh; sendPhoto đúng chat và multipart; Gemini lỗi → `ai_note` null; không key nào xuất hiện trong audit/state.
- REST: GET/POST photo, 404, rate limit/API_TOKEN như POST khác.
- MQTT scenario với server ảnh giả: REQUEST → `photo.status` thành OK.
- Browser smoke test cập nhật theo DOM mới (`tools/browser_smoke_test.js`, `tools/run_demo.js` đang dùng các id như `#queue-body`, `#reset-demo`, `#demo-mode`, `#clock-form`, `#access-form`, `#analytics-section`).
- Thủ công: điện thoại thật → ảnh tới Telegram thật. Ghi kết quả trung thực vào TEST_RESULTS; Telegram/điện thoại chưa chạy thật thì ghi là chưa kiểm chứng.

## Lịch và thứ tự cắt

Demo cho thầy ngày **2026-11-29** (ngày mai). Thứ tự làm, phần sau bị cắt trước nếu thiếu giờ:

1. Chụp ảnh khi khách bấm + gửi Telegram + ảnh trên ticket (bắt buộc).
2. Gemini nhận xét (nhỏ, key đã có).
3. Dashboard: **chỉnh gọn, không viết lại từ đầu** vì sát ngày demo. Đưa hàng đợi lên đầu, thêm cột ảnh/nhận xét, gập phần Phân tích và Phòng demo, chữ to hơn; giữ nguyên id DOM mà test đang dùng. Panel webcam laptop cũ được gỡ. Bản viết lại toàn trang để sau buổi demo.

Kiểm tra thật với điện thoại (`192.168.100.177`) và Telegram thật do nhóm chạy tối nay; kết quả ghi vào TEST_RESULTS.

## Cấu hình Telegram của nhóm

Nhóm chỉ có **một** tài khoản Telegram. Điền `TELEGRAM_MANAGER_CHAT_ID` và `TELEGRAM_GROUP_CHAT_ID` bằng cùng chat ID đó, để trống `TELEGRAM_NV01..03_CHAT_ID`. Như vậy nút NHẬN/XONG đi qua nhánh manager và giao cho nhân viên đã được phân, thay vì luôn tính là NV01.

## Để builder tự quyết

- Ranh giới module chính xác (vd `lib/phone-camera.js`, `lib/gemini.js`) và cách runtime phát hiện ticket mới.
- Model Gemini cụ thể và lời prompt chi tiết (trong giới hạn ở trên).
- Chi tiết CSS, màu, bố cục responsive.
- Thứ tự commit trong worktree.
