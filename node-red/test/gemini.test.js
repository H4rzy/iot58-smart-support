const test = require("node:test"),
  assert = require("node:assert/strict");
const { Gemini } = require("../lib/gemini"),
  { loadConfig } = require("../lib/config");
const config = () => loadConfig({ GEMINI_API_KEY: "gem-key" });
test("Gemini disabled without key", async () => {
  const g = new Gemini(loadConfig({}), { fetchImpl: () => assert.fail() });
  assert.equal(g.enabled, false);
  assert.equal(await g.describe(Buffer.from("x")), null);
});
test("Gemini header and base64 image with normalized bounded text", async () => {
  const g = new Gemini(config(), {
    fetchImpl: async (url, o) => {
      assert.ok(!url.includes("gem-key"));
      assert.equal(o.headers["x-goog-api-key"], "gem-key");
      const body = JSON.parse(o.body);
      assert.equal(body.contents[0].parts[1].inline_data.data, "eA==");
      return {
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [{ text: "  bàn\n" }, { text: "trống ".repeat(60) }],
              },
            },
          ],
        }),
      };
    },
  });
  const note = await g.describe(Buffer.from("x"));
  assert.equal(note.length, 200);
  assert.ok(!note.includes("\n"));
});
for (const [name, impl, code] of [
  ["HTTP 403", async () => ({ ok: false, status: 403 }), "GEMINI_HTTP_403"],
  [
    "empty candidates",
    async () => ({ ok: true, json: async () => ({ candidates: [] }) }),
    "GEMINI_EMPTY",
  ],
  [
    "timeout",
    async () => {
      throw new DOMException("gem-key", "TimeoutError");
    },
    "GEMINI_TIMEOUT",
  ],
  [
    "network failure",
    async () => {
      throw Error("gem-key");
    },
    "GEMINI_EMPTY",
  ],
])
  test(`Gemini ${name}`, async () => {
    const g = new Gemini(config(), { fetchImpl: impl });
    assert.equal(await g.describe(Buffer.from("x")), null);
    assert.equal(g.lastError, code);
    assert.ok(!g.lastError.includes("gem-key"));
  });
