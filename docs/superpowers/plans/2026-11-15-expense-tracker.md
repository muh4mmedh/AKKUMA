# Trail Expense Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A native Android APK that records income, expense, lending and repayments in one ledger, in any currency, with every total and every edit traceable.

**Architecture:** All money logic is pure Kotlin in `domain/` (no Android imports) working on in-memory lists, unit-tested on the JVM. Room stores four tables and exposes them as `Flow<List<…>>`; one `Repository` writes entries together with their change-log rows; one `MainViewModel` combines the flows into UI state for Compose screens.

**Tech Stack:** Kotlin 2.0.21, AGP 8.7.3, Gradle 8.14 wrapper, Jetpack Compose (BOM 2024.12.01, Material 3), Navigation Compose 2.8.5, Room 2.6.1 (KSP), kotlinx-serialization-json 1.7.3, JUnit 4. No other libraries; rates use `HttpURLConnection`.

**Spec:** `docs/superpowers/specs/2026-11-15-expense-tracker-design.md`

## Global Constraints

- Project in `android/`, application id and package `com.akkuma.trail`, app label "Trail".
- minSdk 26 (Android 8.0), compileSdk/targetSdk 35.
- Amounts are `Long` minor units (2 decimal places for every currency); never `Double` for money. Rates are `Double`.
- No stored balances: every total is computed from entries.
- Deleted entries (`deletedAt != null`) are excluded from every total.
- Only network use: `https://open.er-api.com/v6/latest/USD` for exchange rates.
- Default home currency: the device locale's currency, falling back to LKR.
- Seeded categories: Food, Transport, Bills, Shopping, Health, Salary, Other.
- APK signed with the committed keystore `android/keystore/trail.jks` so updates install over each other.

## Review Focus

1. Amount typed as empty, `0`, `1,234.50`, `12.345`, or 16+ digits: form shows an error or normalises; never crashes or saves a wrong value. (Task 2 tests `parseAmount`.)
2. Restore from a file that is not a Trail backup, is truncated, or has a newer schema version: error message shown, existing data untouched. (Task 4 tests `decodeBackup`.)
3. Foreign-currency entry with no internet and no cached rate: Save stays disabled until a rate is typed; rate `0` or negative is rejected. (Task 2 tests `convert`; Task 3 tests `rateFor` returning null.)
4. Person balance after an entry is edited to another person or currency, or deleted: old person's balance no longer includes it. (Task 2 tests `personBalances`.)
5. Rates response that is malformed or lacks the requested currency: treated as "no rate", cache kept. (Task 3 tests `parseRates`.)

---

## File Structure

```
android/
  settings.gradle.kts, build.gradle.kts, gradle.properties, gradlew, gradle/wrapper/*
  keystore/trail.jks
  app/build.gradle.kts
  app/src/main/AndroidManifest.xml
  app/src/main/res/…                      (strings, theme, launcher icon)
  app/src/main/java/com/akkuma/trail/
    domain/Model.kt        EntryType, Entry, Person, Category, ChangeLog (also Room entities)
    domain/Money.kt        parseAmount, formatAmount, convert
    domain/Ledger.kt       balance, monthTotals, personBalances, runningBalances, categoryTotals, EntryFilter
    domain/Rates.kt        parseRates, rateFor
    domain/History.kt      changeFor, fieldChanges
    domain/Backup.kt       BackupData, encodeBackup, decodeBackup, toCsv
    data/Db.kt             TrailDb, TrailDao
    data/Prefs.kt          home currency, cached rates
    data/Repository.kt     writes with change log, rates fetch, backup/restore
    ui/MainActivity.kt, ui/MainViewModel.kt, ui/Nav.kt, ui/Components.kt, ui/Theme.kt
    ui/HomeScreen.kt, HistoryScreen.kt, EntryFormScreen.kt, EntryDetailScreen.kt,
       PeopleScreen.kt, PersonScreen.kt, ReportsScreen.kt, SettingsScreen.kt,
       CategoriesScreen.kt, TrashScreen.kt, ConverterScreen.kt
  app/src/test/java/com/akkuma/trail/domain/  MoneyTest, LedgerTest, RatesTest, HistoryTest, BackupTest
.github/workflows/android.yml
```

---

### Task 1: Project skeleton that builds an APK

**Files:** all Gradle files, `AndroidManifest.xml`, `ui/MainActivity.kt` (empty Compose screen), `ui/Theme.kt`, `keystore/trail.jks`, `.gitignore`.

- [ ] Create the Gradle project with the versions in Tech Stack; `release` and `debug` both signed with `keystore/trail.jks` (alias `trail`, passwords `trailapp`); manifest declares `INTERNET` only.
- [ ] Generate the keystore: `keytool -genkeypair -keystore android/keystore/trail.jks -alias trail -keyalg RSA -keysize 2048 -validity 20000 -storepass trailapp -keypass trailapp -dname "CN=Trail"`.
- [ ] Run `cd android && ./gradlew assembleDebug`. Expected: `BUILD SUCCESSFUL`, APK at `app/build/outputs/apk/debug/app-debug.apk`.
- [ ] Commit.

### Task 2: Model, money and ledger maths

**Files:** `domain/Model.kt`, `domain/Money.kt`, `domain/Ledger.kt`; tests `MoneyTest`, `LedgerTest`.

**Produces:**

```kotlin
enum class EntryType(val balanceSign: Int, val personSign: Int) {
    INCOME(+1, 0), EXPENSE(-1, 0), LENT(-1, +1), GOT_BACK(+1, -1), BORROWED(+1, -1), PAID_BACK(-1, +1);
    val needsPerson get() = personSign != 0
}
@Serializable @Entity data class Entry(
    @PrimaryKey(autoGenerate = true) val id: Long = 0, val type: EntryType,
    val amount: Long, val currency: String, val rate: Double, val homeAmount: Long,
    val date: Long /* epoch ms */, val categoryId: Long? = null, val personId: Long? = null,
    val dueDate: Long? = null, val paidVia: String = "", val note: String = "",
    val deletedAt: Long? = null)
@Serializable @Entity data class Person(@PrimaryKey(autoGenerate = true) val id: Long = 0, val name: String, val archived: Boolean = false)
@Serializable @Entity data class Category(@PrimaryKey(autoGenerate = true) val id: Long = 0, val name: String, val archived: Boolean = false)
@Serializable @Entity data class ChangeLog(@PrimaryKey(autoGenerate = true) val id: Long = 0, val entryId: Long,
    val at: Long, val action: String /* CREATE EDIT DELETE RESTORE */, val before: String?, val after: String?)

fun parseAmount(text: String): Long?          // null if invalid, <= 0, > 2 decimals, or > 12 integer digits; commas and spaces ignored
fun formatAmount(minor: Long): String         // 1245050 -> "12,450.50", negatives with leading "-"
fun convert(amount: Long, rate: Double): Long? // round half up; null if rate <= 0 or not finite

fun balance(entries: List<Entry>): Long                              // sum of homeAmount * balanceSign, live entries
data class MonthTotals(val moneyIn: Long, val moneyOut: Long)
fun monthTotals(entries: List<Entry>, year: Int, month: Int, zone: ZoneId): MonthTotals  // INCOME vs EXPENSE only
fun personBalances(entries: List<Entry>): Map<Long, Map<String, Long>> // personId -> currency -> amount*personSign, zero balances dropped
fun runningBalances(entries: List<Entry>): Map<Long, Long>           // entryId -> balance after it, ordered by (date, id)
fun categoryTotals(entries: List<Entry>, year: Int, month: Int, zone: ZoneId): Map<Long?, Long> // EXPENSE homeAmount by categoryId
data class EntryFilter(val query: String = "", val types: Set<EntryType> = emptySet(), val personId: Long? = null,
    val categoryId: Long? = null, val from: Long? = null, val to: Long? = null, val currency: String? = null)
fun EntryFilter.apply(entries: List<Entry>, people: Map<Long, String>, categories: Map<Long, String>): List<Entry>
```

- [ ] Write `MoneyTest`: `parseAmount("1,234.50") == 123450`, `"12" -> 1200`, `"0.5" -> 50`, and null for `""`, `"0"`, `"-5"`, `"12.345"`, `"abc"`, `"1234567890123"`; `formatAmount(1245050) == "12,450.50"`, `formatAmount(-5) == "-0.05"`; `convert(10000, 300.5) == 3005000`, `convert(1, 0.004) == 0`, `convert(100, 0.0) == null`, `convert(100, Double.NaN) == null`.
- [ ] Write `LedgerTest`: one entry of each type at 100.00 gives `balance == 0` (in: income, got back, borrowed; out: expense, lent, paid back) and a single-type check for each sign; lent 100 USD then got back 40 USD gives `{person: {USD: 6000}}`, then got back 60 more gives no entry for that person; a deleted entry is ignored by all five functions; moving an entry to another person moves the balance; `monthTotals` excludes lending types and other months; `runningBalances` follows date order not id order; `EntryFilter` matches query against note, person name and category name, case-insensitive.
- [ ] Run `./gradlew testDebugUnitTest`; expect failures, implement, expect pass. Commit.

### Task 3: Exchange rates

**Files:** `domain/Rates.kt`; test `RatesTest`.

**Produces:**

```kotlin
fun parseRates(json: String): Map<String, Double>?   // the "rates" object of open.er-api.com (USD-based); null if malformed or result != "success"
fun rateFor(rates: Map<String, Double>, from: String, to: String): Double?  // to units per 1 from = rates[to] / rates[from]; 1.0 when from == to; null if either missing or <= 0
```

- [ ] Tests: sample `{"result":"success","rates":{"USD":1,"LKR":300.5,"EUR":0.9}}` gives `rateFor(USD, LKR) == 300.5`, `rateFor(LKR, USD) == 1/300.5`, `rateFor(EUR, LKR) ≈ 333.888`; `rateFor(USD, XXX) == null`; `parseRates("not json") == null`; `parseRates("{\"result\":\"error\"}") == null`. Implement, pass, commit.

### Task 4: Edit history and backup

**Files:** `domain/History.kt`, `domain/Backup.kt`; tests `HistoryTest`, `BackupTest`.

**Produces:**

```kotlin
fun changeFor(action: String, before: Entry?, after: Entry?, at: Long): ChangeLog   // before/after as JSON; entryId from whichever is non-null
data class FieldChange(val field: String, val old: String, val new: String)
fun fieldChanges(log: ChangeLog, people: Map<Long, String>, categories: Map<Long, String>): List<FieldChange>  // human labels; empty for CREATE/DELETE/RESTORE

const val SCHEMA_VERSION = 1
@Serializable data class BackupData(val app: String = "trail", val version: Int = SCHEMA_VERSION, val homeCurrency: String,
    val entries: List<Entry>, val people: List<Person>, val categories: List<Category>, val changes: List<ChangeLog>)
fun encodeBackup(data: BackupData): String
fun decodeBackup(json: String): Result<BackupData>   // failure when not JSON, app != "trail", or version > SCHEMA_VERSION
fun toCsv(entries: List<Entry>, people: Map<Long, String>, categories: Map<Long, String>, zone: ZoneId): String
```

CSV header: `date,type,amount,currency,rate,home_amount,category,person,paid_via,note`; fields containing comma, quote or newline are quoted with doubled quotes.

- [ ] Tests: `changeFor("EDIT", a, b, 5)` round-trips both entries from its JSON; `fieldChanges` for amount 100.00→150.00 and note change returns exactly those two fields with formatted values; backup encode→decode equals the original; `decodeBackup("hello")`, `decodeBackup("{}")`, and a backup with `version = 99` are failures; CSV escapes `Lunch, "team"`. Implement, pass, commit.

### Task 5: Storage and repository

**Files:** `data/Db.kt`, `data/Prefs.kt`, `data/Repository.kt`.

**Produces:**

```kotlin
class Repository(context: Context) {
    val entries: Flow<List<Entry>>      // including deleted; UI splits live vs trash
    val people: Flow<List<Person>>; val categories: Flow<List<Category>>
    fun changes(entryId: Long): Flow<List<ChangeLog>>
    val homeCurrency: StateFlow<String>; fun setHomeCurrency(code: String)
    val rates: StateFlow<Map<String, Double>>          // cached, loaded from Prefs at start
    suspend fun refreshRates(): Boolean                // false on any failure; cache kept
    suspend fun saveEntry(entry: Entry)                // id == 0 -> CREATE, else EDIT; no-op edit writes no log
    suspend fun deleteEntry(id: Long); suspend fun restoreEntry(id: Long)
    suspend fun addPerson(name: String): Long; suspend fun savePerson(p: Person)
    suspend fun addCategory(name: String): Long; suspend fun saveCategory(c: Category)
    suspend fun exportBackup(): String; suspend fun importBackup(json: String): Result<Unit>  // replace all in one transaction
    suspend fun exportCsv(): String
}
```

- [ ] Room database version 1, `exportSchema = false`, a `TypeConverter` is not needed (enum stored by name natively). Entry write and its change-log row go in one `@Transaction`. Categories are seeded in `RoomDatabase.Callback.onCreate`.
- [ ] `./gradlew assembleDebug` succeeds. Commit.

### Task 6: Screens

**Files:** everything under `ui/`.

- [ ] `MainViewModel` exposes one `StateFlow<UiState>` (live entries, trash, people, categories, home currency, rates) built with `combine`; screens call the pure `domain` functions on it.
- [ ] Bottom navigation Home / History / People / Reports with a "+" button; routes `entry/new?type=&personId=&amount=&currency=`, `entry/{id}`, `entry/{id}/edit`, `person/{id}`, `history?…filter`, `settings`, `categories`, `trash`, `converter`.
- [ ] Home, History (search + filter sheet + running balance when unfiltered), Entry form (type, currency picker with home currency and USD first, live converted amount, editable rate, person picker with "add new", category picker, date/time, due date, paid via, note), Entry detail (fields, edit history, delete), People, Person (per-currency balances, entries with running balance, "Got back" / "Lent more"), Reports (month switcher, in vs out, category bars), Settings (home currency, categories, trash, backup, restore with confirmation, CSV export via the system file picker), Converter (with "save as entry").
- [ ] Every total is tappable and opens History with the matching `EntryFilter`. Overdue lent/borrowed entries with an outstanding person balance are highlighted.
- [ ] `./gradlew assembleRelease testDebugUnitTest lintDebug` succeeds. Commit.

### Task 7: Run it, CI, hand-over

- [ ] Install the APK on an emulator if one can run here; otherwise state plainly that it was built and unit-tested but not run on a device.
- [ ] `.github/workflows/android.yml`: on push, JDK 21, `./gradlew testDebugUnitTest assembleRelease` in `android/`, upload `app-release.apk` as artifact `trail-apk`.
- [ ] Update `README.md` with what the app does and how to install the APK. Commit, push, send the APK to the owner.
