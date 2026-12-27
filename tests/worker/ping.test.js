import { exports } from "cloudflare:workers";
import { it, expect } from "vitest";

it("ping menjawab ok", async () => {
  const r = await exports.default.fetch("https://x/api/ping");
  expect(r.status).toBe(200);
  const b = await r.json();
  expect(b.ok).toBe(true);
  expect(typeof b.waktu).toBe("number");
});

it("jalur api yang tidak ada → 404 JSON", async () => {
  const r = await exports.default.fetch("https://x/api/tidak-ada");
  expect(r.status).toBe(404);
  expect((await r.json()).error).toBeTruthy();
});
