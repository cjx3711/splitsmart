import { db, type DB } from "../db/index.ts";
import { defaultCategoryKeywordSettings } from "./category-keyword-defaults.ts";
import { matchCategoryKeyword, type CategoryKeywordSettings } from "./category-keywords.ts";

export async function getCategoryKeywordSettings(userId: string, connection: DB = db): Promise<CategoryKeywordSettings> {
  const row = await connection.selectFrom("category_keyword_settings").selectAll().where("user_id", "=", userId).executeTakeFirst();
  return row ? { enabled: Boolean(row.enabled), rules: JSON.parse(row.rules), revision: row.revision } : defaultCategoryKeywordSettings();
}

export async function inferExpenseCategory(userId: string, description: string): Promise<number | null> {
  return matchCategoryKeyword(description, await getCategoryKeywordSettings(userId))?.categoryId ?? null;
}
