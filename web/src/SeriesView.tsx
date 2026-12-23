/**
 * Every bill in a repeating series, oldest first.
 *
 * A series is the first bill (the template) plus ordinary expenses that point
 * at it. There is no bundle table. This view exists so that relationship is
 * visible, and so deleting the first bill versus a later one is not a surprise.
 *
 * Shared by the logged-in page (mirror) and the guest page (network).
 */
import type { ReactNode } from "react";
import { Breadcrumbs, type Crumb } from "./Breadcrumbs.tsx";
import { ExpenseList, type PersonLookup } from "./ExpenseList.tsx";
import { isBehind, repeatLabel, type RepeatInterval } from "../../src/domain/recurring.ts";
import type { ExpenseSummary } from "./api.ts";
import { HelpTip } from "./HelpTip.tsx";

export type SeriesStoppedReason = "deleted" | "ended" | null;

export function SeriesView({
  title,
  interval,
  nextRepeat,
  stoppedReason,
  bills,
  currentUserId,
  nameOf,
  trail,
  personLinks = true,
  stop,
}: {
  title: string;
  interval: RepeatInterval | null;
  nextRepeat: string | null;
  stoppedReason: SeriesStoppedReason;
  bills: ExpenseSummary[];
  currentUserId: string;
  nameOf: PersonLookup;
  trail: Crumb[];
  personLinks?: boolean;
  stop?: ReactNode;
}) {
  const behind = nextRepeat ? isBehind(nextRepeat) : false;
  const upcomingDate = nextRepeat?.slice(0, 10);
  const upcomingAlready = Boolean(
    upcomingDate &&
      bills.some((b) => !b.deleted_at && b.date.slice(0, 10) === upcomingDate),
  );
  const showUpcoming = !stoppedReason && upcomingDate && !upcomingAlready;

  return (
    <>
      <Breadcrumbs trail={trail} />

      <div className="page-head">
        <div>
          <h1>{title}</h1>
          <p className="muted" style={{ margin: 0 }}>
            {interval ? `${repeatLabel(interval)} series` : "Recurring series"}{" "}
            <HelpTip label="About this series">
              {stoppedReason === "deleted" ? (
                <>The first expense was deleted, so the series stopped. Existing expenses stay.</>
              ) : stoppedReason === "ended" ? (
                <>
                  No more expenses will be created. Existing expenses stay. Resuming starts a new
                  schedule from today.
                </>
              ) : (
                <>
                  Deleting the first expense stops the series. Deleting a later expense leaves
                  the schedule in place.
                </>
              )}
            </HelpTip>
          </p>
        </div>
        {stop && <div className="page-actions">{stop}</div>}
      </div>

      {stoppedReason ? <div className="notice">This series has stopped.</div> : null}

      <h2>Expenses</h2>
      <ExpenseList
        expenses={bills}
        currentUserId={currentUserId}
        nameOf={nameOf}
        personLinks={personLinks}
        empty="No expenses in this series."
        after={
          showUpcoming ? (
            <div className="list-item">
              <div className="list-item-body">
                <div className="list-item-title">Coming</div>
                <div className="muted">
                  {upcomingDate} · {behind ? "will be created soon" : "next"}
                </div>
              </div>
            </div>
          ) : null
        }
      />
    </>
  );
}
