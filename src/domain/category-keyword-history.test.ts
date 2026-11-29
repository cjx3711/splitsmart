import assert from "node:assert/strict";
import { test } from "node:test";
import { countCategoryWords, reviewCategoryWords } from "./category-keyword-history.ts";

test("suggests frequent words with consistent categories, counting each expense once", () => {
  const history = countCategoryWords([
    { description: "SaffronBowl saffronbowl and side", categoryId: 13 },
    { description: "ＳＡＦＦＲＯＮＢＯＷＬ & side", categoryId: 13 },
    { description: "SAFFRONBOWL (receipt 125)", categoryId: 13 },
    { description: "side", categoryId: 18 },
    { description: "side", categoryId: null },
  ]);
  assert.deepEqual(reviewCategoryWords(history, []), {
    suggestions: [{ keyword: "saffronbowl", categoryId: 13, count: 3 }],
    conflicts: [],
  });
  assert.deepEqual(reviewCategoryWords(history, [{ keyword: "SaffronBowl", categoryId: 13 }]).suggestions, []);
});

test("reports both mixed historical categories and a rule that disagrees with history", () => {
  const history = countCategoryWords([
    { description: "Moonmarket", categoryId: 12 },
    { description: "moonmarket", categoryId: 12 },
    { description: "moonmarket", categoryId: 87 },
    { description: "pizza", categoryId: 66 },
  ]);
  const pizzaRule = { keyword: "PIZZA", categoryId: 13 };
  const review = reviewCategoryWords(history, [pizzaRule]);
  assert.deepEqual(review.suggestions, []);
  assert.deepEqual(review.conflicts, [
    { keyword: "moonmarket", total: 3, categories: [{ categoryId: 12, count: 2 }, { categoryId: 87, count: 1 }], rule: undefined },
    { keyword: "pizza", total: 1, categories: [{ categoryId: 66, count: 1 }], rule: pizzaRule },
  ]);
  assert.deepEqual(reviewCategoryWords(history, [{ ...pizzaRule, categoryId: 66 }]).conflicts.map((row) => row.keyword), ["moonmarket"]);
});

test("extracts Japanese words from unspaced descriptions", () => {
  const history = countCategoryWords(["東京で買い物", "東京のお店", "東京から帰る"].map((description) => ({ description, categoryId: 87 })));
  assert.deepEqual(reviewCategoryWords(history, []).suggestions, [{ keyword: "東京", categoryId: 87, count: 3 }]);
});
