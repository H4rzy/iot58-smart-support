# Phone Camera → Telegram + Gemini Note Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Execution in this project:** tasks are dispatched to Codex workers through the Orca orchestrator. Codex writes code and commits; the orchestrator (Claude) runs every "Run" step, reviews, and merges. A task is not done until its Run steps pass on the orchestrator side.

**Goal:** When a customer presses REQUEST, the middleware grabs a JPEG from the Android phone (IP Webcam), stores it with the ticket, posts it to Telegram with an ACK button, optionally replies with a one-sentence Gemini note, and the Dashboard shows it in a tidier queue-first layout.

**Architecture:** Three new I/O modules in `node-red/lib/` (`phone-camera.js`, `photo-store.js`, `gemini.js`) plus `sendTicketPhoto`/`replyNote` on `telegram.js`. `Runtime` detects tickets created by `ingest()` and runs the capture pipeline asynchronously, so ticket creation and firmware receipts never wait on the camera. `ticket-engine.js` stays I/O-free; it only initializes two new ticket fields.

**Tech Stack:** Node.js ≥20.17 built-ins (`fetch`, `FormData`, `Blob`, `node:test`), Node-RED 4, vanilla HTML/CSS/JS, Playwright (tools only).

**Spec:** `docs/superpowers/specs/2026-11-28-phone-camera-telegram-design.md`

## Global Constraints

- No new npm dependencies in `node-red/`.
- `ticket-engine.js` does no network or file I/O.
- Ticket creation, persistence and the firmware receipt must not wait for the camera, Telegram or Gemini.
- Telegram token, Gemini key, camera URL/user/password never appear in audit (`events.jsonl`), `state.json`, REST responses or logs. Error codes only.
- `photo` and `ai_note` never go into device snapshots or the MQTT `display` payload.
- Photos live in `<dataDir>/photos/`, git-ignored, max `PHOTO_MAX_FILES` (default 50), deleted by `POST demo/reset`.
- Gemini output is read-only: it never changes priority, dispatch, ETA or state.
- Dashboard: vanilla, no CDN, server data via `textContent`; keep DOM ids used by tools: `#queue-body`, `#reset-demo`, `#reset-dialog`, `#demo-mode`, `#clock-form`, `#clock-datetime`, `#clock-speed`, `#access-form`, `#access-token`, `#connection-label`, `#analytics-section`, `#queue-section`.
- Every feature is off when its env var is empty; the system then behaves exactly as today.
- UI copy in Vietnamese.
- Telegram for this team: one shared account; `TELEGRAM_MANAGER_CHAT_ID` = `TELEGRAM_GROUP_CHAT_ID` = that ID, `TELEGRAM_NV01..03_CHAT_ID` empty.
- Demo is 2026-11-29. Cut order if time runs out: Task 7 (Dashboard) is reduced first, then Task 4 (Gemini). Tasks 1, 2, 3, 5, 6 are mandatory.

## Review Focus

1. Phone accepts the TCP connection but never answers → capture fails with `CAMERA_TIMEOUT` after `PHONE_CAMERA_TIMEOUT_SECONDS`; the ticket and its receipt were already emitted. (Task 5 test `ticket and receipt do not wait for camera`.)
2. IP Webcam returns an HTML login page or 401 (password set but not in `.env`) → `FAILED` with `CAMERA_HTTP_401` / `CAMERA_NOT_JPEG`, no file written, Telegram gets the text fallback. (Task 2 tests.)
3. Demo reset while a capture is in flight → the late result is discarded, nothing is written for a ticket that no longer exists, no exception. (Task 5 test `capture finishing after reset writes nothing`.)
4. "Chụp lại" pressed twice quickly, or pressed while the creation capture is still running → only one capture per ticket runs at a time. (Task 5 test `concurrent captures for one ticket run once`.)
5. Node-RED restarts while a photo is `PENDING` → on load it becomes `FAILED` / `INTERRUPTED`, never stuck pending forever. (Task 5 test `pending photo becomes INTERRUPTED after restart`.)

---

### Task 1: Config keys and ticket fields

**Files:**
- Modify: `node-red/lib/config.js`, `node-red/lib/ticket-engine.js` (ticket literal ~line 291-319), `node-red/.env.example`, `.gitignore`
- Test: `node-red/test/photo-config.test.js` (new)

**Interfaces:**
- Produces on `config`:
  - `config.phoneCamera = { url: string, user: string, password: string, timeoutSeconds: number /*default 3, min 1, max 30*/, maxBytes: 3_000_000 }`
  - `config.photoMaxFiles: number` (env `PHOTO_MAX_FILES`, default 50, min 1)
  - `config.gemini = { apiKey: string, model: string /*env GEMINI_MODEL, default "gemini-2.5-flash"*/, timeoutSeconds: number /*default 10, min 1, max 60*/ }`
- Produces on every new ticket: `photo: null | {status:"PENDING"|"OK"|"FAILED", captured_at: string|null, error?: string}` (initial value `{status:"PENDING", captured_at:null}` when `config.phoneCamera.url` is non-empty, else `null`) and `ai_note: null`.

- [ ] **Step 1: Write failing tests** in `photo-config.test.js`:
  - `loadConfig({})` → `phoneCamera.url === ""`, `timeoutSeconds === 3`, `photoMaxFiles === 50`, `gemini.apiKey === ""`, `gemini.model === "gemini-2.5-flash"`, `gemini.timeoutSeconds === 10`.
  - `loadConfig({PHONE_CAMERA_TIMEOUT_SECONDS:"0"})` throws `/Invalid configuration: PHONE_CAMERA_TIMEOUT_SECONDS/`.
  - Engine with `PHONE_CAMERA_URL` set: after REQUEST ingest, ticket has `photo.status === "PENDING"`, `ai_note === null`; without it, `photo === null`.
  - `engine.deviceSnapshot("A01")` and the published `display` payload contain no `photo`/`ai_note` keys.
- [ ] **Step 2: Run** `npm --prefix node-red test` → new tests FAIL.
- [ ] **Step 3: Implement** the config keys and the two ticket fields. Add to `.env.example` (empty values, after `TELEGRAM_*`): `PHONE_CAMERA_URL=`, `PHONE_CAMERA_USER=`, `PHONE_CAMERA_PASSWORD=`, `PHONE_CAMERA_TIMEOUT_SECONDS=3`, `PHOTO_MAX_FILES=50`, `GEMINI_API_KEY=`, `GEMINI_MODEL=gemini-2.5-flash`, `GEMINI_TIMEOUT_SECONDS=10`. Add `node-red/data/photos/` to `.gitignore`.
- [ ] **Step 4: Run** `npm --prefix node-red test` → all PASS (95 old + new).
- [ ] **Step 5: Commit** `feat: config and ticket fields for phone camera photos`

### Task 2: PhoneCamera and PhotoStore

**Files:**
- Create: `node-red/lib/phone-camera.js`, `node-red/lib/photo-store.js`
- Test: `node-red/test/phone-camera.test.js`

**Interfaces:**
- `class PhoneCamera { constructor(config, { fetchImpl = global.fetch } = {}); get configured(): boolean; async capture(): Promise<Buffer> }`
  - Sends GET to `config.phoneCamera.url` with `Authorization: Basic base64(user:password)` only when `user` is non-empty; `signal: AbortSignal.timeout(timeoutSeconds*1000)`.
  - Throws `Error` whose `.code` is one of: `CAMERA_DISABLED`, `CAMERA_TIMEOUT`, `CAMERA_UNREACHABLE`, `CAMERA_HTTP_<status>`, `CAMERA_TOO_LARGE` (> `maxBytes`, checked on `content-length` and on actual bytes), `CAMERA_NOT_JPEG` (first bytes not `FF D8 FF`). `.message` equals `.code` (never includes URL or credentials).
- `class PhotoStore { constructor(dir: string, maxFiles: number); save(ticketId: string, jpeg: Buffer): void; read(ticketId: string): Buffer|null; clear(): void }`
  - `ticketId` must match `/^[\w-]{1,64}$/`, otherwise throw. File `<dir>/<ticketId>.jpg`, written via temp file + rename. After save, delete oldest files (by mtime) beyond `maxFiles`. Creates `dir` lazily.

- [ ] **Step 1: Write failing tests** (mock `fetchImpl` returning `{ok, status, headers:new Headers(...), arrayBuffer}`):
  - `capture returns jpeg buffer` (bytes start `FF D8 FF`).
  - `capture sends basic auth only when user set` (inspect headers).
  - `capture maps 401 to CAMERA_HTTP_401`; `HTML body maps to CAMERA_NOT_JPEG`; `aborted fetch maps to CAMERA_TIMEOUT` (mock throws `DOMException` name `TimeoutError`); `network error maps to CAMERA_UNREACHABLE`; `oversize maps to CAMERA_TOO_LARGE`.
  - `error message never contains url or password` (url `http://u:secret@10.0.0.1/shot.jpg`, password `secret`).
  - `store keeps newest maxFiles` (maxFiles 2, save 3 → first gone), `store rejects ../x id`, `clear removes all`, `read missing returns null`.
- [ ] **Step 2: Run** `node --test node-red/test/phone-camera.test.js` → FAIL.
- [ ] **Step 3: Implement** both classes.
- [ ] **Step 4: Run** `node --test node-red/test/phone-camera.test.js` → PASS.
- [ ] **Step 5: Commit** `feat: phone camera client and bounded photo store`

### Task 3: Telegram photo message and note reply

**Files:**
- Modify: `node-red/lib/telegram.js`
- Test: `node-red/test/telegram.test.js` (append)

**Interfaces:**
- `ticketText(ticket): string` — extract the existing text block in `notify()` (`TICKET …\nZone …\nType …\nState …\nWaiting …\nPriority …\nETA …`) into a method reused by both paths.
- `async sendTicketPhoto(ticket, jpeg: Buffer|null): Promise<number|null>` — chat = `config.group || config.manager`; returns Telegram `message_id` or `null` (disabled / no chat / error, with `lastError` set). With `jpeg`: `sendPhoto` multipart (`chat_id`, `photo` as `Blob` filename `<ticket_id>.jpg`, `caption` = `"📷 Khách gọi hỗ trợ\n" + ticketText`, `reply_markup` JSON string with the existing `NHẬN` button `ack:<ticket_id>` when ticket is waiting). Without `jpeg`: `sendMessage` with same text plus `"\n⚠️ Không chụp được ảnh"` and same button.
- `async replyNote(messageId: number, note: string): Promise<void>` — `sendMessage` to the same chat, `text: "🤖 Gemini: " + note`, `reply_parameters: { message_id }`.
- Private `async apiForm(method, formData)` alongside existing `api()` (same 8s timeout and error handling; no `Content-Type` header so fetch sets the boundary).

- [ ] **Step 1: Write failing tests**: with group `-200` and manager `100`, `sendTicketPhoto(ticket, jpeg)` calls `sendPhoto`, body is `FormData` with `chat_id "-200"`, a `photo` file, caption containing ticket id, reply_markup containing `ack:<id>`, returns mocked `message_id 77`; with no group → chat `100`; `jpeg=null` → `sendMessage` with `Không chụp được ảnh`; disabled (no token) → returns `null`, no fetch; `replyNote(77,"x")` sends `reply_parameters.message_id === 77`; fetch rejection → returns `null` and `lastError` set, no throw. Existing notify tests still pass.
- [ ] **Step 2: Run** `node --test node-red/test/telegram.test.js` → new tests FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `node --test node-red/test/telegram.test.js` → PASS.
- [ ] **Step 5: Commit** `feat: send ticket photo and Gemini note to Telegram`

### Task 4: Gemini one-sentence note

**Files:**
- Create: `node-red/lib/gemini.js`
- Test: `node-red/test/gemini.test.js`

**Interfaces:**
- `class Gemini { constructor(config, { fetchImpl = global.fetch } = {}); get enabled(): boolean; lastError: string|null; async describe(jpeg: Buffer): Promise<string|null> }`
  - POST `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, header `x-goog-api-key: <apiKey>` (never in URL), body `{contents:[{parts:[{text: PROMPT},{inline_data:{mime_type:"image/jpeg",data:<base64>}}]}]}`, timeout `gemini.timeoutSeconds`.
  - Returns `candidates[0].content.parts[*].text` joined, collapsed to one line, trimmed, max 200 chars; `null` on any failure (sets `lastError` to `GEMINI_HTTP_<status>` / `GEMINI_TIMEOUT` / `GEMINI_EMPTY`), never throws.
  - `PROMPT` (exact copy): `"Ảnh chụp bàn hỗ trợ trong cửa hàng điện thoại ngay khi khách bấm nút gọi nhân viên. Viết đúng MỘT câu tiếng Việt, tối đa 25 từ, mô tả tình huống tại bàn cho nhân viên: có mấy người, khách có vẻ cần gì hoặc có gấp không. Không đoán danh tính, tuổi, giới tính hay dân tộc. Nếu không thấy người, nói rõ là bàn trống."`

- [ ] **Step 1: Write failing tests**: disabled without key (no fetch); request uses header not query string and contains base64 image; parses text and truncates to 200 chars, newlines removed; HTTP 403 → `null`, `lastError "GEMINI_HTTP_403"`; empty candidates → `null`; `lastError` never contains the key.
- [ ] **Step 2: Run** `node --test node-red/test/gemini.test.js` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `node --test node-red/test/gemini.test.js` → PASS.
- [ ] **Step 5: Live key check (orchestrator, not Codex):** from repo root run a one-off script that loads `node-red/.env`, calls `new Gemini(loadConfig()).describe(<bytes of tools/fixtures/desk-sample.jpg or a real shot>)` and prints only the returned note or `lastError`. Expected: a Vietnamese sentence. If `GEMINI_HTTP_400/401/403`, tell the user the key (it starts with `AQ.`) is likely not an AI Studio key and ask for an `AIza…` key; if `GEMINI_HTTP_404`, set `GEMINI_MODEL` to a current Flash model.
- [ ] **Step 6: Commit** `feat: Gemini one-sentence desk note`

### Task 5: Runtime capture pipeline, REST and health

**Files:**
- Modify: `node-red/lib/runtime.js`
- Test: `node-red/test/photo-runtime.test.js` (new)

**Interfaces:**
- Consumes: Task 1 config/fields; `PhoneCamera`, `PhotoStore` (Task 2); `Telegram.sendTicketPhoto/replyNote` (Task 3); `Gemini.describe` (Task 4).
- `Runtime` constructor accepts a second optional arg `{ fetchImpl } = {}` passed to `PhoneCamera`, `Gemini` and `Telegram` (tests inject mocks). Creates `this.camera`, `this.photos = new PhotoStore(path.join(config.dataDir,"photos"), config.photoMaxFiles)`, `this.gemini`, `this.cameraHealth = { last_ok_at: null, last_error: null }`, `this.capturing = new Set()`.
- On load: every ticket whose `photo.status === "PENDING"` becomes `{status:"FAILED", captured_at:null, error:"INTERRUPTED"}`.
- `ingest(msg)`: remember `tickets.length` before; after a successful ingest, for each newly pushed ticket call `void this.captureFor(ticket_id)`. Return value unchanged.
- `async captureFor(ticketId: string): Promise<void>` — never throws. No-op if camera not configured or `ticketId` already in `this.capturing`. Sets `photo` `PENDING`, persists; captures; **re-looks up the ticket by id after every await and stops silently if it is gone**; on success `photos.save`, `photo={status:"OK",captured_at:iso}`, `cameraHealth.last_ok_at`; on failure `photo={status:"FAILED",captured_at:null,error:code}`, `cameraHealth.last_error=code`; `engine.log("PHOTO_CAPTURED"|"PHOTO_FAILED", {error?}, ticket)`; `persist(true)`; then `messageId = await telegram.sendTicketPhoto(ticket, jpeg|null)`; then if `gemini.enabled && jpeg`: `note = await gemini.describe(jpeg)`; if note and ticket still exists: `ticket.ai_note = note`, log `AI_NOTE`, persist, and `replyNote(messageId, note)` when `messageId`. Always removes id from `capturing`.
- REST in `middleware()`:
  - `GET tickets/:id/photo` (`/^tickets\/([\w-]+)\/photo$/`) → 200 `image/jpeg`, `Cache-Control: no-store`, body bytes; 404 JSON `{ok:false,error:"Photo not found"}` if no file. Handle before the JSON `respond` path.
  - `POST tickets/:id/photo` → `engine.ticket(id)` (404 if unknown); 409 `"Camera not configured"` if not configured; else `void this.captureFor(id)` and respond `{ok:true, photo:{status:"PENDING"}}`. Same POST guards (token, origin, rate limit) as other POSTs.
  - `POST demo/reset` additionally calls `this.photos.clear()`.
  - `health()` adds `phone_camera: {configured, last_ok_at, last_error}` and `gemini: {enabled, last_error}`.

- [ ] **Step 1: Write failing tests** (fixture as in `runtime.test.js`, temp `IOT58_DATA_DIR`, `PHONE_CAMERA_URL=http://cam/shot.jpg`, mocked fetch routing by URL host):
  - `ticket and receipt do not wait for camera`: camera fetch never resolves; `ingest` returns `{ok:true}` synchronously and `flush()` contains the A01 receipt (`receipt_msg_id`); ticket `photo.status === "PENDING"`.
  - `successful capture stores file and marks OK`: await `captureFor`; file exists; `GET /api/iot58/tickets/<id>/photo` (via `http.createServer(r.middleware)` like existing runtime tests) returns 200 `image/jpeg`.
  - `camera failure records code and sends text fallback`: 401 → `photo.error === "CAMERA_HTTP_401"`, Telegram mock received `sendMessage` containing `Không chụp được ảnh`.
  - `capture finishing after reset writes nothing`: start capture, `POST demo/reset`, then resolve camera → no file, no throw.
  - `concurrent captures for one ticket run once`: two `captureFor` calls → camera fetched once.
  - `pending photo becomes INTERRUPTED after restart`.
  - `gemini note saved and replied`: Gemini mock returns text → `ai_note` set, Telegram got `reply_parameters.message_id`.
  - `secrets never persisted`: with password `secret-pw`, key `gem-key`, token `TEST:tok`, after a capture neither `state.json` nor `events.jsonl` contains those strings.
  - `POST photo unknown ticket 404`, `POST photo without camera 409`, `health exposes camera status without url`.
- [ ] **Step 2: Run** `node --test node-red/test/photo-runtime.test.js` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm --prefix node-red test` → all PASS.
- [ ] **Step 5: Commit** `feat: capture desk photo on new ticket, photo REST and health`

### Task 6: Fake phone camera and MQTT photo scenario

**Files:**
- Create: `tools/fake_phone_camera.js`, `tools/fixtures/desk-sample.jpg`
- Modify: `tools/mqtt_scenario_test.js`, `tools/README.md`

**Interfaces:**
- `node tools/fake_phone_camera.js [--port 8099] [--fail]` serves `GET /shot.jpg` with the fixture (`image/jpeg`), or 503 with `--fail`.
- Fixture: generate once with Playwright from `tools/` (`page.setContent` of a plain page showing "BÀN HỖ TRỢ · ẢNH MẪU", `page.screenshot({type:"jpeg", quality:70})`, 640×400). No people in it.
- New scenario name `photo` in `mqtt_scenario_test.js` (also included in `all` only when `PHOTO_SCENARIO=1`, so existing `all` runs unchanged): publish REQUEST A01 → poll `/state` up to 10s until ticket `photo.status === "OK"` → `GET /tickets/<id>/photo` returns 200 `image/jpeg` → `POST /tickets/<id>/photo` returns `{ok:true}`.

- [ ] **Step 1: Create fixture and fake server.**
- [ ] **Step 2: Run (orchestrator)**: terminal 1 `node tools/local_broker.js`; terminal 2 `node tools/fake_phone_camera.js`; terminal 3 in `node-red/` with `$env:MQTT_HOST='127.0.0.1'; $env:PHONE_CAMERA_URL='http://127.0.0.1:8099/shot.jpg'; $env:TELEGRAM_BOT_TOKEN=''; $env:GEMINI_API_KEY=''; npm start`; then `node tools/mqtt_scenario_test.js photo` → `PASS photo`. Also `node tools/mqtt_scenario_test.js priority_demo` → still PASS.
- [ ] **Step 3: Commit** `test: fake phone camera and photo MQTT scenario`

### Task 7: Dashboard — queue first, photos, remove old webcam

**Files:**
- Modify: `application/index.html`, `application/app.js`, `application/styles.css`, `tools/run_demo.js`, `tools/browser_smoke_test.js` (only if it breaks)
- Delete: `application/camera.js`, `tools/webcam_smoke_test.js`

**Interfaces:**
- Consumes: ticket `photo`, `ai_note`; `GET/POST /api/iot58/tickets/:id/photo`; `health`-like flags are not polled — camera badge uses `state.tickets` latest `photo` status, Telegram badge uses existing `snapshot.telegram`.

Layout (top to bottom): topbar (API ● · MQTT ● · Camera ĐT ● · Telegram ● · DEMO badge · Reset button that opens the existing `#reset-dialog`) → three device cards → `#queue-section` → staff cards → 4 KPI (Đang chờ, Phản hồi TB, Vi phạm SLA, CSAT) → `<details id="analytics-section">` "Phân tích & dự báo" (existing KPI grid rest, zone stats, intent chart, forecast, hourly, camera-count cards) → `<details id="demo-section">` "Công cụ demo" (clock, demo mode, steps, alerts, access token).

- [ ] **Step 1: Queue row changes in `renderQueue`:** add first column "Ảnh": `OK` → `<img loading="lazy">` thumbnail 96×64 with `src = /api/iot58/tickets/<id>/photo?v=<captured_at>`, click opens it in a `<dialog id="photo-dialog">` full size; `PENDING` → text "Đang chụp…"; `FAILED` → "Không chụp được" plus `title` = error code; `null` → "—". Under ticket id, if `ai_note` → `<small class="ai-note">🤖 …</small>` via `textContent`. Action cell gets a secondary button "Chụp lại" with `data-action="photo"` for active tickets; click handler posts `POST /tickets/<id>/photo` through existing `mutate()` (toast "Đang chụp lại ảnh…"). Exclude `data-action="photo"` from the ACK/DONE branch. Rebuild `<img>` only when `captured_at` changes (keep element if same src) so the 1s poll does not flicker.
- [ ] **Step 2: Move/collapse sections** per layout above; remove webcam panel markup, `<script src="camera.js">`, the narration step 5 in `run_demo.js`; renumber narration. Base font 15px, table 14px, minimum 11px for small labels; queue action buttons ≥ 36px tall.
- [ ] **Step 3: Run (orchestrator)** with the Task 6 setup running: open `http://localhost:1880/`, create a request with `node tools/mqtt_scenario_test.js photo` or a real Wokwi press → thumbnail appears ≤ 5s, enlarge works, "Chụp lại" updates the image, ACK/DONE still work. Then `node tools/browser_smoke_test.js static` → PASS. Screenshot at 1366×768 saved to `evidence/dashboard-photo-queue.png`.
- [ ] **Step 4: Commit** `feat: queue-first dashboard with ticket photos; remove laptop webcam panel`

### Task 8: Docs and live verification

**Files:**
- Modify: `docs/IMPLEMENTATION_CONTRACT.md`, `docs/REQUIREMENTS.md` (new R19 "Camera điện thoại chụp bàn khi khách bấm, gửi Telegram; Gemini nhận xét tùy chọn"; remove laptop webcam line), `docs/RUBRIC_TRACEABILITY.md` (drop "Camera chỉ future work"), `docs/SECURITY.md`, `docs/API.md`, `README.md`, `application/README.md`, `node-red/README.md`, `CLAUDE.md`, `docs/DEMO_SCRIPT_FINAL.md`, `docs/QUICK_DEMO.md`, `docs/TEST_RESULTS.md`

- [ ] **Step 1: Update docs** with the spec's privacy section wording: desk photo on REQUEST, stored locally (max 50, cleared on reset), sent to the team's private Telegram, optionally to Gemini (free tier may use data); only team members or props in demo; camera-count flow R18 unchanged. Add the IP Webcam setup pointer to `docs/HUONG_DAN_LAY_KEY.txt`. Add the demo step "Khách bấm → ảnh tới Telegram → bấm NHẬN trên Telegram".
- [ ] **Step 2: Run (orchestrator + team, real devices):** IP Webcam on `192.168.100.177`, Node-RED with real `.env`, Wokwi press A → photo in Telegram ≤ 10s with NHẬN; tap NHẬN → ticket ACKNOWLEDGED on Dashboard; Gemini reply appears (or record `lastError`). `python tools/repository_audit.py` → all PASS; `npm --prefix node-red test` → all PASS.
- [ ] **Step 3: Record results honestly** in `docs/TEST_RESULTS.md` (what ran live, what did not).
- [ ] **Step 4: Commit** `docs: phone camera, Telegram photo and Gemini note`
