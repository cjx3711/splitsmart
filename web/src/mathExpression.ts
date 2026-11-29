import { formatAmount, MoneyError, parseAmount } from "../../src/domain/money.ts";

type Fraction = { numerator: bigint; denominator: bigint };

// Match the grouping already accepted in money fields, including pasted amounts.
const decimal = /(?:\d{1,3}([, '\u00a0\u202f\u2009])\d{3}(?:\1\d{3})*(?:\.\d*)?|\d+(?:\.\d*)?|\.\d+)/y;
const magnitudeLimit = 10n ** 300n;
const symbols: Record<string, string> = { "×": "*", "÷": "/", "−": "-" };

function matchDecimal(text: string, start = 0): string | undefined {
  decimal.lastIndex = start;
  return decimal.exec(text)?.[0];
}

function abs(value: bigint): bigint {
  return value < 0n ? -value : value;
}

function fraction(numerator: bigint, denominator: bigint): Fraction {
  if (denominator === 0n) throw new Error("Cannot divide by zero.");
  let a = abs(numerator);
  let b = abs(denominator);
  while (b !== 0n) [a, b] = [b, a % b];
  numerator /= denominator < 0n ? -a : a;
  denominator = abs(denominator / a);
  if (abs(numerator) >= magnitudeLimit || denominator >= magnitudeLimit) {
    throw new Error("This calculation is out of range.");
  }
  return { numerator, denominator };
}

/** Evaluate arithmetic as exact fractions so currency rounding happens only once. */
function evaluate(input: string): Fraction {
  if (input.length > 256) throw new Error("This calculation is too long.");
  const text = input.replace(/[×÷−]/g, (symbol) => symbols[symbol]!);
  let cursor = 0;

  function peek(): string | undefined {
    while (cursor < text.length && /\s/.test(text[cursor]!)) cursor++;
    return text[cursor];
  }

  function invalid(): never {
    throw new Error("Enter a valid number or calculation.");
  }

  function sum(): Fraction {
    let value = product();
    for (let op = peek(); op === "+" || op === "-"; op = peek()) {
      cursor++;
      const right = product();
      const leftTerm = value.numerator * right.denominator;
      const rightTerm = right.numerator * value.denominator;
      value = fraction(op === "+" ? leftTerm + rightTerm : leftTerm - rightTerm, value.denominator * right.denominator);
    }
    return value;
  }

  function product(): Fraction {
    let value = signedPower();
    for (let op = peek(); op === "*" || op === "/"; op = peek()) {
      cursor++;
      const right = signedPower();
      value = op === "*"
        ? fraction(value.numerator * right.numerator, value.denominator * right.denominator)
        : fraction(value.numerator * right.denominator, value.denominator * right.numerator);
    }
    return value;
  }

  function signedPower(): Fraction {
    const sign = peek();
    if (sign === "+" || sign === "-") {
      cursor++;
      const value = signedPower();
      return sign === "-" ? { ...value, numerator: -value.numerator } : value;
    }

    let value = primary();
    if (peek() === "%") {
      cursor++;
      value = fraction(value.numerator, value.denominator * 100n);
    }
    if (peek() !== "^") return value;

    cursor++;
    const exponent = signedPower();
    if (exponent.denominator !== 1n || abs(exponent.numerator) > 100n) {
      throw new Error("Use a whole-number exponent between −100 and 100.");
    }
    const power = abs(exponent.numerator);
    const numerator = value.numerator ** power;
    const denominator = value.denominator ** power;
    return exponent.numerator < 0n ? fraction(denominator, numerator) : fraction(numerator, denominator);
  }

  function primary(): Fraction {
    if (peek() === "(") {
      cursor++;
      const value = sum();
      if (peek() !== ")") return invalid();
      cursor++;
      return value;
    }

    const token = matchDecimal(text, cursor);
    if (token === undefined) return invalid();
    cursor += token.length;
    const [whole = "", places = ""] = token.replace(/[, '\u00a0\u202f\u2009]/g, "").split(".");
    return fraction(BigInt(whole + places), 10n ** BigInt(places.length));
  }

  const result = sum();
  if (peek() !== undefined) return invalid();
  return result;
}

/** Keep plain values intact. Round calculated money to the currency's precision. */
export function resolveNumericInput(input: string, decimalPlaces: number | null = null): string {
  const raw = input.trim();
  if (!raw) return input;
  if (decimalPlaces === null) {
    if (Number.isFinite(Number(raw))) return input;
  } else {
    const unsigned = raw.startsWith("-") ? raw.slice(1) : raw;
    if (matchDecimal(unsigned) === unsigned) return input;
  }

  const { numerator, denominator } = evaluate(raw);
  if (decimalPlaces === null) return String(Number(numerator) / Number(denominator));

  const scaled = abs(numerator) * 10n ** BigInt(decimalPlaces);
  const remainder = scaled % denominator;
  const rounded = scaled / denominator + (remainder * 2n >= denominator ? 1n : 0n);
  const minor = Number(numerator < 0n ? -rounded : rounded);
  if (!Number.isSafeInteger(minor)) throw new MoneyError("Amount out of safe integer range.");
  return formatAmount(minor, decimalPlaces).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
}

export function parseCalculatedAmount(input: string, decimalPlaces: number): number {
  return parseAmount(resolveNumericInput(input, decimalPlaces), decimalPlaces);
}
