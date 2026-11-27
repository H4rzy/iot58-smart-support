const test = require("node:test");
const assert = require("node:assert/strict");
const flows = require("../flows.json");
test("flows register GET ticket photo and POST ticket action with valid fallback wires", () => {
  assert.equal(flows.filter((n) => n.type === "tab").length, 12);
  for (const [method, url] of [
    ["get", "/api/iot58/tickets/:ticketId/photo"],
    ["post", "/api/iot58/tickets/:ticketId/:action"],
  ]) {
    const route = flows.find(
      (n) => n.type === "http in" && n.method === method && n.url === url,
    );
    assert.ok(route, `${method} ${url}`);
    assert.equal(route.z, "tab11");
    assert.deepEqual(route.wires, [["api_fallback"]]);
  }
  const ids = new Set(flows.map((n) => n.id));
  for (const n of flows)
    for (const wire of n.wires || [])
      for (const id of wire) assert.ok(ids.has(id), `missing ${id}`);
});
