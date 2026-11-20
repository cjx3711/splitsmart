/**
 * CSV export, mounted at /api/v1 rather than under /api/v1/expenses.
 *
 * `/api/v1/expenses.csv` is a SIBLING of `/api/v1/expenses`, not a child, so it
 * cannot live in a router mounted on that path. That URL shape is deliberate:
 * it is what a person guesses, and a browser will download it without any
 * negotiation.
 *
 * Scope is the same as `GET /api/v1/expenses` - expenses the caller is a
 * participant of - with the same filters on top (src/routes/native/
 * expense-filters.ts), so what you see on the All expenses screen is what you get
 * in the file. The guest equivalent lives in guest.ts, scoped to the link.
 *
 * The browser exports its displayed rows from the offline mirror. Scripts can
 * download the same format here.
 */
import { Hono } from "hono";
import { db } from "../../db/index.ts";
import { requireAuth, type AppEnv } from "../../auth/middleware.ts";
import { buildExpenseCsv } from "../../domain/expense-csv.ts";
import { buildExportZip } from "../../domain/export-archive.ts";
import { expenseFilterWhere, parseExpenseFilters } from "./expense-filters.ts";

/**
 * NO `use("*", requireAuth)` HERE. This router is mounted at `/api/v1`, and a
 * wildcard middleware on it would apply to every path under that prefix -
 * including `/api/v1/guest/*`, whose whole point is that `requireAuth` never
 * touches it. Auth goes on the route itself.
 */
export const exportRoutes = new Hono<AppEnv>()
  .get("/expenses.csv", requireAuth, async (c) => {
    const auth = c.get("user");
    const filters = parseExpenseFilters(c.req.query());

    const csv = await db.transaction().execute(async (trx) => {
      const rows = await trx
        .selectFrom("expenses")
        .innerJoin("expense_users", "expense_users.expense_id", "expenses.id")
        .select("expenses.id")
        .where("expense_users.user_id", "=", auth.id)
        .where("expenses.deleted_at", "is", null)
        .where(expenseFilterWhere(filters))
        .execute();

      return buildExpenseCsv(trx, rows.map((r) => r.id));
    });
    return csvResponse(c, csv, "splitsmart-expenses.csv");
  })
  /**
   * Full-account ZIP of CSVs. Sibling of `/expenses.csv` so a person (or a
   * script) can guess the URL. No filters: the point is everything they can
   * see, not the current All-expenses bar.
   */
  .get("/export.zip", requireAuth, async (c) => {
    const zip = await db.transaction().execute((trx) => buildExportZip(trx, c.get("user").id));
    const day = new Date().toISOString().slice(0, 10);
    return zipResponse(c, zip, `splitsmart-export-${day}.zip`);
  });
export function csvResponse(
  c: { body: (data: string, status?: 200, headers?: Record<string, string>) => Response },
  csv: string,
  filename: string,
): Response {
  return c.body(csv, 200, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${filename}"`,
    // A download is a point-in-time snapshot; caching it would hand back
    // yesterday's ledger on a reload.
    "Cache-Control": "no-store",
  });
}

export function zipResponse(
  c: { body: (data: Uint8Array, status?: 200, headers?: Record<string, string>) => Response },
  zip: Uint8Array,
  filename: string,
): Response {
  return c.body(zip, 200, {
    "Content-Type": "application/zip",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "no-store",
    "Content-Length": String(zip.byteLength),
  });
}
