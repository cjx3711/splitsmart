import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "./api.ts";
import { getMeta, setMeta, type LocalDb } from "./db/local.ts";
import { useSync } from "./sync/SyncProvider.tsx";
import type { CategoryKeywordSettings } from "../../src/domain/category-keywords.ts";

interface Value {
  settings: CategoryKeywordSettings | null;
  error: string | null;
  reload: () => Promise<void>;
  save: (settings: CategoryKeywordSettings) => Promise<void>;
}
const Context = createContext<Value>({ settings: null, error: null, reload: async () => {}, save: async () => {} });
export const useCategoryKeywords = () => useContext(Context);

export function CategoryKeywordsProvider({ children }: { children: ReactNode }) {
  const { db, user } = useSync();
  return db && user ? <AccountKeywords key={user.id} db={db}>{children}</AccountKeywords> : <>{children}</>;
}

function AccountKeywords({ db, children }: { db: LocalDb; children: ReactNode }) {
  const [settings, setSettings] = useState<CategoryKeywordSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef<CategoryKeywordSettings | null>(null);
  const mounted = useRef(true);

  function accept(next: CategoryKeywordSettings) {
    if (!mounted.current || next.revision < (latest.current?.revision ?? -1)) return;
    latest.current = next;
    setSettings(next);
    // A cache failure must not turn a successful account save into an error.
    void setMeta(db, "categoryKeywords", next).catch(() => {});
  }
  async function reload() {
    try {
      accept(await api.categoryKeywords());
      if (mounted.current) setError(null);
    } catch (err) {
      if (mounted.current) setError(err instanceof Error ? err.message : "Could not load category rules.");
    }
  }
  useEffect(() => {
    mounted.current = true;
    void (async () => {
      const cached = await getMeta(db, "categoryKeywords").catch(() => undefined);
      if (cached) accept(cached);
      if (mounted.current) await reload();
    })();
    const refresh = () => { void reload(); };
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 5 * 60_000);
    return () => {
      mounted.current = false;
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, [db]);

  async function save(next: CategoryKeywordSettings) {
    accept(await api.saveCategoryKeywords(next));
    if (mounted.current) setError(null);
  }
  return <Context.Provider value={{ settings, error, reload, save }}>{children}</Context.Provider>;
}
