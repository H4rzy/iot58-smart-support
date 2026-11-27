const test = require("node:test");
const assert = require("node:assert/strict");
const { loadConfig } = require("../lib/config");
const { TicketEngine } = require("../lib/ticket-engine");
test("photo config defaults and bounds", () => {
  const c = loadConfig({});
  assert.equal(c.phoneCamera.url, "");
  assert.equal(c.phoneCamera.timeoutSeconds, 3);
  assert.equal(c.photoMaxFiles, 50);
  assert.equal(c.gemini.apiKey, "");
  assert.equal(c.gemini.model, "gemini-3.5-flash-lite");
  assert.equal(c.gemini.timeoutSeconds, 10);
  assert.throws(
    () => loadConfig({ PHONE_CAMERA_TIMEOUT_SECONDS: "0" }),
    /Invalid configuration: PHONE_CAMERA_TIMEOUT_SECONDS/,
  );
});
for (const enabled of [false, true])
  test(`ticket photo fields camera ${enabled}`, () => {
    const c = loadConfig({
      PHONE_CAMERA_URL: enabled ? "http://cam/shot.jpg" : "",
    });
    const e = new TicketEngine(c);
    e.ingest(`${c.baseTopic}/cp/A01/event`, {
      schema: 1,
      msg_id: "A01-PHOTO-1",
      boot_id: "PHOTO",
      device_id: "A01",
      zone: "A",
      event: "REQUEST",
      intent: "CONSULTATION",
    });
    const t = e.state.tickets[0];
    assert.deepEqual(
      t.photo,
      enabled ? { status: "PENDING", captured_at: null } : null,
    );
    assert.equal(t.ai_note, null);
    for (const value of [
      e.deviceSnapshot("A01"),
      ...e
        .drain()
        .filter((m) => m.topic.endsWith("/display"))
        .map((m) => JSON.parse(m.payload)),
    ]) {
      assert.ok(!JSON.stringify(value).includes('"photo"'));
      assert.ok(!JSON.stringify(value).includes('"ai_note"'));
    }
  });
