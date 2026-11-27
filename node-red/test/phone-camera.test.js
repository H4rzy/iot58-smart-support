const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { PhoneCamera } = require("../lib/phone-camera"),
  { PhotoStore } = require("../lib/photo-store");
const { loadConfig } = require("../lib/config");
const jpeg = Buffer.from([255, 216, 255, 1]);
const config = (extra = {}) =>
  loadConfig({
    PHONE_CAMERA_URL: "http://u:secret@10.0.0.1/shot.jpg",
    PHONE_CAMERA_PASSWORD: "secret",
    ...extra,
  });
const response = (body = jpeg, headers = {}) => ({
  ok: true,
  status: 200,
  headers: new Headers(headers),
  arrayBuffer: async () => body,
});
test("capture returns jpeg buffer", async () =>
  assert.deepEqual(
    await new PhoneCamera(config(), {
      fetchImpl: async () => response(),
    }).capture(),
    jpeg,
  ));
test("capture sends basic auth only when user set", async () => {
  for (const user of ["", "u"])
    await new PhoneCamera(config({ PHONE_CAMERA_USER: user }), {
      fetchImpl: async (url, o) => {
        assert.equal(
          new Headers(o.headers).get("authorization"),
          user ? "Basic " + Buffer.from("u:secret").toString("base64") : null,
        );
        assert.ok(o.signal);
        return response();
      },
    }).capture();
});
for (const [name, fetchImpl, code] of [
  [
    "capture maps 401 to CAMERA_HTTP_401",
    async () => ({ ok: false, status: 401 }),
    "CAMERA_HTTP_401",
  ],
  [
    "HTML body maps to CAMERA_NOT_JPEG",
    async () => response(Buffer.from("<html>")),
    "CAMERA_NOT_JPEG",
  ],
  [
    "aborted fetch maps to CAMERA_TIMEOUT",
    async () => {
      throw new DOMException("secret", "TimeoutError");
    },
    "CAMERA_TIMEOUT",
  ],
  [
    "network error maps to CAMERA_UNREACHABLE",
    async () => {
      throw Error("secret");
    },
    "CAMERA_UNREACHABLE",
  ],
  [
    "oversize maps to CAMERA_TOO_LARGE",
    async () => response(jpeg, { "content-length": "3000001" }),
    "CAMERA_TOO_LARGE",
  ],
  [
    "actual bytes oversize",
    async () => response(Buffer.alloc(3000001)),
    "CAMERA_TOO_LARGE",
  ],
])
  test(name, async () =>
    assert.rejects(
      new PhoneCamera(config(), { fetchImpl }).capture(),
      (e) =>
        e.code === code &&
        e.message === code &&
        !e.message.includes("secret") &&
        !e.message.includes("http"),
    ),
  );
test("disabled camera never fetches", async () =>
  assert.rejects(
    new PhoneCamera(loadConfig({}), {
      fetchImpl: () => assert.fail(),
    }).capture(),
    { code: "CAMERA_DISABLED" },
  ));
function store(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "photo-store-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return new PhotoStore(path.join(dir, "photos"), 2);
}
test("store keeps newest maxFiles", (t) => {
  const s = store(t);
  s.save("one", jpeg);
  fs.utimesSync(path.join(s.dir, "one.jpg"), new Date(0), new Date(0));
  s.save("two", jpeg);
  s.save("three", jpeg);
  assert.equal(s.read("one"), null);
  assert.deepEqual(s.read("three"), jpeg);
});
test("store rejects ../x id", (t) => {
  const s = store(t);
  assert.throws(() => s.save("../x", jpeg));
  assert.throws(() => s.read("../x"));
});
test("clear removes all", (t) => {
  const s = store(t);
  s.save("one", jpeg);
  s.clear();
  assert.equal(s.read("one"), null);
  s.clear();
});
test("read missing returns null", (t) =>
  assert.equal(store(t).read("missing"), null));
