/**
 * Public changelog. Hardcoded on purpose: this is a list of what shipped,
 * not a feed generated from git. Prepend a new ENTRIES object when something
 * user-visible lands, and bump `APP_VERSION` / `package.json` to match.
 */
type Entry = {
  /** Semver, newest first. The latest entry should match `APP_VERSION`. */
  version: string;
  /** Display date, already formatted. */
  date: string;
  intro?: string;
  items: string[];
};

const ENTRIES: Entry[] = [
  {
    version: "0.2.8",
    date: "19 December 2026",
    items: [
      "Stay logged in for 180 days of inactivity, with automatic renewal when you open or use SplitSmart.",
      "Sync retries no longer display stale errors after you log in again. Unsynced changes stay on your device until they can sync.",
    ],
  },
  {
    version: "0.2.7",
    date: "30 November 2026",
    items: [
      "Type calculations directly into number fields or use the calculator keypad. Expressions resolve when you leave the field, and money amounts round to the selected currency’s precision.",
      "The expense group picker searches by name as you type, and the split shortcuts use icons to show who owes whom and which options split equally.",
      "Categories have colored icons. Starter keywords such as dinner and pizza choose a category automatically, and Settings lets you save custom rules and review suggestions and conflicts from your expense history.",
      "The expense form includes your share without a separate You chip. Bulk add is under More options, and the Dashboard, breadcrumbs, Settings, and CSV review show less repeated information.",
    ],
  },
  {
    version: "0.2.6",
    date: "21 November 2026",
    items: [
      "CSV downloads match the filtered expense list in the same order. Group downloads include bills paid and shared entirely by other group members.",
      "Signed-in and guest CSV downloads include the full matching history, even above 20,000 expenses. Devices with older offline copies recover missing bills on their next sync.",
    ],
  },
  {
    version: "0.2.5",
    date: "29 September 2026",
    items: [
      "Bulk-add LLM prompts explain expense sharing and include only the selected people, group, and currency. Short IDs keep the prompt compact and resolve to the correct people and group during CSV review.",
      "Switching the bulk-add group selects its members and default currency.",
    ],
  },
  {
    version: "0.2.4",
    date: "29 September 2026",
    items: [
      "Bulk add expenses from CSV, with a copyable LLM prompt and an editable review table before saving. Available on group and friend pages and inside the Expense dialog.",
      "Four shortcuts for common expense splits, with advanced splits available when needed. Quickly choose today or step the expense date forward and back.",
      "Keep selected groups out of dashboard and friend headline totals while retaining their full balances and expense history.",
      "Fix loading and group creation on existing databases by applying the missing group-settings migration without resetting data.",
      "Failed syncs show an error and retry action instead of claiming to be synced or leaving an endless loading screen.",
    ],
  },
  {
    version: "0.2.3",
    date: "26 August 2026",
    items: [
      "Hide a friend from the sidebar.",
      "You can now email the guest link to a friend. Max 3 a day.",
      "Filter expenses by currency and who paid.",
      "Claiming a guest link lands on a proper success screen.",
      "Can now edit email addresses.",
      "Install the app: a guided page, linked from the sidebar, that walks through adding SplitSmart to your home screen on iOS, Android and desktop, with a one-click install where the browser supports it.",
    ],
  },
  {
    version: "0.2.1",
    date: "25 August 2026",
    items: [
      "Fixes a bunch of UX issues around groups and friend pages.",
      "Anyone in a group can edit any expense in it, including through a guest link.",
    ],
  },
  {
    version: "0.2.0",
    date: "24 August 2026",
    intro: "The actual first usable version.",
    items: [
      "Email verification flow",
      "Forgot password flow",
      "Splitwise import ensures parity with splitwise.",
      "Repeating Splitwise can be resumed.",
      "Convert a mixed-currency friend or group balance into the default currency.",
      "More fun avatars",
      "Daily SQLite backups to S3.",
      "Dropped the Splitwise-compatible API. /api/v1 is the API.",
    ],
  },
  {
    version: "0.1.0",
    date: "18 August 2026",
    intro: "What I hoped was the first usable version",
    items: [
      "Friends, groups, and expenses.",
      "Six split types.",
      "Settle up, with suggested simplifications and auto estimated conversions.",
      "Comments on a expense. Edit, delete, or restore one and a note shows up saying what changed.",
      "Recurring expenses.",
      "Search, filters, CSV of whatever you're looking at.",
      "Guest accounts, accessible with expiring links.",
      "Guest account claiming.",
      "Offline mode for real accounts, with local database and syncing.",
      "PWA installable on Android and iOS.",
      "Import from Splitwise. API key is not saved.",
      "A basic JSON API.",
    ],
  },
];

export function Changelog() {
  return (
    <article className="mkt-prose">
      <h1>Changelog</h1>
      {ENTRIES.map((entry) => (
        <section key={entry.version} className="mkt-changelog-entry">
          <h2>
            {entry.version}{" "}
            <span className="mkt-changelog-date">{entry.date}</span>
          </h2>
          {entry.intro ? <p>{entry.intro}</p> : null}
          <ul>
            {entry.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
    </article>
  );
}
