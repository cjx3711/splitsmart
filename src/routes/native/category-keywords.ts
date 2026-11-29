import { Hono } from "hono";
import { z } from "zod";
import { zValidator } from "@hono/zod-validator";
import { requireAuth, type AppEnv } from "../../auth/middleware.ts";
import { transaction } from "../../db/index.ts";
import { getCategoryKeywordSettings } from "../../domain/category-keyword-settings.ts";
import { MAX_CATEGORY_KEYWORD_LENGTH, MAX_CATEGORY_KEYWORD_RULES, normalizeKeyword } from "../../domain/category-keywords.ts";

const settingsSchema = z.object({
  enabled: z.boolean(),
  revision: z.number().int().nonnegative(),
  rules: z.array(z.object({ keyword: z.string().trim().min(1).max(MAX_CATEGORY_KEYWORD_LENGTH), categoryId: z.number().int().positive() })).max(MAX_CATEGORY_KEYWORD_RULES),
});

export const categoryKeywordRoutes = new Hono<AppEnv>()
  .use("*", requireAuth)
  .get("/", async (c) => c.json(await getCategoryKeywordSettings(c.get("user").id)))
  .put("/", zValidator("json", settingsSchema), async (c) => {
    const input = c.req.valid("json");
    const keys = new Set<string>();
    for (const rule of input.rules) {
      const key = normalizeKeyword(rule.keyword);
      if (!key) return c.json({ error: "Keywords must contain letters or numbers." }, 400);
      if (keys.has(key)) return c.json({ error: `The keyword “${rule.keyword}” can only be mapped once. Edit its existing category instead.` }, 400);
      keys.add(key);
    }
    const result = await transaction(async (trx) => {
      const leaves = await trx.selectFrom("categories").select("id").where("parent_id", "is not", null).execute();
      const validIds = new Set(leaves.map((leaf) => leaf.id));
      if (input.rules.some((rule) => !validIds.has(rule.categoryId))) return "invalid" as const;
      const values = { enabled: Number(input.enabled), rules: JSON.stringify(input.rules), revision: input.revision + 1 };
      const userId = c.get("user").id;
      if (input.revision === 0) {
        const created = await trx.insertInto("category_keyword_settings").values({ user_id: userId, ...values })
          .onConflict((oc) => oc.column("user_id").doNothing()).executeTakeFirst();
        if (created.numInsertedOrUpdatedRows === 0n) return "conflict" as const;
      } else {
        const changed = await trx.updateTable("category_keyword_settings").set(values)
          .where("user_id", "=", userId).where("revision", "=", input.revision).executeTakeFirst();
        if (changed.numUpdatedRows === 0n) return "conflict" as const;
      }
      return "saved" as const;
    });
    if (result === "invalid") return c.json({ error: "Choose a valid category, not a category group." }, 400);
    if (result === "conflict") return c.json({ error: "These rules changed on another device. Reload the saved rules before editing again." }, 409);
    return c.json({ ...input, revision: input.revision + 1 });
  });
