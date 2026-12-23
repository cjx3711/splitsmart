# SplitSmart glossary

Use these terms across the app, guest view, website, emails, and documentation. Match existing labels in headings, controls, help text, errors, and accessibility text. Use sentence case for labels and normal lowercase in prose.

## Product and people

| Term | Meaning and usage |
| --- | --- |
| **SplitSmart** | The product name, with both S's capitalized and no space. **Splitwise** is the separate service used for comparison and import. |
| **Account** | A SplitSmart identity that can log in. Use **Create account**, **Log in**, **Log out**, **Confirm email address**, and **Reset password** for the corresponding actions. |
| **Friend** | Someone listed under **Friends**, either added directly or connected through a shared group or expense. A **member** belongs to a group. A **participant** is included on an expense. Use the term that matches the relationship being discussed. |
| **Placeholder person** | An identity created for someone without a SplitSmart account. Use **No account** for the badge next to their name. The internal flag is `is_ghost`. |
| **Guest** | Someone currently using a **guest link**. Use **Guest** in the guest view header. A guest link grants scoped access to a group or a friend's shared expenses. Use **Create link**, **Copy link**, **Replace link**, and **Turn off link** in the UI. Use **Revoke token** for the separate API token action. |
| **Claim your history** | The guest action that brings a placeholder person's expenses and memberships into their account. Use **History claimed** for success. **Merge** combines duplicate people. **Transfer expenses** moves selected expense history between people. |

## Expenses and balances

| Term | Meaning and usage |
| --- | --- |
| **Expense** | A recorded cost. Use **＋ Expense**, **New expense**, **Add expense**, and **Edit expense**. A physical bill, receipt, or statement can be a source for an expense. |
| **Payment** | A recorded amount from one person to another. Use **＋ Payment** and **New payment**. The form records a payment and shows the direction in the submit button. **Suggested payments** are proposals based on balances. **Settle up** is a verb for clearing what people owe. |
| **Paid by**, **Paid to**, **Split** | **Paid by** identifies who put money in, **Paid to** identifies the recipient of a payment, and the **split** determines who owes each share of an expense. Use the editor labels **Equally**, **Exact amounts**, **Percentages**, **Shares**, **Adjustment**, and **Itemized**. |
| **Recurring expense** and **recurring series** | An individual repeating expense belongs to a **recurring series**. The **first expense** controls the schedule and later expenses are generated from it. Use **Repeat** for the field, **Stop repeating** and **Resume repeating** for actions, and **View series** for navigation. |
| **Balance** | What someone owes or is owed, in a specific currency. Use **Simplify debts** for the group setting that changes suggested payments and how debts are attributed to friends. **Count towards my totals** controls whether the group's amounts count towards the dashboard and friend totals. |
| **Default currency** | The currency selected initially when adding an expense. In conversion guidance, say **your default currency** or **this group's default currency**. An **estimate** is a display value. **Convert balances** records payments to change the currency of a balance. |
| **Category**, **Automatic categories** | A category classifies an expense. **Automatic categories** is the Settings section for description-based **keyword rules**. |

## Data and sync

| Term | Meaning and usage |
| --- | --- |
| **Bulk add** | Add multiple expenses from a CSV. Use **Review expenses** for the review step, **Download CSV** for the expense-list download, **Export your data** for the account archive, and **Import from Splitwise** for the separate migration flow. |
| **Sync**, **Synced**, **Offline** | **Sync** exchanges changes between this device and the server. **Synced** describes an up-to-date copy. A queued change is **not synced** yet. **Unsaved changes** is the review screen for changes the server could not accept. **Offline** means the current view is working without a server connection. |
| **Delete all data**, **Delete account**, **Clear local data and resync** | Use the label of the specific action. These refer respectively to clearing ledger data, closing the account, and rebuilding the local copy. |

When changing a term, update this glossary and search for the old wording in both app views, marketing, emails, documentation, and smoke expectations. Keep stable route names, wire keys, schema fields, and historical quotes verbatim. Internal names such as `expense_repayments`, `repeat_of`, `is_ghost`, and `SettleUpDialog` describe implementation details.
