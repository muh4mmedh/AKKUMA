# AKKUMA

## Trail: expense tracker for Android

Trail records all your money movement in one ledger and lets you trace every number back to the entries behind it.

- **Profiles:** separate ledgers (Personal, Business, anything else), each with its own entries, people, categories and main currency. Switch from the top of Home; manage them under Settings.
- **Ask for payment:** from a person who owes you, send a friendly message or a PDF invoice with your profile image, contact and payment details. The wording and details are set per profile.
- **Accounts:** cash in hand, each bank account, cards: see what is in each, record which one every entry used, and transfer between them.
- **Collections:** pool money from a group (a trip, a gift): set each person's share, record who has paid, send reminders and share a group update. When the event is over, settle it: a printable summary with a fair split (equal or by share, with or without you) showing who gets money back and who still pays.
- **Money to collect:** one list of everyone who has to give you money, grouped into loans and each collection, ready to print or share as a PDF.
- **Receipts:** attach photos to any entry, from the camera or gallery.
- **Six kinds of entry:** income, expense, lent, got back, borrowed, paid back.
- **Any currency:** enter an amount in USD (or anything else) and Trail converts it to your main currency. The rate is fetched when you are online, can be typed by hand, and is saved with the entry so old totals never shift.
- **People:** one page per person with what they owe you (or you owe them) as one figure in your main currency, with part repayments in any currency.
- **Backtracking:** tap any total to see the entries behind it, see your balance after each entry, see the edit history of every entry, and restore deleted entries from Trash.
- **Reports:** income vs expenses per month and spending by category.
- **Look:** blue frosted glass, dark by default; Light and Follow-the-phone are in Settings.
- **Your data stays on the phone:** no account. Back up everything (photos included) to a zip file, restore from it, or export a CSV from Settings.

### Version

Current version: **2.0.1** (shown at the bottom of Settings).

### Install

1. Open the latest run of **Build Trail APK** under the repository's Actions tab and download the `trail-apk` artifact.
2. Unzip it and open `app-release.apk` on your phone. Android will ask you to allow installing from that source.
3. Later versions install over the old one and keep your data.

### Build it yourself

```
cd android
./gradlew testDebugUnitTest assembleRelease
```

Needs JDK 17 or newer and the Android SDK (platform 35). The APK lands in `android/app/build/outputs/apk/release/`.

The design and plan are in `docs/superpowers/`. The Android project is in `android/`; `snake_game.py` is unrelated.
