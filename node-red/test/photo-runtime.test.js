const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { Runtime } = require("../lib/runtime"),
  { loadConfig } = require("../lib/config");
const jpeg = Buffer.from([255, 216, 255, 1]);
const response = () => ({
  ok: true,
  headers: new Headers(),
  arrayBuffer: async () => jpeg,
});
function fixture(t, fetchImpl = async () => response(), env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "photo-runtime-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const c = loadConfig({
    IOT58_DATA_DIR: dir,
    PHONE_CAMERA_URL: "http://cam/shot.jpg",
    ...env,
  });
  const r = new Runtime(c, { fetchImpl });
  return { r, c, dir };
}
function create(r) {
  r.ingest({
    topic: `${r.config.baseTopic}/cp/A01/event`,
    payload: {
      schema: 1,
      msg_id: "A01-PHOTO-1",
      boot_id: "PHOTO",
      device_id: "A01",
      zone: "A",
      event: "REQUEST",
      intent: "CONSULTATION",
    },
  });
  return r.engine.state.tickets[0];
}
async function settled(r) {
  for (let i = 0; i < 50 && r.capturing.size; i++)
    await new Promise((resolve) => setImmediate(resolve));
  assert.equal(r.capturing.size, 0);
}
function rest(r, method, endpoint, body = {}, headers = {}) {
  return new Promise((resolve) => {
    const req = {
      url: "/api/iot58/" + endpoint,
      method,
      body,
      headers,
      socket: { remoteAddress: "test" },
    };
    const res = {
      headers: {},
      setHeader(k, v) {
        this.headers[k] = v;
      },
      end(data) {
        resolve({ status: this.statusCode, headers: this.headers, data });
      },
    };
    r.middleware(req, res, () => assert.fail());
  });
}
test("ticket and receipt do not wait for camera", (t) => {
  const { r } = fixture(t, () => new Promise(() => {}));
  const ticket = create(r);
  assert.equal(ticket.photo.status, "PENDING");
  assert.ok(
    r
      .flush()
      .some((m) => JSON.parse(m.payload).receipt_msg_id === "A01-PHOTO-1"),
  );
});
test("successful capture stores file and marks OK", async (t) => {
  const { r } = fixture(t);
  const ticket = create(r);
  await settled(r);
  assert.equal(ticket.photo.status, "OK");
  const result = await rest(r, "GET", `tickets/${ticket.ticket_id}/photo`);
  assert.equal(result.status, 200);
  assert.equal(result.headers["Content-Type"], "image/jpeg");
  assert.deepEqual(result.data, jpeg);
});
test("camera failure records code and sends text fallback", async (t) => {
  const calls = [];
  const { r } = fixture(
    t,
    async (url, o) => {
      if (url.startsWith("http://cam")) return { ok: false, status: 401 };
      calls.push(
        o.body instanceof FormData ? { photo: true } : JSON.parse(o.body),
      );
      return {
        ok: true,
        json: async () => ({ ok: true, result: { message_id: 77 } }),
      };
    },
    { TELEGRAM_BOT_TOKEN: "TEST:tok", TELEGRAM_MANAGER_CHAT_ID: "100" },
  );
  const ticket = create(r);
  await settled(r);
  assert.equal(ticket.photo.error, "CAMERA_HTTP_401");
  assert.ok(calls.some((p) => p.text?.includes("Không chụp được ảnh")));
});
test("capture finishing after reset writes nothing", async (t) => {
  let finish;
  const { r } = fixture(t, () => new Promise((resolve) => (finish = resolve)));
  const ticket = create(r);
  await rest(r, "POST", "demo/reset");
  finish(response());
  await settled(r);
  assert.equal(r.photos.read(ticket.ticket_id), null);
  assert.equal(r.engine.state.tickets.length, 0);
});
test("concurrent captures for one ticket run once", async (t) => {
  let count = 0,
    finish;
  const { r } = fixture(t, () => {
    count++;
    return new Promise((resolve) => (finish = resolve));
  });
  const ticket = create(r);
  await Promise.all([
    r.captureFor(ticket.ticket_id),
    r.captureFor(ticket.ticket_id),
  ]);
  assert.equal(count, 1);
  finish(response());
  await settled(r);
});
test("pending photo becomes INTERRUPTED after restart", (t) => {
  const { r, c } = fixture(t, () => new Promise(() => {}));
  create(r);
  const recovered = new Runtime(c, { fetchImpl: () => assert.fail() });
  assert.equal(recovered.engine.state.tickets[0].photo.error, "INTERRUPTED");
});
test("gemini note saved and replied", async (t) => {
  const calls = [];
  const { r } = fixture(
    t,
    async (url, o) => {
      if (url.startsWith("http://cam")) return response();
      if (url.includes("googleapis"))
        return {
          ok: true,
          json: async () => ({
            candidates: [{ content: { parts: [{ text: "Bàn trống." }] } }],
          }),
        };
      calls.push(
        o.body instanceof FormData ? { photo: true } : JSON.parse(o.body),
      );
      return {
        ok: true,
        json: async () => ({ ok: true, result: { message_id: 77 } }),
      };
    },
    {
      GEMINI_API_KEY: "gem-key",
      TELEGRAM_BOT_TOKEN: "TEST:tok",
      TELEGRAM_MANAGER_CHAT_ID: "100",
    },
  );
  const ticket = create(r);
  await settled(r);
  assert.equal(ticket.ai_note, "Bàn trống.");
  assert.ok(calls.some((p) => p.reply_parameters?.message_id === 77));
});
test("secrets never persisted", async (t) => {
  const { r, dir } = fixture(
    t,
    async () => {
      throw Error("secret-pw gem-key TEST:tok http://cam");
    },
    {
      PHONE_CAMERA_PASSWORD: "secret-pw",
      GEMINI_API_KEY: "gem-key",
      TELEGRAM_BOT_TOKEN: "TEST:tok",
      TELEGRAM_MANAGER_CHAT_ID: "100",
    },
  );
  create(r);
  await settled(r);
  for (const file of ["state.json", "events.jsonl"])
    assert.doesNotMatch(
      fs.readFileSync(path.join(dir, file), "utf8"),
      /secret-pw|gem-key|TEST:tok|http:\/\/cam/,
    );
});
test("POST photo unknown ticket 404", async (t) => {
  const { r } = fixture(t);
  assert.equal((await rest(r, "POST", "tickets/unknown/photo")).status, 404);
});
test("POST photo without camera 409", async (t) => {
  const { r } = fixture(t, () => assert.fail(), { PHONE_CAMERA_URL: "" });
  const ticket = create(r);
  assert.equal(
    (await rest(r, "POST", `tickets/${ticket.ticket_id}/photo`)).status,
    409,
  );
});
test("health exposes camera status without url", (t) => {
  const { r } = fixture(t);
  assert.equal(r.health().phone_camera.configured, true);
  assert.ok(!JSON.stringify(r.health()).includes("http://cam"));
});
test("photo POST guards and missing GET", async (t) => {
  const { r } = fixture(t, () => assert.fail(), { API_TOKEN: "token" });
  assert.equal((await rest(r, "POST", "tickets/x/photo")).status, 401);
  assert.equal(
    (
      await rest(
        r,
        "POST",
        "tickets/x/photo",
        {},
        {
          authorization: "Bearer token",
          origin: "http://other",
          host: "local",
        },
      )
    ).status,
    403,
  );
  assert.equal((await rest(r, "GET", "tickets/x/photo")).status, 404);
});

test("late Gemini result after reset cannot recreate ticket or note", async (t) => {
  let finish;
  const { r } = fixture(
    t,
    async (url) => {
      if (url.startsWith("http://cam")) return response();
      return new Promise((resolve) => (finish = resolve));
    },
    { GEMINI_API_KEY: "gem-key" },
  );
  const ticket = create(r);
  for (let i = 0; i < 20 && !finish; i++)
    await new Promise((resolve) => setImmediate(resolve));
  assert.ok(finish);
  await rest(r, "POST", "demo/reset");
  finish({
    ok: true,
    json: async () => ({
      candidates: [{ content: { parts: [{ text: "Bàn trống." }] } }],
    }),
  });
  await settled(r);
  assert.equal(r.engine.state.tickets.length, 0);
  assert.equal(r.photos.read(ticket.ticket_id), null);
});
test("POST photo returns pending and recaptures, reset clears stored photo", async (t) => {
  let count = 0;
  const { r } = fixture(t, async () => {
    count++;
    return response();
  });
  const ticket = create(r);
  await settled(r);
  const result = await rest(r, "POST", `tickets/${ticket.ticket_id}/photo`);
  assert.equal(result.status, 200);
  assert.equal(JSON.parse(result.data).photo.status, "PENDING");
  await settled(r);
  assert.equal(count, 2);
  await rest(r, "POST", "demo/reset");
  assert.equal(r.photos.read(ticket.ticket_id), null);
});
test("photo POST shares mutation rate limit", async (t) => {
  const { r } = fixture(t);
  r.rateLimits.set("test", Array(40).fill(Date.now()));
  assert.equal((await rest(r, "POST", "tickets/missing/photo")).status, 429);
});
