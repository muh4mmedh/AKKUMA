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

- Bank or SMS sync, receipt scanning, cloud sync, multiple devices. The only
  network use is fetching exchange rates.
- Multiple accounts/wallets and transfers between them (one overall balance;
  an optional free-text "paid via" label on each entry instead).
- Budgets, recurring entries, group bill splitting.
- Separate per-currency wallets (holding USD as USD and exchanging it later).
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
| currency | the currency the amount was entered in; defaults to the home currency |
| rate | home-currency units per 1 unit of the entry currency, fixed at save time |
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

## Currencies

Owner's request: "put USD and take it as LKR".

- One **home currency** (LKR by default from the phone's locale, changeable).
  The main balance, Home totals, and Reports are in the home currency.
- Any entry can be entered in another currency (USD first in the picker, plus
  a searchable list). The form shows the converted home amount live.
- The rate is fetched from a free public rates service when online and cached;
  offline, the last cached rate is used. The user can always type the rate by
  hand (for example, the rate the bank actually gave). Builder's call on which
  service, provided it covers LKR and needs no key.
- The original amount, currency, and rate are stored on the entry and never
  recalculated, so past totals do not shift when rates move. Changing the rate
  later is an ordinary edit and appears in the edit history.
- **People balances are kept per currency.** If Ravi is lent USD 100, Ravi
  owes USD 100, and getting USD 100 back clears it whatever the rate is that
  day. Home's "Owed to me" / "I owe" totals convert these to the home currency
  at the latest cached rate and are labelled approximate when a foreign
  currency is involved.
- A standalone **Converter** screen (amount, from, to, rate) is reachable from
  Home, with a "save as entry" shortcut.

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
- **Settings:** home currency (defaults from the phone's locale), categories,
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
backup round-trip, and currency handling (stored rate used for totals, per-currency
person balances, offline fallback to the cached rate). The APK must build cleanly in this environment before
hand-over.

## Left to the builder

Visual styling (Material 3, light and dark), exact wording, database schema
details, navigation library, icon.

## Addendum (2026-11-15): profiles and design bar

Owner's request: "create multiple profile to maintain my personal my business and
if there is anything else all those should be able to handle individually as well
a profile maintainer", and "the design should be impeccable".

- A **profile** is a completely separate ledger: its own entries, people,
  categories, Trash, reports, and main currency. Nothing is shared or summed
  across profiles except the profile list itself, which shows each balance.
- The first-run screen creates the first profile (name, main currency).
- Home's top bar shows the active profile; tapping it opens a switcher listing
  every profile with its balance, plus "Manage profiles".
- **Profile manager:** add, rename, pick a colour, archive and unarchive.
  A profile's main currency can change only while it has no entries. Permanent
  delete is offered only for an archived profile, behind a confirmation.
- Each profile has an accent colour that tints the app while it is active, so
  it is obvious which ledger an entry is going into.
- Backup and restore cover all profiles in one file. CSV export covers the
  active profile.
- Design bar: every screen is reviewed on a running device in light and dark
  before hand-over; spacing, type hierarchy, empty states and touch targets are
  treated as requirements, not polish.

## Addendum (2026-11-16): look

Owner's request: "The green is boring I need blue frosted glass with dark mode".

- The app is dark by default: a deep navy gradient with soft glows in the
  active profile's accent, and translucent "glass" panes with a light edge.
- Settings has Theme: Dark (default), Light (the same glass look on a pale blue
  page), or Follow the phone.
- Blue is the default profile accent; the others are violet, teal, rose, amber
  and slate.
- Builder's call: the glass is translucent panes over a smooth gradient rather
  than a live blur of what is behind them. It looks the same on every Android
  version and costs nothing to draw; live blur only exists on Android 12+.

## Addendum (2026-11-16): asking for payment, photos, one total per person

Owner's request: "people by invoice needs 2 templates for each profile 1 is just
casual asking for the money back one is professional like invoice kinda thing
with the profile image we set", "default currency converted total only should
show instead of breaking into 2 part", and "a image upload to save the receipt".

- **One total per person.** A person's balance is one figure in the profile's
  main currency, with other currencies converted at today's rate (or, offline,
  the last rate used). The People list, the person's page and the running line
  under each of their entries all use it. Balances are still kept per currency
  underneath, so repaying USD 60 still clears a USD 60 loan exactly.
- **Ask for payment** appears on a person's page when they owe money. It has
  two styles, both set per profile:
  - *Friendly message*: plain text from the profile's wording, with {name},
    {amount}, {since} and {profile} filled in. Editable before sending.
  - *Invoice*: an A4 PDF with the profile's image, name, contact details,
    invoice number and date, who it is for, one line per entry since they were
    last fully settled (each with its main-currency value at today's rate), the
    balance due, the rates used, how to pay, and a closing note.
  Both go out through Android's share sheet (WhatsApp, email, anything).
- **Profile details** (new screen): image, name, main currency, colour,
  friendly wording, contact details, payment details, closing note.
- **Photos on entries**: from the camera or the gallery, kept inside the app
  (upright, at most 1600 px), shown on the entry and openable full screen.
  Adding or removing one is recorded in the entry's edit history.
- **Backups** are now a zip with the data and every photo and profile image.
  Older JSON backups still restore.
- Database version 2, upgraded in place from version 1 without losing data.

## Addendum (2026-11-26): collections

Owner's request: "put the money should come like I didn't lend or anything but
people have to give money ex we are going for a trip I'm pooling in money".

- A **collection** belongs to a profile: a name, an amount each person pays (in
  the main currency), and its people. Anyone's own amount can differ.
- A new entry type, **Collected**, records someone paying into a collection. It
  raises your balance (the money is with you) but is not a loan, so it never
  shows as owed, and not income, so it stays out of income totals.
- Expenses can be marked as paid from a collection. They lower your balance but
  are kept out of your own expense totals and category reports, which say how
  much was left out.
- A collection's page shows collected of expected, spent, in hand, and each
  person: paid, still to pay, or paid extra. From a person: record their
  payment (pre-filled with what is left), send them a reminder, change their
  amount, or remove them if they have paid nothing. The whole page can be
  shared as a group update. Collections can be closed and reopened; one with
  nothing recorded in it can be deleted.
- Paying into a collection adds the payer to it if they were not in it.
- Database version 3, upgraded in place; collections are in backups.

## Addendum (2026-11-26): money to collect

Owner's request: "print all the people have to give me based on category".
Builder's reading: grouped by what the money is for. Loans form one group, and
each open collection is its own group. Per-person categories (Family, Clients)
were not added.

- Screen "Money to collect", opened from Home's "Owed to me" or the print icon
  on People: the total, then each group with a subtotal and one line per person
  (loans: their converted total and since when; collections: what is left of
  their share and what they have paid). Biggest amounts first.
- Print opens Android's print screen (which can also save as PDF); share sends
  the same A4 PDF, with the profile's image and name at the top.

## Addendum (2026-11-27): finishing an event

Owner's request: "Once the event is marked as over should print out a summary,
balance, fair split options, all that as well".

- A collection's page has "Event over? Finish and settle", opening a settle
  screen: left over (or short by), collected, spent, and how many people.
- Split options: **Split equally**, or **By each share** (in proportion to what
  each was asked to pay), and **Count me in the split** for when the organiser
  went too. Each person gets a fair part of what was spent; put in less fair
  part is what they get back or still pay. Amounts are split to the cent and
  always add up. The choice is saved with the collection.
- Without the organiser counted, the results add up to what is left over.
  With the organiser counted, what the organiser paid beyond the collection
  is their contribution and the results add up to zero.
- "Record refunds" adds a **Refunded** entry per person getting money back
  (lowers your balance, not an expense). The screen warns when refunds exceed
  what is left because someone has not paid their part yet.
- The summary can be printed, saved or shared as an A4 PDF (totals, how it was
  split, each person, every expense) or sent as a message.
- "Mark the event as over and close it" closes the collection. Anyone who still
  has to pay their part then appears under Money to collect as a settle-up.
- Database version 4 (stores the split choice), upgraded in place.

## Addendum (2026-11-27): accounts

Owner's request: "separate the accounts as well like I have 2 bank account and
cash in hand". This replaces the v1 non-goal "multiple accounts/wallets and
transfers".

- An **account** (cash, bank, card, other) belongs to a profile and is kept in
  its main currency. It is added with what is in it now (its starting amount);
  its balance is that plus everything recorded against it. Editing the balance
  later corrects the starting amount without adding an entry.
- Every entry can say which account the money went into or came out of; a new
  entry starts on the account used most recently. The old free-text "Paid via"
  is hidden once accounts exist (kept on entries that have it).
- **Transfer**: a new entry type moving money from one account to another (an
  ATM withdrawal). It changes no total and is not income or expense.
- Home shows each account's balance in a row of tiles, plus "No account" for
  older entries; the Accounts screen can move all of those into one account at
  once (each move is in that entry's history). An account's page shows every
  entry in or out with the balance after each, and a Transfer button.
- Home's Balance is now everything you have: every account's starting amount
  plus all entries.
- Database version 5, upgraded in place; accounts are in backups and CSV.
