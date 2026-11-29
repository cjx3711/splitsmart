import { strict as assert } from "node:assert";
import { test } from "node:test";
import { parseCalculatedAmount, resolveNumericInput } from "./mathExpression.ts";

test("evaluates typed and keypad arithmetic with standard precedence", () => {
  assert.equal(resolveNumericInput("18.58 * 2", 2), "37.16");
  assert.equal(resolveNumericInput("1,200 − (20 + 5 × 2)", 2), "1170");
  assert.equal(resolveNumericInput("200 × 15%"), "30");
  assert.equal(resolveNumericInput("(2+3)^2 ÷ 4"), "6.25");
  assert.equal(resolveNumericInput("-2^2 + 2^-1"), "-3.5");
});

test("rounds only the final money result using the currency's precision", () => {
  assert.equal(parseCalculatedAmount("0.005 + 0.005", 2), 1);
  assert.equal(parseCalculatedAmount("-.01/2", 2), -1);
  assert.equal(parseCalculatedAmount("1 / 6", 0), 0);
  assert.equal(parseCalculatedAmount("1001 / 2", 0), 501);
  assert.equal(parseCalculatedAmount("(.1 + .2) / 7", 8), 4_285_714);
  assert.equal(parseCalculatedAmount("90071992547409.9 + .01", 2), Number.MAX_SAFE_INTEGER);
  assert.throws(() => parseCalculatedAmount("90071992547409.9 + .02", 2), /safe integer/);
});

test("preserves plain values and rejects incomplete or invalid input", () => {
  assert.equal(resolveNumericInput("1,234.500", 2), "1,234.500");
  assert.equal(parseCalculatedAmount("1,234.500", 2), 123450);
  assert.equal(resolveNumericInput("", 2), "");
  assert.throws(() => parseCalculatedAmount("1.234", 2), /more than 2 decimal/);
  for (const input of ["1 +", "(1 + 2", "1,25", "2abc", "Math.sqrt(4)"]) {
    assert.throws(() => resolveNumericInput(input, 2), /valid number or calculation/);
  }
  assert.throws(() => resolveNumericInput("1 / (2 - 2)"), /divide by zero/);
});
