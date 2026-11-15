# Expense tracker Android app: design

Date: 2026-11-15. Working name: **Trail** (changeable).

## Intent

A personal Android app (delivered as an APK) for recording all money movement:
money in, money out, money lent, and money received back. Every balance the app
shows must be traceable to the entries behind it, and every change to an entry
must be traceable too.

The owner asked for: "money in, money out, the money I lent, the money I
received, everything should be able to back track the expenses", as an APK.
Everything else below is the builder's call unless marked otherwise.

## Goals

1. Record an entry in a few taps, offline, with no account or sign-in.
2. One ledger for both everyday spending and lending, so the cash balance and
   the "who owes whom" balances always agree.
3. Backtracking: any total can be opened to see the entries that make it up;
   any entry shows its edit history; deleted entries can be restored.
4. Data is safe: backup to a file and restore from it.

## Non-goals (v1)

- Bank or SMS sync, receipt scanning, cloud sync, multiple devices.
- Multiple accounts/wallets and transfers between them (one overall balance;
  an optional free-text "paid via" label on each entry instead).
- Budgets, recurring entries, multi-currency, group bill splitting.
- Due-date notifications (due dates are shown and overdue ones highlighted).
- App lock / PIN.
- Play Store release.

## Anti-goals

- A balance that cannot be explained by visible entries.
- Losing history: edits or deletes that silently discard the previous state.
- Losing data when the app is updated.

## Approaches considered

1. **Native Android (Kotlin, Jetpack Compose, Room/SQLite). Chosen.** Smallest
   APK, a real on-device database, fully offline, the standard Android toolkit.
   Costs more build setup than a wrapped web page.
2. **Flutter.** Also gives an APK and could later target iPhone. Larger APK and
   an extra toolkit, with no benefit while Android is the only target.
3. **Web app wrapped as an APK (Capacitor).** Fastest to build, but data lives
   in browser storage inside a wrapper, which is weaker for a money ledger, and
   it feels less like a phone app.

The owner asked for an APK and left the how to the builder; option 1 is the
builder's pick.

## What gets recorded

One table of entries. Each entry has:

| Field | Notes |
|---|---|
| type | one of the six below |
| amount | positive, stored as whole minor units (paise/cents), never floating point |
| date and time | defaults to now, editable |
| category | for income and expense only |
| person | required for the four lending types |
| due date | optional, for lent and borrowed |
| paid via | optional free text (cash, UPI, bank) |
| note | optional |

Entry types and their effect:

| Type | My balance | Person's balance (positive = they owe me) |
|---|---|---|
| Income | up | none |
| Expense | down | none |
| Lent | down | up |
| Got back | up | down |
| Borrowed | up | down |
| Paid back | down | up |

Partial repayments are just several "Got back" / "Paid back" entries. All
balances are computed from entries at read time; none is stored.

People and categories are their own tables. Default categories are seeded
(Food, Transport, Bills, Shopping, Health, Salary, Other); the user can add,
rename, and archive them. An archived category or person stays on old entries.

## Backtracking

- **Edit history:** every create, edit, delete, and restore writes a row to a
  change log holding the entry id, timestamp, action, and the full before and
  after values. The entry detail screen lists these.
- **Trash:** delete is a soft delete. Deleted entries leave all totals, appear
  in a Trash screen, and can be restored.
- **Drill-down:** every number on Home, People, and Reports opens the History
  list pre-filtered to the entries that produce it.
- **Running balance:** History in date order shows the balance after each entry
  when no filter is applied.

## Screens

Bottom navigation: Home, History, People, Reports. A "+" button on every tab.

```
┌──────────────────────────────┐
│ Trail                     ⚙  │
│                              │
│  Balance          ₹ 12,450   │
│  This month  In ₹30,000      │
│              Out ₹17,550     │
│                              │
│  Owed to me  ₹ 4,000  (3)  › │
│  I owe       ₹ 1,500  (1)  › │
│                              │
│  Recent                      │
│  Lent · Ravi        -2,000   │
│  Food · Lunch         -180   │
│  Salary            +30,000   │
│                         (+)  │
└──────────────────────────────┘
```

- **Add / edit entry:** type picker, amount, then the fields for that type.
- **History:** all entries, search by note/person/category, filters for type,
  person, category, and date range.
- **People:** each person with their net balance; a person's page shows their
  entries with a running balance, plus quick "Got back" / "Lent more" buttons.
- **Reports:** per month, income vs expense and spending by category.
- **Settings:** currency symbol (defaults from the phone's locale), categories,
  Trash, backup to file, restore from file, export CSV.

## Backup

Backup writes one JSON file (entries, people, categories, change log, schema
version) through Android's file picker. Restore replaces all current data after
a confirmation. CSV export is entries only, for spreadsheets.

## Build and delivery

- Android project lives in `android/` in this repo. Minimum Android 8.0.
- A GitHub Actions workflow builds the APK on every push and attaches it to the
  run, so it can be downloaded from GitHub on the phone.
- The APK is signed with a fixed key committed in the repo so each new build
  installs over the previous one and keeps the data. Builder's call: fine for
  personal sideloading, not suitable for a Play Store release.

## Testing

Unit tests for the balance maths (each entry type, partial repayments, deleted
entries excluded), the change log (before/after on edit, delete, restore), and
backup round-trip. The APK must build cleanly in this environment before
hand-over.

## Left to the builder

Visual styling (Material 3, light and dark), exact wording, database schema
details, navigation library, icon.
