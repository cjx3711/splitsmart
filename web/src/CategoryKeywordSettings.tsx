import { useEffect, useState } from "react";
import { useCategoryKeywords } from "./CategoryKeywordsProvider.tsx";
import { CategoryKeywordHistory } from "./CategoryKeywordHistory.tsx";
import { CategoryLabel, categoryPath, useCategories } from "./categories.tsx";
import { useOnline } from "./OnlineOnly.tsx";
import { MAX_CATEGORY_KEYWORD_LENGTH, MAX_CATEGORY_KEYWORD_RULES, matchCategoryKeyword, normalizeKeyword, type CategoryKeywordSettings as Settings } from "../../src/domain/category-keywords.ts";

export function CategoryKeywordSettings() {
  const { settings, error: loadError, save, reload } = useCategoryKeywords();
  const categories = useCategories();
  const online = useOnline();
  const [draft, setDraft] = useState<Settings | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ruleConflict, setRuleConflict] = useState("");
  const [message, setMessage] = useState("");
  const [keyword, setKeyword] = useState("");
  const [categoryId, setCategoryId] = useState(12);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [example, setExample] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  useEffect(() => { if (!dirty) setDraft(settings); }, [settings, dirty]);
  const leaves = categories.filter((category) => category.parent_id !== null)
    .sort((a, b) => (categoryPath(categories, a.id) ?? a.name).localeCompare(categoryPath(categories, b.id) ?? b.name));
  const options = leaves.map((category) => <option key={category.id} value={category.id}>{categoryPath(categories, category.id)}</option>);
  const change = (next: Settings) => { setDraft(next); setDirty(true); setMessage(""); setError(""); setRuleConflict(""); };
  const results = (draft?.rules ?? []).map((rule, index) => ({ ...rule, index }))
    .filter((rule) => normalizeKeyword(`${rule.keyword} ${categoryPath(categories, rule.categoryId) ?? ""}`).includes(normalizeKeyword(query)));
  const lastPage = Math.max(0, Math.ceil(results.length / 25) - 1);
  const currentPage = Math.min(page, lastPage);
  const match = draft ? matchCategoryKeyword(example, draft) : null;

  function useRule(word: string, id: number) {
    if (!draft) return;
    const key = normalizeKeyword(word);
    const existing = draft.rules.findIndex((rule) => normalizeKeyword(rule.keyword) === key);
    const rules = [...draft.rules];
    if (existing < 0) rules.push({ keyword: word.trim(), categoryId: id });
    else rules[existing] = { ...rules[existing]!, categoryId: id };
    change({ ...draft, rules });
    setQuery(word.trim());
    setPage(0);
  }

  function addKeyword() {
    const key = normalizeKeyword(keyword);
    const existing = draft?.rules.find((rule) => normalizeKeyword(rule.keyword) === key);
    if (existing) {
      setQuery(existing.keyword);
      setPage(0);
      setMessage("");
      setRuleConflict(`“${existing.keyword}” already maps to ${categoryPath(categories, existing.categoryId)}. Change its category below.`);
      return;
    }
    useRule(keyword, categoryId);
    setKeyword("");
  }

  async function submit() {
    if (!draft) return;
    setBusy(true); setError(""); setMessage("");
    try { await save(draft); setDirty(false); setMessage("Category rules saved."); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not save category rules."); }
    finally { setBusy(false); }
  }

  return <section aria-labelledby="category-keywords-heading">
    <h2 id="category-keywords-heading">Automatic categories</h2>
    {loadError && <p className="error">Could not refresh category rules. {settings ? "Showing your saved copy." : "Connect and try again."} <button type="button" className="link" onClick={() => void reload()}>Try again</button></p>}
    {!draft ? <p className="muted">{loadError ? "Category rules are unavailable." : "Loading category rules…"}</p> : <div className="card stack">
      {!online && <p className="muted">Connect to the internet to save changes.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <fieldset disabled={busy} className="keyword-fieldset stack">
        <label className="keyword-toggle"><input type="checkbox" checked={draft.enabled} onChange={(event) => change({ ...draft, enabled: event.target.checked })} />Match new expense descriptions</label>
        <details>
          <summary>Manage keywords ({draft.rules.length}){dirty ? " · Unsaved changes" : ""}</summary>
          <div className="stack keyword-editor">
            <div className="keyword-rule keyword-new-rule">
              <div><label htmlFor="new-category-keyword">New keyword</label><input id="new-category-keyword" value={keyword} maxLength={MAX_CATEGORY_KEYWORD_LENGTH} placeholder="e.g. your local supermarket" onChange={(event) => { setKeyword(event.target.value); setRuleConflict(""); }} /></div>
              <div><label htmlFor="new-keyword-category">Category</label><select id="new-keyword-category" value={categoryId} onChange={(event) => setCategoryId(Number(event.target.value))}>{options}</select></div>
              <button type="button" className="secondary" disabled={!normalizeKeyword(keyword) || !leaves.length || draft.rules.length >= MAX_CATEGORY_KEYWORD_RULES} onClick={addKeyword}>Add keyword</button>
            </div>
            {ruleConflict && <p className="error" role="alert">{ruleConflict}</p>}
            <div><label htmlFor="keyword-search">Find a keyword or category</label><input id="keyword-search" type="search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} /></div>
            <p className="muted">Each keyword has one category. The longest match takes priority, and matching ignores case and punctuation.</p>
            {results.slice(currentPage * 25, (currentPage + 1) * 25).map((rule) => <div className="keyword-rule" key={rule.index}>
              <span className="keyword-text"><CategoryLabel id={rule.categoryId}>{rule.keyword}</CategoryLabel></span>
              <select aria-label={`Category for ${rule.keyword}`} value={rule.categoryId} onChange={(event) => change({ ...draft, rules: draft.rules.map((item, index) => index === rule.index ? { ...item, categoryId: Number(event.target.value) } : item) })}>{options}</select>
              <button type="button" className="secondary" aria-label={`Delete keyword ${rule.keyword}`} onClick={() => change({ ...draft, rules: draft.rules.filter((_, index) => index !== rule.index) })}>Delete</button>
            </div>)}
            {!results.length && <p className="muted">No keywords found.</p>}
            {results.length > 25 && <div className="keyword-actions"><button type="button" className="secondary inline" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</button><span>Page {currentPage + 1} of {lastPage + 1}</span><button type="button" className="secondary inline" disabled={currentPage === lastPage} onClick={() => setPage(currentPage + 1)}>Next</button></div>}
          </div>
        </details>
        <details onToggle={(event) => setHistoryOpen(event.currentTarget.open)}>
          <summary>Review suggestions and conflicts</summary>
          {historyOpen && <CategoryKeywordHistory categories={categories} rules={draft.rules} dirty={dirty} onUse={useRule} />}
        </details>
        <div><label htmlFor="keyword-example">Try a description</label><input id="keyword-example" value={example} onChange={(event) => setExample(event.target.value)} placeholder="e.g. Groceries at FairPrice" />
          {example && <p className="muted" role="status">{!draft.enabled ? "Automatic categories are off." : match ? <><CategoryLabel id={match.categoryId}>{categoryPath(categories, match.categoryId)}</CategoryLabel> · matched “{match.keyword}”</> : "No match. The expense stays uncategorized."}</p>}
        </div>
        <div className="keyword-actions">
          <button type="button" className="inline" disabled={!dirty || !online || !leaves.length} onClick={() => void submit()}>{busy ? "Saving…" : "Save category rules"}</button>
          {dirty && <button type="button" className="secondary inline" onClick={() => { setDirty(false); setDraft(settings); setError(""); setRuleConflict(""); void reload(); }}>Discard changes and reload</button>}
        </div>
      </fieldset>
    </div>}
  </section>;
}
