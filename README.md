# AKKUMA

## Trail: expense tracker for Android

Trail records all your money movement in one ledger and lets you trace every number back to the entries behind it.

- **Six kinds of entry:** income, expense, lent, got back, borrowed, paid back.
- **Any currency:** enter an amount in USD (or anything else) and Trail converts it to your main currency. The rate is fetched when you are online, can be typed by hand, and is saved with the entry so old totals never shift.
- **People:** one page per person with what they owe you (or you owe them), kept in the currency it was lent in, with part repayments.
- **Backtracking:** tap any total to see the entries behind it, see your balance after each entry, see the edit history of every entry, and restore deleted entries from Trash.
- **Reports:** income vs expenses per month and spending by category.
- **Your data stays on the phone:** no account. Back up to a file, restore from it, or export a CSV from Settings.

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
