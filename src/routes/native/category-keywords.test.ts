import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CategoryKeywordSettings } from "../../domain/category-keywords.ts";

const tempDir = mkdtempSync(join(tmpdir(), "splitsmart-keywords-"));
process.env.DATABASE_PATH = join(tempDir, "test.db");
process.env.NODE_ENV = "test";
process.env.SESSION_SECRET = "test-secret-that-is-long-enough-to-pass-validation";
const { migrate } = await import("../../db/migrate.ts");
const { seed } = await import("../../db/seed.ts");
const { app } = await import("../../server.ts");
const { db } = await import("../../db/index.ts");
const { createApiToken } = await import("../../auth/session.ts");
const { ulid } = await import("../../domain/ulid.ts");
const { inferExpenseCategory } = await import("../../domain/category-keyword-settings.ts");
let token: string;
let otherToken: string;
let userId: string;

before(async () => {
  migrate(process.env.DATABASE_PATH!); seed(process.env.DATABASE_PATH!);
  userId = ulid(); const otherId = ulid();
  await db.insertInto("users").values([{ id: userId, name: "Alice", password_hash: "test-only", email: "alice@example.com" }, { id: otherId, name: "Bob", password_hash: "test-only", email: "bob@example.com" }]).execute();
  token = (await createApiToken(userId, "test")).token;
  otherToken = (await createApiToken(otherId, "test")).token;
});
after(async () => { await db.destroy(); rmSync(tempDir, { recursive: true, force: true }); });
function request(method: string, body?: unknown, auth = token) {
  return app.request("/api/v1/category-keywords", { method, headers: { Authorization: `Bearer ${auth}`, "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}

test("requires authentication on reads and writes", async () => {
  assert.equal((await request("GET", undefined, "")).status, 401);
  assert.equal((await request("PUT", {}, "")).status, 401);
});

test("persists edits and deletions per account, prevents stale overwrites, and preserves empty rules", async () => {
  const defaults = await (await request("GET")).json() as CategoryKeywordSettings;
  assert.equal(defaults.enabled, true); assert.equal(defaults.revision, 0);
  assert.ok(defaults.rules.some((rule) => rule.keyword === "FairPrice"));
  // The complete starter list must itself pass the route's uniqueness validation.
  assert.equal((await request("PUT", defaults)).status, 200);
  const custom = { enabled: true, revision: 1, rules: [{ keyword: "FairPrice", categoryId: 42 }] };
  assert.equal((await request("PUT", custom)).status, 200);
  assert.equal(await inferExpenseCategory(userId, "FairPrice"), 42);
  assert.equal(await inferExpenseCategory(userId, "Kroger"), null);
  assert.equal((await request("PUT", custom)).status, 409);
  assert.equal((await request("PUT", defaults)).status, 409);
  const other = await (await request("GET", undefined, otherToken)).json() as CategoryKeywordSettings;
  assert.equal(other.revision, 0); assert.ok(other.rules.length > 100);
  assert.equal((await request("PUT", { ...custom, revision: 2, enabled: false })).status, 200);
  assert.equal(await inferExpenseCategory(userId, "FairPrice"), null);
  assert.equal((await request("PUT", { enabled: true, revision: 3, rules: [] })).status, 200);
  assert.deepEqual(await (await request("GET")).json(), { enabled: true, revision: 4, rules: [] });
});

test("rejects normalized duplicates, blank keywords, excessive lengths and invalid or parent categories atomically", async () => {
  const base = await (await request("GET")).json() as CategoryKeywordSettings;
  for (const rules of [
    [{ keyword: "FairPrice", categoryId: 12 }, { keyword: " ＦＡＩＲＰＲＩＣＥ ", categoryId: 42 }],
    [{ keyword: "Trader Joe’s", categoryId: 12 }, { keyword: "trader joe's", categoryId: 12 }],
    [{ keyword: "test", categoryId: 25 }], [{ keyword: "test", categoryId: 99999 }],
    [{ keyword: "!", categoryId: 12 }], [{ keyword: " ", categoryId: 12 }], [{ keyword: "x".repeat(101), categoryId: 12 }],
  ]) assert.equal((await request("PUT", { ...base, rules })).status, 400);
  assert.deepEqual(await (await request("GET")).json(), base);
});

test("native create infers omitted categories but honors explicit categories and uncategorized", async () => {
  const base = await (await request("GET")).json() as CategoryKeywordSettings;
  assert.equal((await request("PUT", { ...base, rules: [{ keyword: "FairPrice", categoryId: 12 }] })).status, 200);
  for (const [patch, expected] of [[{}, 12], [{ categoryId: 42 }, 42], [{ categoryId: null }, null], [{ categoryId: 18 }, 18]] as const) {
    const response = await app.request("/api/v1/expenses", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ description: "FairPrice", date: "2026-10-10", costMinor: 1000, currencyCode: "USD", splitType: "equal", participants: [{ userId, paidMinor: 1000 }], ...patch }) });
    assert.equal(response.status, 201, await response.clone().text());
    const { id } = await response.json() as { id: string };
    const expense = await db.selectFrom("expenses").select("category_id").where("id", "=", id).executeTakeFirstOrThrow();
    assert.equal(expense.category_id, expected);
  }
});
