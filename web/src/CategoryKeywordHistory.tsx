import { useEffect, useMemo, useState } from "react";
import { countCategoryWords, MIN_SUGGESTION_COUNT, reviewCategoryWords } from "../../src/domain/category-keyword-history.ts";
import { MAX_CATEGORY_KEYWORD_RULES, normalizeKeyword, type CategoryKeyword } from "../../src/domain/category-keywords.ts";
import { CategoryLabel, DEFAULT_CATEGORY_ID, categoryPath, type Category } from "./categories.tsx";
import { isMirrorReady, type LocalDb } from "./db/local.ts";
import { useLocal } from "./sync/useLocal.ts";

const HISTORY_LIMIT = 5000;
const PAGE_SIZE = 12;

async function loadHistory(db: LocalDb) {
  if (!(await isMirrorReady(db))) return null;
  const leaves = new Set((await db.categories.toArray()).filter((c) => c.parentId !== null).map((c) => c.id));
  const expenses = await db.expenses.orderBy("date").reverse().filter((row) =>
    row.syncState === "synced" && row.deletedAt === null && !row.isPayment && !row.repeatOf
    && row.categoryId !== null && row.categoryId !== DEFAULT_CATEGORY_ID && leaves.has(row.categoryId),
  ).limit(HISTORY_LIMIT).toArray();
  return countCategoryWords(expenses);
}

export function CategoryKeywordHistory({ categories, rules, dirty, onUse }: {
  categories: Category[];
  rules: CategoryKeyword[];
  dirty: boolean;
  onUse: (keyword: string, categoryId: number) => void;
}) {
  const history = useLocal(loadHistory);
  const review = useMemo(() => history && reviewCategoryWords(history, rules), [history, rules]);
  const [view, setView] = useState<"suggestions" | "conflicts">("suggestions");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [feedback, setFeedback] = useState("");
  useEffect(() => { if (!dirty) setFeedback(""); }, [dirty]);
  if (!review) return <p className="muted" role="status">Waiting for expense history to sync…</p>;

  const needle = normalizeKeyword(query);
  const suggestions = review.suggestions.filter((row) => row.keyword.includes(needle));
  const conflicts = review.conflicts.filter((row) => row.keyword.includes(needle));
  const rows = view === "suggestions" ? suggestions : conflicts;
  const atLimit = rules.length >= MAX_CATEGORY_KEYWORD_RULES;
  const name = (id: number) => categoryPath(categories, id) ?? `Category ${id}`;
  const expenseCount = (count: number) => `${count} ${count === 1 ? "expense" : "expenses"}`;

  function useRule(keyword: string, categoryId: number) {
    onUse(keyword, categoryId);
    setFeedback(`“${keyword}” will map to ${name(categoryId)} when you save.`);
  }

  function selectView(next: typeof view) {
    setView(next);
    setLimit(PAGE_SIZE);
    setFeedback("");
  }

  return (
    <div className="stack keyword-editor">
      <p className="muted">Based on up to {HISTORY_LIMIT.toLocaleString()} recent categorized expenses from your account. Suggestions need at least {MIN_SUGGESTION_COUNT} expenses, all in the same category. Conflicts show where categories or rules disagree.</p>
      <div className="keyword-actions">
        <button type="button" className="secondary inline keyword-view" aria-pressed={view === "suggestions"} onClick={() => selectView("suggestions")}>Suggestions ({review.suggestions.length})</button>
        <button type="button" className="secondary inline keyword-view" aria-pressed={view === "conflicts"} onClick={() => selectView("conflicts")}>Conflicts ({review.conflicts.length})</button>
      </div>
      <div>
        <label htmlFor="keyword-history-search">Find a word in history</label>
        <input id="keyword-history-search" type="search" value={query} onChange={(event) => { setQuery(event.target.value); setLimit(PAGE_SIZE); setFeedback(""); }} />
      </div>
      {feedback && <p className="muted" role="status">{feedback}</p>}
      {atLimit && <p className="muted">Delete a rule before adding another.</p>}
      {!rows.length && <p className="muted">{needle ? "No results for that word." : view === "suggestions" ? "No new suggestions yet." : "No conflicts found."}</p>}
      {rows.length > 0 && (
        <ul className="keyword-history-list">
          {view === "suggestions" ? suggestions.slice(0, limit).map(({ keyword, categoryId, count }) => (
            <li className="keyword-history-card" key={keyword}>
              <strong>{keyword}</strong>
              <div className="keyword-history-choice">
                <div><CategoryLabel id={categoryId}>{name(categoryId)}</CategoryLabel><small className="muted">{expenseCount(count)}</small></div>
                <button type="button" className="secondary inline" aria-label={`Add rule for ${keyword}`} disabled={atLimit} onClick={() => useRule(keyword, categoryId)}>Add rule</button>
              </div>
            </li>
          )) : conflicts.slice(0, limit).map(({ keyword, categories: evidence, rule }) => (
            <li className="keyword-history-card" key={keyword}>
              <strong>{rule?.keyword ?? keyword}</strong>
              <div className="muted">{rule ? <>Current rule <CategoryLabel id={rule.categoryId}>{name(rule.categoryId)}</CategoryLabel></> : "No rule set"}</div>
              {evidence.map(({ categoryId, count }) => (
                <div className="keyword-history-choice" key={categoryId}>
                  <div><CategoryLabel id={categoryId}>{name(categoryId)}</CategoryLabel><small className="muted">{expenseCount(count)}</small></div>
                  {rule?.categoryId !== categoryId && <button type="button" className="secondary inline" aria-label={`Use ${name(categoryId)} for ${keyword}`} disabled={!rule && atLimit} onClick={() => useRule(keyword, categoryId)}>Use category</button>}
                </div>
              ))}
            </li>
          ))}
        </ul>
      )}
      {rows.length > limit && <button type="button" className="secondary inline" onClick={() => setLimit(limit + PAGE_SIZE)}>Show more</button>}
    </div>
  );
}
