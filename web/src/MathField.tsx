import { useId, useState, type InputHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { LuCalculator } from "react-icons/lu";
import { Modal } from "./Modal.tsx";
import { parseAmount } from "../../src/domain/money.ts";
import { resolveNumericInput } from "./mathExpression.ts";

const keys = [
  ["C", "Clear"], ["(", "Open parenthesis"], [")", "Close parenthesis"], ["⌫", "Backspace"],
  ["7"], ["8"], ["9"], ["÷", "Divide"],
  ["4"], ["5"], ["6"], ["×", "Multiply"],
  ["1"], ["2"], ["3"], ["−", "Subtract"],
  ["0"], [".", "Decimal point"], ["%", "Percent (divide by 100)"], ["+", "Add"],
];

type MathFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "onBlur" | "type" | "readOnly"> & {
  value: string;
  onChange: (value: string) => void;
  decimalPlaces?: number | null;
};

export function MathField({ value, onChange, decimalPlaces, ...props }: MathFieldProps) {
  const errorId = useId();
  const [fieldError, setFieldError] = useState<{ value: string; message: string } | null>(null);
  const [calculator, setCalculator] = useState<{ open: boolean; expression: string } | null>(null);
  const error = fieldError?.value === value ? fieldError.message : "";

  function resolveOnBlur() {
    try {
      const result = resolveNumericInput(value, decimalPlaces);
      if (result !== value) onChange(result);
      setFieldError(null);
    } catch (err) {
      setFieldError({ value, message: (err as Error).message });
    }
  }

  return (
    <span className="math-field">
      <input
        {...props}
        type="text"
        inputMode="decimal"
        value={value}
        aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={error ? [props["aria-describedby"], errorId].filter(Boolean).join(" ") : props["aria-describedby"]}
        onChange={(event) => {
          setFieldError(null);
          onChange(event.target.value);
        }}
        onBlur={resolveOnBlur}
      />
      <button
        className="math-field-trigger"
        type="button"
        aria-label="Open calculator"
        aria-haspopup="dialog"
        title="Open calculator"
        disabled={props.disabled}
        onClick={() => setCalculator({ open: true, expression: value.trim() })}
      >
        <LuCalculator size={18} aria-hidden="true" />
      </button>
      {error && <span id={errorId} className="math-field-error" role="status">{error}</span>}
      {calculator && createPortal(
        <Modal
          open={calculator.open}
          title="Calculator"
          className="math-calculator"
          onClose={() => setCalculator({ ...calculator, open: false })}
        >
          <Calculator
            initial={calculator.expression}
            decimalPlaces={decimalPlaces}
            onApply={(result) => {
              setFieldError(null);
              onChange(result);
              setCalculator({ ...calculator, open: false });
            }}
          />
        </Modal>,
        document.body,
      )}
    </span>
  );
}

function Calculator({ initial, decimalPlaces, onApply }: {
  initial: string;
  decimalPlaces?: number | null;
  onApply: (result: string) => void;
}) {
  const [expression, setExpression] = useState(initial);
  const [showError, setShowError] = useState(false);
  let result = "";
  let error = "";
  if (expression.trim()) {
    try {
      const resolved = resolveNumericInput(expression.trim(), decimalPlaces);
      if (decimalPlaces != null) parseAmount(resolved, decimalPlaces);
      result = resolved;
    } catch (err) {
      error = (err as Error).message;
    }
  }

  function update(next: string) {
    setShowError(false);
    setExpression(next);
  }

  function apply() {
    if (result) onApply(result);
    else setShowError(true);
  }

  return (
    <div className="math-calculator-body">
      <p className="muted">You can also type a calculation like <code>18.58 * 2</code> in the original field. It resolves when you leave the field.</p>
      <input
        aria-label="Calculation"
        inputMode="none"
        autoComplete="off"
        spellCheck={false}
        value={expression}
        onChange={(event) => update(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            apply();
          }
        }}
      />
      <output className="math-calculator-result">{result ? `= ${result}` : showError ? error : ""}</output>
      <div className="math-calculator-keys">
        {keys.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className="secondary"
            aria-label={label}
            onClick={() => update(key === "C" ? "" : key === "⌫" ? expression.slice(0, -1) : expression + key)}
          >{key}</button>
        ))}
      </div>
      <button type="button" disabled={!expression.trim()} onClick={apply}>Use result</button>
    </div>
  );
}
