/**
 * The add-expense form.
 *
 * One form for every way of adding an expense (a group, a friend, or neither),
 * because the alternative was three forms drifting apart. What varies is the
 * pool of people it offers and whether the group is fixed; both are props.
 *
 * New expenses start with four shortcuts that set both the payer and the split.
 * The full payer and split editors are available in advanced mode; edits open
 * there so the stored split is preserved.
 *
 * It owns the expense's own fields: category, description, amount, currency,
 * date, notes, and who paid. How the cost is divided belongs to SplitEditor,
 * which handles all six split types and previews the result using the server's
 * own split engine. Who is on it belongs to PeoplePicker.
 *
 * Amounts are parsed against the SELECTED currency's decimal places, not a
 * hardcoded 2. Typing 1000 with JPY selected means one thousand yen.
 *
 * In itemized mode the split uses the total of the lines, tax and tip.
 */
import { useEffect, useLayoutEffect, useMemo, useState, type FormEvent } from "react";
import { LuArrowDownLeft, LuArrowUpRight, LuUsersRound } from "react-icons/lu";
import { formatMoney, type ExpenseInput, type Group, type RepeatInterval } from "./api.ts";
import { REPEAT_INTERVALS, repeatLabel } from "../../src/domain/recurring.ts";
import { useCurrencies, useParseMoney } from "./money.tsx";
import { CurrencySelect } from "./CurrencySelect.tsx";
import { CategoryButton, DEFAULT_CATEGORY_ID, useCategories } from "./categories.tsx";
import { PeoplePicker, type Person } from "./PeoplePicker.tsx";
import { PaidByField, type Payment } from "./PaidBy.tsx";
import { SPLIT_MODES, SplitEditor, buildSplit, itemizedTotal, useSplitDraft, type SplitDraftInit } from "./SplitEditor.tsx";
import { ExpenseDateField } from "./ExpenseDateField.tsx";
import { localToday } from "./expenseDate.ts";
import { HelpTip } from "./HelpTip.tsx";
import { EXPENSE_PRESETS, expensePreset, type ExpensePreset } from "./expensePresets.ts";
import { useCategoryKeywords } from "./CategoryKeywordsProvider.tsx";
import { matchCategoryKeyword } from "../../src/domain/category-keywords.ts";
import { MathField } from "./MathField.tsx";
import { GroupSelect } from "./GroupSelect.tsx";

/** Kept as the old name so SettleUpForm and friends need no churn. */
export type Payer = Person;
export type { Person };

function ExpensePresetIcon({ preset }: { preset: ExpensePreset }) {
  const shared = preset === "i-paid" || preset === "they-paid";
  // Repayment direction, from the current user's perspective.
  const incoming = preset === "they-owe" || preset === "i-paid";
  const Arrow = incoming ? LuArrowDownLeft : LuArrowUpRight;
  return (
    <span className="expense-choice-icon" aria-hidden="true">
      {shared && <LuUsersRound size={18} />}
      <Arrow className={incoming ? "positive" : "negative"} size={shared ? 12 : 18} />
    </span>
  );
}

/**
 * A placeholder in the selected currency's own precision.
 *
 * Typing "30.00" with JPY selected is rejected; correctly, since yen has no
 * subunit, so the hint must not suggest it in the first place.
 */
function amountPlaceholder(decimals: number | null): string {
  if (decimals === null) return "30";
  return decimals === 0 ? "3000" : `30.${"0".repeat(decimals)}`;
}

export interface ExpenseFormInit {
  description: string;
  details?: string | null;
  /** Raw text, in `defaultCurrency`'s own precision; same convention as the amount box. */
  amount: string;
  date: string;
  categoryId: number;
  payment: Payment;
  split: SplitDraftInit;
  /** Null means "does not repeat". Only meaningful with `allowRepeat`. */
  repeatInterval?: RepeatInterval | null;
}

export type ExpenseDraftStatus = "clean" | "dirty" | "saving";

export function ExpenseForm({
  candidates,
  initialParticipantIds,
  defaultCurrency,
  currentUserId,
  groups,
  groupId,
  onGroupChange,
  onSubmit,
  onCancel,
  onDraftStatusChange,
  submitLabel = "Add expense",
  className = "card stack",
  initial,
  allowRepeat = false,
}: {
  /** Everyone selectable: your friends, or the members of the chosen group. */
  candidates: Person[];
  initialParticipantIds: string[];
  defaultCurrency: string;
  currentUserId: string;
  /** Omit to hide the group selector (the friend screen has no use for it). */
  groups?: Group[];
  groupId: string | null;
  onGroupChange?: (groupId: string | null) => void;
  onSubmit: (input: ExpenseInput) => Promise<void>;
  /** Shown next to Save. Closing without this is the ✕ / Escape path. */
  onCancel?: () => void;
  onDraftStatusChange: (status: ExpenseDraftStatus) => void;
  submitLabel?: string;
  /** Pass "stack" inside a Modal (the dialog already draws the surround). */
  className?: string;
  /** Reopens an existing expense instead of starting a blank one. */
  initial?: ExpenseFormInit;
  /**
   * Shows the repeat control. Off by default, and deliberately off in the guest
   * shell: generating occurrences is a server job, and a series a guest started
   * would be one the owner cannot see or stop (docs/PARITY.md slice 2). When this
   * is off the form sends NO `repeatInterval` at all, which the server reads as
   * "leave the schedule alone" - so a guest editing a bill cannot end a series.
   */
  allowRepeat?: boolean;
}) {
  const { decimalsFor } = useCurrencies();
  const parseInCurrency = useParseMoney();

  const [description, setDescription] = useState(initial?.description ?? "");
  const [amount, setAmount] = useState(initial?.amount ?? "");
  const [currency, setCurrency] = useState(defaultCurrency);
  const [initialDate] = useState(initial?.date ?? localToday);
  const [date, setDate] = useState(initialDate);
  const [originalGroupId, setOriginalGroupId] = useState<string | null>();
  const categories = useCategories();
  const { settings: categoryKeywords } = useCategoryKeywords();
  const [manualCategoryId, setManualCategoryId] = useState<number | null>(initial?.categoryId ?? null);
  const categoryMatch = manualCategoryId === null && categoryKeywords
    ? matchCategoryKeyword(description, categoryKeywords) : null;
  const categoryId = manualCategoryId ?? categoryMatch?.categoryId ?? DEFAULT_CATEGORY_ID;
  const categoryName = categories.find((category) => category.id === categoryId)?.name;
  const [notes, setNotes] = useState(initial?.details ?? "");
  const [showNotes, setShowNotes] = useState(Boolean(initial?.details));
  const [participantIds, setParticipantIds] = useState<string[]>(initialParticipantIds);
  const [payment, setPayment] = useState<Payment>(
    initial?.payment ?? { kind: "single", payerId: currentUserId },
  );
  const [repeatInterval, setRepeatInterval] = useState<RepeatInterval | null>(
    initial?.repeatInterval ?? null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const draft = useSplitDraft(initial?.split);
  // Edits retain the stored split, including multiple payers and itemized bills.
  const [splitChoice, setSplitChoice] = useState<ExpensePreset | "advanced">(
    initial ? "advanced" : "i-paid",
  );
  const [otherPayerId, setOtherPayerId] = useState("");
  const [basicChoice, setBasicChoice] = useState<ExpensePreset>("i-paid");

  // Compare raw values so partially typed amounts and splits count as drafts.
  const splitState = JSON.stringify([
    splitChoice, otherPayerId, payment, draft.mode, draft.values, draft.items, draft.tax, draft.tip,
  ]);
  const [initialSplitState] = useState(splitState);
  const dirty =
    description !== (initial?.description ?? "") ||
    amount !== (initial?.amount ?? "") ||
    notes !== (initial?.details ?? "") ||
    currency !== defaultCurrency ||
    date !== initialDate ||
    manualCategoryId !== (initial?.categoryId ?? null) ||
    repeatInterval !== (initial?.repeatInterval ?? null) ||
    (originalGroupId !== undefined && groupId !== originalGroupId) ||
    participantIds.join(",") !== initialParticipantIds.join(",") ||
    splitState !== initialSplitState;
  const status: ExpenseDraftStatus = busy ? "saving" : dirty ? "dirty" : "clean";
  useLayoutEffect(() => onDraftStatusChange(status), [onDraftStatusChange, status]);

  function changeGroup(next: string | null) {
    setOriginalGroupId((original) => original === undefined ? groupId : original);
    onGroupChange?.(next);
  }

  const byId = useMemo(() => new Map(candidates.map((p) => [p.id, p])), [candidates]);
  // Participants in the picker's order, minus anyone the pool no longer offers
  // (switching to a group drops the friends who are not in it).
  const people = participantIds
    .map((id) => byId.get(id))
    .filter((p): p is Person => p !== undefined);

  const others = people.filter((person) => person.id !== currentUserId);
  const includesYou = people.some((person) => person.id === currentUserId);
  const selectedOtherPayer = others.some((person) => person.id === otherPayerId)
    ? otherPayerId
    : others[0]?.id ?? "";
  const simple = splitChoice !== "advanced";
  const preset = simple
    ? expensePreset(splitChoice, participantIds, currentUserId, selectedOtherPayer)
    : null;
  const activeDraft = preset ? { ...draft, ...preset.split } : draft;
  const activePayment = preset?.payment ?? payment;
  const needsOtherPayer = splitChoice === "i-owe" || splitChoice === "they-paid";
  const splitMode = simple ? undefined : SPLIT_MODES.find((mode) => mode.id === draft.mode);

  function openAdvanced() {
    if (preset) {
      draft.setMode(preset.split.mode);
      draft.setAllValues(preset.split.values);
      setPayment(preset.payment.kind === "single" && !preset.payment.payerId
        ? { kind: "single", payerId: currentUserId }
        : preset.payment);
    }
    setSplitChoice("advanced");
  }

  function selectPreset(next: ExpensePreset) {
    if (activeDraft.mode === "itemized") {
      setAmount(formatMoney(costMinor, decimals ?? 2) ?? "");
    }
    setSplitChoice(next);
    setBasicChoice(next);
  }

  const decimals = decimalsFor(currency);
  const itemizing = activeDraft.mode === "itemized";

  // The preview needs the amount as minor units on every keystroke, including
  // the keystrokes where it is not a valid amount yet ("12."). Zero means "no
  // total to divide", which the editor renders as an empty preview rather than
  // an error; the real parse happens on submit and reports properly there.
  let costMinor = 0;
  if (itemizing) {
    costMinor = itemizedTotal(draft, currency, parseInCurrency);
  } else {
    try {
      costMinor = amount.trim() === "" ? 0 : parseInCurrency(amount, currency);
    } catch {
      costMinor = 0;
    }
  }

  useEffect(() => setCurrency(defaultCurrency), [defaultCurrency]);

  // The candidate pool changed under us (a different group, or a friend list
  // that has just loaded. Reset to whatever the caller says belongs on the
  // expense now rather than leaving half a stale selection behind.
  useEffect(() => {
    setParticipantIds(initialParticipantIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the ids, not the array identity
  }, [initialParticipantIds.join(",")]);

  useEffect(() => {
    draft.syncParticipants(participantIds);
    setPayment((current) => {
      if (current.kind !== "single") return current;
      // The payer left the expense: fall back to you, or to whoever is left.
      if (participantIds.includes(current.payerId)) return current;
      const fallback = participantIds.includes(currentUserId)
        ? currentUserId
        : participantIds[0];
      return fallback === undefined ? current : { kind: "single", payerId: fallback };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setters are stable
  }, [participantIds.join(","), currentUserId]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (people.length === 0) return setError("Add at least one person to this expense");
    if (simple && others.length === 0) return setError("Add someone to share this expense with");

    let cost: number;
    if (itemizing) {
      cost = costMinor;
    } else {
      try {
        cost = parseInCurrency(amount, currency);
      } catch (err) {
        return setError(err instanceof Error ? err.message : "Invalid amount");
      }
    }

    if (!date) return setError("Choose a date for this expense");

    if (cost <= 0) return setError("Amount must be greater than zero");

    // Everything about how the cost divides comes from the split draft. Building
    // it can fail on unparseable input; the arithmetic itself is checked by the
    // server, which is the only place that decides whether a split is valid.
    let split: ReturnType<typeof buildSplit>;
    try {
      split = buildSplit(activeDraft, participantIds, cost, activePayment, currency, parseInCurrency);
    } catch (err) {
      return setError(err instanceof Error ? err.message : "Invalid split");
    }

    const initialRepeat = initial?.repeatInterval ?? null;
    const repeatTouched = (repeatInterval ?? null) !== initialRepeat;

    setBusy(true);
    try {
      await onSubmit({
        description: description.trim(),
        ...(notes.trim() ? { details: notes.trim() } : {}),
        costMinor: cost,
        currencyCode: currency,
        date,
        categoryId,
        // THREE-STATE, and sending the current interval is a *set* which
        // recomputes next_repeat. Absent leaves the schedule; only include it
        // when this is a create, or the user actually changed the control.
        ...(allowRepeat && (initial === undefined || repeatTouched)
          ? { repeatInterval }
          : {}),
        ...split,
      });
      setDescription("");
      setAmount("");
      setNotes("");
      setShowNotes(false);
      setManualCategoryId(null);
      setRepeatInterval(null);
      draft.reset();
      setSplitChoice("i-paid");
      setBasicChoice("i-paid");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add expense");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={className}>
      {error && <p className="error">{error}</p>}

      <div>
        <label htmlFor="expense-people">{includesYou ? "With you and" : "Participants"}</label>
        <PeoplePicker
          id="expense-people"
          candidates={candidates}
          selectedIds={participantIds}
          onChange={setParticipantIds}
          lockedId={includesYou ? currentUserId : undefined}
        />
      </div>

      <div className="expense-headline">
        <CategoryButton categories={categories} value={categoryId} onChange={setManualCategoryId} />
        <div className="stack" style={{ flex: 1, gap: "0.5rem" }}>
          <div>
            <label htmlFor="description">Description</label>
            <input
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Dinner"
              autoFocus
              required
            />
            {categoryMatch && categoryName && <small className="category-match muted" role="status">{categoryName} · matched “{categoryMatch.keyword}”</small>}
            {!initial && manualCategoryId !== null && categoryKeywords?.enabled && <button type="button" className="link" onClick={() => setManualCategoryId(null)}>Use automatic category</button>}
          </div>

          <div className={itemizing ? undefined : "form-grid"}>
            {!itemizing && (
              <div>
                <label htmlFor="amount">Amount</label>
                <MathField
                  id="amount"
                  value={amount}
                  onChange={setAmount}
                  decimalPlaces={decimals}
                  placeholder={amountPlaceholder(decimals)}
                  required
                />
              </div>
            )}
            <div>
              <label htmlFor="currency">Currency</label>
              <CurrencySelect id="currency" value={currency} onChange={setCurrency} />
            </div>
          </div>
        </div>
      </div>

      <section className="stack expense-split-section" aria-label="Expense split">
        <div className="expense-split-heading">
          <span className="with-help">
            Split
            {splitMode && <HelpTip label={`About ${splitMode.label}`}>{splitMode.hint}</HelpTip>}
          </span>
          <button type="button" className="link" onClick={simple ? openAdvanced : () => selectPreset(basicChoice)}>
            {simple ? "Advanced split mode" : "Basic split mode"}
          </button>
        </div>
        {simple && (
          <fieldset className="expense-choices" aria-label="How should this expense work?">
            <div className="expense-choice-grid">
              {EXPENSE_PRESETS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`expense-choice${splitChoice === option.id ? " is-active" : ""}`}
                  aria-pressed={splitChoice === option.id}
                  onClick={() => selectPreset(option.id)}
                >
                  <ExpensePresetIcon preset={option.id} />
                  {option.label}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {simple && others.length === 0 && <p className="split-hint">Add someone to split this expense.</p>}
        {simple && others.length > 1 && needsOtherPayer && (
          <div>
            <label htmlFor="expense-other-payer">Who paid?</label>
            <select id="expense-other-payer" value={selectedOtherPayer} onChange={(e) => setOtherPayerId(e.target.value)}>
              {others.map((person) => <option key={person.id} value={person.id}>{person.label}</option>)}
            </select>
          </div>
        )}
        {splitChoice === "they-owe" && others.length > 1 && <p className="split-hint">The others split the full amount equally.</p>}

        {!simple && (
          <div id="expense-advanced" className="stack">
            <div>
              <PaidByField
                people={people}
                payment={payment}
                onChange={setPayment}
                costMinor={costMinor}
                currency={currency}
                parseInCurrency={parseInCurrency}
              />
            </div>
            <SplitEditor people={people} draft={draft} costMinor={costMinor} currency={currency} payment={payment} />
          </div>
        )}
      </section>

      <ExpenseDateField value={date} onChange={setDate} />

      <details className="expense-more-options" open={initial?.repeatInterval || initial?.details ? true : undefined}>
        <summary>More options</summary>
        <div className="stack">
          {allowRepeat && (
            <div>
              <div className="label-with-help">
                <label htmlFor="repeat">Repeat</label>
                {repeatInterval && (
                  <HelpTip label="About repeating">
                    This expense stays as it is. A copy is created{" "}
                    {repeatLabel(repeatInterval).toLowerCase()}, starting one interval after{" "}
                    {date || "its date"}, and each copy is an ordinary expense you can edit or delete
                    on its own.
                  </HelpTip>
                )}
              </div>
              <select
                id="repeat"
                value={repeatInterval ?? ""}
                onChange={(e) =>
                  setRepeatInterval(e.target.value === "" ? null : (e.target.value as RepeatInterval))
                }
              >
                <option value="">Does not repeat</option>
                {REPEAT_INTERVALS.map((interval) => (
                  <option key={interval} value={interval}>
                    {repeatLabel(interval)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Notes only. There is no image upload in this app and there will not be
              one without an explicit decision. See CLAUDE.md. */}
          <div>
            {showNotes || notes ? (
              <>
                <label htmlFor="notes">Notes</label>
                <textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  maxLength={5000}
                  placeholder="Anything worth remembering about this one"
                />
              </>
            ) : (
              <button type="button" className="link" onClick={() => setShowNotes(true)}>
                + Add notes
              </button>
            )}
          </div>
        </div>
      </details>

      {groups && (
        <div>
          <label htmlFor="expense-group">Group</label>
          <GroupSelect id="expense-group" groups={groups} value={groupId} onChange={onGroupChange && changeGroup} />
        </div>
      )}

      <div className="expense-form-actions">
        {onCancel && (
          <button type="button" className="secondary inline" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        )}
        <button type="submit" disabled={busy || people.length === 0 || (simple && others.length === 0)} className="inline">
          {busy ? (initial ? "Saving…" : "Adding…") : submitLabel}
        </button>
      </div>
    </form>
  );
}
