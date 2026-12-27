// Tiap tes mulai dari database bersih: reset() lalu migrasi + seed lagi.
import { reset } from "cloudflare:test";
import { beforeEach, afterEach } from "vitest";
import { siapkanDb } from "./helpers.js";

beforeEach(async () => {
  await siapkanDb();
});

afterEach(async () => {
  await reset();
});
