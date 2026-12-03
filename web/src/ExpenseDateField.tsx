import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import { localToday, shiftExpenseDate } from "./expenseDate.ts";
import { Modal } from "./Modal.tsx";

const monthNames = Array.from({ length: 12 }, (_, month) =>
  new Date(2024, month, 1).toLocaleDateString(undefined, { month: "long" }),
);
const weekDays = Array.from({ length: 7 }, (_, day) => new Date(2024, 0, day + 7));
const dayLabel: Intl.DateTimeFormatOptions = {
  weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
};

export function ExpenseDateField({ value, onChange }: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [choosing, setChoosing] = useState(false);
  const today = localToday();
  const label = value
    ? new Date(`${value}T12:00:00`).toLocaleDateString(undefined, {
        weekday: "short", year: "numeric", month: "short", day: "numeric",
      })
    : "Choose a date";

  return (
    <div className="expense-date stack-tight" role="group" aria-label="Expense date">
      <div className="expense-date-heading">
        <span className="expense-date-label">Date</span>
        <time dateTime={value || undefined} className="split-hint" aria-live="polite">{label}</time>
      </div>
      <div className="expense-date-buttons">
        <button type="button" className="secondary inline" aria-pressed={value === today} onClick={() => onChange(localToday())}>
          Today
        </button>
        <button type="button" className="secondary inline" aria-label="Previous day" onClick={() => onChange(shiftExpenseDate(value, -1))}>−</button>
        <button type="button" className="secondary inline" aria-label="Next day" onClick={() => onChange(shiftExpenseDate(value, 1))}>+</button>
        <button type="button" className="secondary inline" aria-haspopup="dialog" onClick={(event) => {
          event.currentTarget.focus();
          setChoosing(true);
        }}>Choose date</button>
      </div>
      <Modal open={choosing} title="Choose expense date" className="date-picker" onClose={() => setChoosing(false)}>
        <ExpenseCalendar value={value || today} today={today} onSelect={(date) => {
          onChange(date);
          setChoosing(false);
        }} />
      </Modal>
    </div>
  );
}

function ExpenseCalendar({ value, today, onSelect }: {
  value: string;
  today: string;
  onSelect: (date: string) => void;
}) {
  const [focusedDate, setFocusedDate] = useState(value);
  const [yearInput, setYearInput] = useState(value.slice(0, 4));
  const focusedDay = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef(false);
  const monthPrefix = focusedDate.slice(0, 7);
  const first = new Date(`${monthPrefix}-01T12:00:00Z`);
  const year = first.getUTCFullYear();
  const month = first.getUTCMonth();
  const offset = first.getUTCDay();
  const last = new Date(first);
  last.setUTCMonth(month + 1, 0);
  const days = last.getUTCDate();

  useLayoutEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    focusedDay.current?.focus();
  }, [focusedDate]);

  function showMonth(nextYear: number, nextMonth: number) {
    const next = new Date(first);
    next.setUTCFullYear(nextYear, nextMonth, 1);
    if (next.getUTCFullYear() < 1 || next.getUTCFullYear() > 9999) return;
    const date = next.toISOString().slice(0, 10);
    setFocusedDate(date);
    setYearInput(date.slice(0, 4));
  }

  function moveDay(event: KeyboardEvent<HTMLButtonElement>, day: number) {
    const dayOfWeek = (offset + day - 1) % 7;
    const steps = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -dayOfWeek,
      End: 6 - dayOfWeek,
    };
    const step = steps[event.key as keyof typeof steps];
    if (typeof step !== "number") return;
    event.preventDefault();
    const date = shiftExpenseDate(focusedDate, step);
    if (date === focusedDate) return;
    moveFocus.current = true;
    setFocusedDate(date);
    setYearInput(date.slice(0, 4));
  }

  return (
    <div className="stack-tight">
      <div className="date-picker-navigation">
        <button type="button" className="secondary inline" aria-label="Previous month"
          disabled={year === 1 && month === 0} onClick={() => showMonth(year, month - 1)}>
          <LuChevronLeft aria-hidden="true" />
        </button>
        <select aria-label="Month" value={month} onChange={(event) => showMonth(year, Number(event.target.value))}>
          {monthNames.map((name, index) => <option key={name} value={index}>{name}</option>)}
        </select>
        <input
          type="text"
          inputMode="numeric"
          aria-label="Year"
          value={yearInput}
          maxLength={4}
          onChange={(event) => {
            const text = event.target.value;
            if (!/^\d{0,4}$/.test(text)) return;
            if (text.length === 4 && Number(text) > 0) showMonth(Number(text), month);
            else setYearInput(text);
          }}
          onBlur={() => setYearInput(focusedDate.slice(0, 4))}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            if (Number(yearInput) > 0) showMonth(Number(yearInput), month);
          }}
        />
        <button type="button" className="secondary inline" aria-label="Next month"
          disabled={year === 9999 && month === 11} onClick={() => showMonth(year, month + 1)}>
          <LuChevronRight aria-hidden="true" />
        </button>
      </div>
      <table className="date-picker-days" aria-label={`${monthNames[month]} ${year}`}>
        <thead><tr>{weekDays.map((day) => (
          <th key={day.getDay()} scope="col" aria-label={day.toLocaleDateString(undefined, { weekday: "long" })}>
            {day.toLocaleDateString(undefined, { weekday: "short" })}
          </th>
        ))}</tr></thead>
        <tbody>
          {Array.from({ length: Math.ceil((offset + days) / 7) }, (_, week) => (
            <tr key={week}>
              {Array.from({ length: 7 }, (_, column) => {
                const day = week * 7 + column - offset + 1;
                if (day < 1 || day > days) return <td key={column} />;
                const date = `${monthPrefix}-${String(day).padStart(2, "0")}`;
                return (
                  <td key={column}>
                    <button
                      type="button"
                      className="secondary inline"
                      aria-label={new Date(`${date}T12:00:00Z`).toLocaleDateString(undefined, dayLabel)}
                      aria-pressed={date === value}
                      aria-current={date === today ? "date" : undefined}
                      ref={date === focusedDate ? focusedDay : undefined}
                      tabIndex={date === focusedDate ? 0 : -1}
                      onKeyDown={(event) => moveDay(event, day)}
                      onClick={() => onSelect(date)}
                    >{day}</button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
