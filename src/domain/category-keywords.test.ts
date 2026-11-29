import { test } from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES, EXTRA_LEAVES, EXTRA_PARENTS } from "../db/categories.ts";
import { defaultCategoryKeywordSettings } from "./category-keyword-defaults.ts";
import { matchCategoryKeyword, normalizeKeyword } from "./category-keywords.ts";

test("starter keywords are unique after normalization and map only to category leaves", () => {
  const settings = defaultCategoryKeywordSettings();
  const leaves = new Set([...CATEGORIES, ...EXTRA_PARENTS].flatMap((parent) => parent.children.map((leaf) => leaf.id)).concat(EXTRA_LEAVES.map((leaf) => leaf.id)));
  const keys = new Set<string>();
  for (const rule of settings.rules) {
    const key = normalizeKeyword(rule.keyword);
    assert.ok(key && !keys.has(key), `Duplicate or empty keyword: ${rule.keyword}`);
    assert.ok(leaves.has(rule.categoryId), rule.keyword);
    keys.add(key);
    assert.equal(matchCategoryKeyword(rule.keyword, settings)?.categoryId, rule.categoryId, rule.keyword);
  }
});

test("matches regional supermarkets, aliases, full width, punctuation and Japanese sentences", () => {
  const settings = defaultCategoryKeywordSettings();
  for (const description of ["TRADER JOE’S #123", "Whole Foods Market", "Jewel-Osco", "NTUC FairPrice Xtra", "Sheng Siong groceries", "CS Fresh", "まいばすけっとで買い物", "業務スーパーで買った", "ＳＥＩＹＵ", "ﾌｧﾐﾘｰﾏｰﾄ", "イトーヨーカドー", "7-Eleven"]) {
    assert.equal(matchCategoryKeyword(description, settings)?.categoryId, 12, description);
  }
});

test("specific services beat generic brands and ties follow description order", () => {
  const settings = defaultCategoryKeywordSettings();
  for (const [description, id] of [["Uber Eats dinner", 66], ["Uber home", 74], ["GrabFood", 66], ["GrabMart", 12], ["AEON Cinema", 21], ["Apple Music", 69], ["car rental", 76], ["life insurance", 10], ["house cleaning", 48]] as const) {
    assert.equal(matchCategoryKeyword(description, settings)?.categoryId, id, description);
  }
  const tied = { enabled: true, rules: [{ keyword: "zoo", categoryId: 73 }, { keyword: "tax", categoryId: 45 }] };
  assert.equal(matchCategoryKeyword("tax then zoo", tied)?.categoryId, 45);
  assert.equal(matchCategoryKeyword("zoo then tax", { ...tied, rules: [...tied.rules].reverse() })?.categoryId, 73);
});

test("picks dining out for dinner or pizza and takeout for pizza delivery", () => {
  const settings = defaultCategoryKeywordSettings();
  assert.equal(matchCategoryKeyword("Dinner", settings)?.categoryId, 13);
  assert.equal(matchCategoryKeyword("Pizza 4P", settings)?.categoryId, 13);
  assert.equal(matchCategoryKeyword("Pizza delivery", settings)?.categoryId, 66);
});

test("does not match inside English words or infer ambiguous bare merchants", () => {
  const settings = defaultCategoryKeywordSettings();
  for (const description of ["parent", "taxidermy", "training", "shell", "apple", "life", "OK", "GO", "ANA", "steam", "", "??!!"]) {
    assert.equal(matchCategoryKeyword(description, settings), null, description);
  }
  assert.equal(matchCategoryKeyword("parent paid the rent", settings)?.categoryId, 3);
});

test("disabled, deleted and reassigned rules are honored without falling back to defaults", () => {
  assert.equal(matchCategoryKeyword("FairPrice", { enabled: false, rules: defaultCategoryKeywordSettings().rules }), null);
  assert.equal(matchCategoryKeyword("FairPrice", { enabled: true, rules: [] }), null);
  assert.equal(matchCategoryKeyword("FairPrice", { enabled: true, rules: [{ keyword: "fairprice", categoryId: 42 }] })?.categoryId, 42);
  assert.equal(normalizeKeyword("  ＴＲＡＤＥＲ　ＪＯＥ’Ｓ "), normalizeKeyword("Trader Joe's"));
});
