import { DEFAULT_CATEGORY_ID } from "../db/categories.ts";
import { MAX_CATEGORY_KEYWORD_LENGTH, normalizeKeyword, type CategoryKeyword } from "./category-keywords.ts";

export const MIN_SUGGESTION_COUNT = 3;

const stopWords = new Set([
  "about", "after", "all", "and", "are", "been", "before", "can", "cost", "during",
  "expense", "for", "from", "had", "has", "have", "into", "item", "just", "misc",
  "more", "one", "other", "our", "paid", "part", "payment", "purchase", "receipt",
  "shared", "some", "split", "than", "that", "the", "their", "them", "then", "there",
  "these", "they", "this", "those", "total", "via", "was", "were", "when", "will",
  "with", "your", "する", "した", "から", "まで", "です", "ます",
]);

interface CategoryCount {
  categoryId: number;
  count: number;
}

interface WordHistory {
  keyword: string;
  total: number;
  categories: CategoryCount[];
}

export interface CategoryKeywordSuggestion extends CategoryKeyword {
  count: number;
}

export interface CategoryKeywordConflict extends WordHistory {
  rule: CategoryKeyword | undefined;
}

/** Count distinct expenses per word. A repeated word on one receipt is one observation. */
export function countCategoryWords(
  expenses: Iterable<{ description: string; categoryId: number | null }>,
): WordHistory[] {
  const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "word" }) : null;
  const counts = new Map<string, Map<number, number>>();
  for (const { description, categoryId } of expenses) {
    if (categoryId === null || categoryId === DEFAULT_CATEGORY_ID) continue;
    const normalized = normalizeKeyword(description);
    const words = segmenter
      ? [...segmenter.segment(normalized)].filter((part) => part.isWordLike).map((part) => part.segment)
      : normalized.split(" ");
    for (const word of new Set(words)) {
      const minimumLength = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(word) ? 2 : 3;
      if (word.length < minimumLength || word.length > MAX_CATEGORY_KEYWORD_LENGTH || !/\p{L}/u.test(word) || stopWords.has(word)) continue;
      const categories = counts.get(word) ?? new Map<number, number>();
      categories.set(categoryId, (categories.get(categoryId) ?? 0) + 1);
      counts.set(word, categories);
    }
  }

  return [...counts].map(([keyword, categories]) => ({
    keyword,
    total: [...categories.values()].reduce((sum, count) => sum + count, 0),
    categories: [...categories].map(([categoryId, count]) => ({ categoryId, count }))
      .sort((a, b) => b.count - a.count || a.categoryId - b.categoryId),
  })).sort((a, b) => b.total - a.total || a.keyword.localeCompare(b.keyword));
}

export function reviewCategoryWords(history: WordHistory[], rules: CategoryKeyword[]): {
  suggestions: CategoryKeywordSuggestion[];
  conflicts: CategoryKeywordConflict[];
} {
  const mapped = new Map(rules.map((rule) => [normalizeKeyword(rule.keyword), rule]));
  const suggestions: CategoryKeywordSuggestion[] = [];
  const conflicts: CategoryKeywordConflict[] = [];
  for (const word of history) {
    const category = word.categories[0]!;
    const rule = mapped.get(word.keyword);
    if (word.categories.length > 1 || (rule && rule.categoryId !== category.categoryId)) {
      conflicts.push({ ...word, rule });
    } else if (!rule && category.count >= MIN_SUGGESTION_COUNT) {
      suggestions.push({ keyword: word.keyword, ...category });
    }
  }
  return { suggestions, conflicts };
}
