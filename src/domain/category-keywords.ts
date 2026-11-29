export interface CategoryKeyword { keyword: string; categoryId: number }
export const MAX_CATEGORY_KEYWORD_LENGTH = 100;
export const MAX_CATEGORY_KEYWORD_RULES = 2000;

export interface CategoryKeywordSettings {
  enabled: boolean;
  rules: CategoryKeyword[];
  revision: number;
}

/** Same identity for matching and uniqueness: case, width, punctuation and spacing. */
export function normalizeKeyword(text: string): string {
  return text.normalize("NFKC").toLowerCase().replace(/['’‘]/gu, "")
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, " ").trim().replace(/\s+/gu, " ");
}

const wordCharacter = /[\p{Script=Latin}\p{N}\p{M}]/u;

/** Latin words have boundaries; Japanese names can occur in unspaced sentences. */
export function matchCategoryKeyword(description: string, settings: Pick<CategoryKeywordSettings, "enabled" | "rules">): CategoryKeyword | null {
  if (!settings.enabled) return null;
  const text = normalizeKeyword(description);
  let best: { rule: CategoryKeyword; length: number; index: number; key: string } | null = null;
  for (const rule of settings.rules) {
    const key = normalizeKeyword(rule.keyword);
    if (!key) continue;
    let index = text.indexOf(key);
    while (index !== -1) {
      const before = text[index - 1] ?? "";
      const after = text[index + key.length] ?? "";
      if (!(wordCharacter.test(key[0]!) && wordCharacter.test(before))
        && !(wordCharacter.test(key.at(-1)!) && wordCharacter.test(after))) {
        if (!best || key.length > best.length
          || (key.length === best.length && (index < best.index || (index === best.index && key < best.key)))) {
          best = { rule, length: key.length, index, key };
        }
        break;
      }
      index = text.indexOf(key, index + 1);
    }
  }
  return best?.rule ?? null;
}
