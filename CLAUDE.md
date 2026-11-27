# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

HUIT IoT course project 58, "smart support call queue": customers press a button at a store zone (A/B/C), Node-RED queues and dispatches staff, and real response time is measured. Documentation, UI strings and demo scripts are in Vietnamese; keep them that way.

## Commands

Run from the repository root (PowerShell). Node `^20.17.0 || >=22.9.0`, Python 3.11+.

```powershell
npm --prefix node-red ci
npm --prefix node-red start     # Dashboard :1880/, editor :1880/red, health :1880/api/iot58/health
npm --prefix node-red test      # unit/runtime tests (node:test), no broker needed

node --test node-red/test/priority.test.js
node --test --test-name-pattern="T-V3" node-red/test/vision.test.js
```

First run: copy `node-red/.env.example` to `node-red/.env` if it does not exist (never overwrite an existing one). There is no lint script; `node-red/lib` is formatted with Prettier defaults.

### Integration tests (local broker)

```powershell
npm --prefix tools ci
node tools/local_broker.js                                        # terminal 1
$env:MQTT_HOST = '127.0.0.1'; npm --prefix node-red start         # terminal 2
node tools/mqtt_scenario_test.js all                              # terminal 3, ~55s
node tools/mqtt_scenario_test.js priority_demo                    # single scenario (list in tools/README.md)
node tools/browser_smoke_test.js static                           # read-only; `controls`/`all` reset state
node tools/demo_reset.js
```

- Scenarios, `controls`/`all` browser runs and `tools/run_demo.js` reset the shared runtime state. Do not run them while a Wokwi demo is in progress.
- Tools default to `127.0.0.1`, while Node-RED defaults to whatever `.env` says. `MQTT_HOST`, `MQTT_PORT`, `MQTT_BASE_TOPIC` must agree between them.

### Firmware, vision, audits

```powershell
python wokwi-demo/test_gestures.py                    # needs g++ on PATH
python -m platformio run --project-dir wokwi-demo
vision/.venv/Scripts/python.exe -I vision/simulate.py --host 127.0.0.1 A=2,B=0,C=1
python tools/repository_audit.py                      # static check: deliverables, wiring, md links, tokens
python tools/final_acceptance_check.py                # needs a live, freshly reset server
python analytics/seed_history.py                      # regenerates node-red/data/history.json (synthetic, seed 58)
```

The audit, acceptance, browser, webcam and demo-runner tools write into tracked files under `evidence/`.

## Architecture

```
wokwi-demo/sketch.ino  <-MQTT->  node-red/ (lib/*.js)  <-REST polling 1s->  application/ (vanilla UI)
vision/*.py (counts)    -MQTT->                        <-HTTPS->            Telegram (optional)
```

**Where logic lives.** `node-red/settings.js` builds one `Runtime` and exposes it to flows as `global.iot58`. `flows.json` Function nodes are one-line calls into it; business logic belongs in `node-red/lib/`, not in the flow. The flow supplies MQTT in/out and timers (500 ms `tick()`, outbox drain, Telegram poll).

- `lib/ticket-engine.js`: the state machine and single source of truth. Takes injected `now`/`audit`/`state`, does no I/O, and queues downlinks in an `outbox` that `Runtime.flush()` drains.
- `lib/runtime.js`: I/O shell (persistence, MQTT ingress, error-to-audit) **and the whole REST API**, mounted via `httpNodeMiddleware`. The `http in` nodes in the flow are only a 404 fallback.
- `priority`, `dispatch`, `analytics`, `forecast`, `vision`, `validation`: pure modules the engine calls.
- `lib/config.js`: every env key. `thresholds()` / `visionThresholds()` are functions because DEMO mode can be toggled at runtime.
- `application/` is served as static files from the same origin; no framework or CDN. Render server data with `textContent`, never `innerHTML`.

`docs/IMPLEMENTATION_CONTRACT.md` is the shared contract for topics, payloads, states, algorithms and REST codes (400/404/409). Ask the user before changing it, and update it with the code. `docs/ARCHITECTURE.md` has the sequence and state diagrams.

### Invariants that span firmware and server

- Delivery is at-least-once: the firmware keeps a LittleFS FIFO and removes the head only on a downlink carrying its `receipt_msg_id`. Every schema-valid event gets a receipt, even a rejected transition; state is persisted before the receipt is sent; `msg_id` dedup survives restarts and demo reset.
- `cmd_id` changes only when the command's meaning changes (countdowns excluded). Otherwise `CMD_APPLIED` traffic loops and delays customer events.
- The `display` payload must stay under 768 bytes.
- Camera input is fail-open: a stale or absent reading is `null`, never 0, and never blocks the button flow. R18 chỉ gửi số người, không gửi/lưu ảnh; R19 chụp bàn và lưu/gửi ảnh riêng theo cấu hình.
- SLA, aging and response time use the real monotonic clock; the virtual demo clock drives only the forecast. Response time is `arrived_at - created_at`, not ACK latency.
- ACK/DONE come only from Dashboard/Telegram; ARRIVED and CSAT only from the device button.

## Coupled files

- **Broker and topic namespace** are set separately in `sketch.ino` (`Config::MQTT_HOST`, `BASE_TOPIC`), `node-red/.env`, `.env.example`, `lib/config.js` and `vision/*.py` defaults. They currently disagree: the sketch uses `broker.emqx.io`, while the code defaults, `.env.example` and docs say `broker.hivemq.com`. A mismatch fails silently.
- `test_gestures.py` slices `sketch.ino` between literal marker strings, so renaming or reordering those declarations breaks it.
- `repository_audit.py` asserts pin wiring, 12 flow tabs and no `delay()` in the sketch.
- `final_acceptance_check.py` compares the sketch's SHA-256 with `evidence/wokwi-e2e-results.json`. The sketch changed in `b5f5b15`, so this check fails until Wokwi E2E evidence is re-recorded.
- Wokwi browser needs four files together: `sketch.ino`, `diagram.json`, `libraries.txt`, `partitions.csv`.

## Evidence and claims

- Docs must report only what was actually verified. A unit test or publisher run does not count as Wokwi, physical camera, ESP32-S3 or live Telegram verification; do not hand-edit result files in `evidence/`.
- Historical data is synthetic and must stay labeled as such.
- `legacy/` is the archived V1 and original course materials; leave it unchanged.
- `repomix-output.xml` is a generated export; do not read it as source.


## Ảnh bàn và REST (2026-11-28)

- `lib/phone-camera.js`: GET JPEG từ Android/IP Webcam, timeout mặc định 3 giây, tối đa 3.000.000 byte; lỗi chỉ trả mã.
- `lib/photo-store.js`: file trong `<dataDir>/photos/`, mặc định tối đa 50, git-ignored, xóa khi reset. `lib/gemini.js`: nhận xét tối đa 200 ký tự; `lib/telegram.js`: sendPhoto/NHẬN và reply nhận xét. `Runtime.captureFor()` chạy bất đồng bộ; ticket/persist/receipt không chờ ảnh, kết quả trễ sau reset bị bỏ, pending khi restart thành INTERRUPTED.
- Env: `PHONE_CAMERA_URL` (rỗng=tắt), `PHONE_CAMERA_USER`, `PHONE_CAMERA_PASSWORD`, `PHONE_CAMERA_TIMEOUT_SECONDS=3`, `PHOTO_MAX_FILES=50`, `GEMINI_API_KEY` (rỗng=tắt), `GEMINI_MODEL=gemini-3.5-flash-lite`, `GEMINI_TIMEOUT_SECONDS=10`; không ghi bí mật vào audit/state/REST/log.
- **Mỗi REST path mới phải có node `http in` khớp method/path trong `flows.json`** (tab REST API, nối fallback). Node-RED chỉ chạy `httpNodeMiddleware` cho route đã đăng ký; test với `http.createServer` thuần không phát hiện thiếu route. GET ảnh có route riêng, POST ảnh dùng route ticket action; giữ 12 tabs và wires hợp lệ.
- Dashboard ưu tiên hàng đợi, ảnh nhỏ/xem lớn/chụp lại và `ai_note`; analytics/demo gập. Font tiêu đề đã đổi để hiển thị dấu tiếng Việt. Gemini chỉ đọc ảnh và nhận xét; không thay priority/dispatch/ETA/state. `photo`/`ai_note` không vào snapshot thiết bị hoặc MQTT display.
- Kiểm chứng mới: 138/138 tests và 7 MQTT scenarios cục bộ/browser PASS; live Android/Telegram/Gemini dùng REQUEST từ script, không phải nút Wokwi. Chưa xác minh ảnh có người thật, chụp lại điện thoại thật hay nút Wokwi với ảnh; xem `docs/TEST_RESULTS.md`.
