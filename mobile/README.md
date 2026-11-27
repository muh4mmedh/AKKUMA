# GridCraft Mobile & WordCraft Mobile (Android)

Native Android versions of two of ArtCraft's open-source Crafting Apps:

| App | What it is | Engine it drives |
|---|---|---|
| **GridCraft Mobile** (`gridcraft-android/`) | Spreadsheet | [`storytold/gridcraft`](https://github.com/storytold/gridcraft) `gridcraft-engine` |
| **WordCraft Mobile** (`wordcraft-android/`) | Word processor | [`storytold/wordcraft`](https://github.com/storytold/wordcraft) `wordcraft-engine`, `-layout`, `-render` |

The desktop apps are Rust + egui with an Office-style ribbon that doesn't suit a phone. Their
engines are separate crates, and every action in them is a JSON command (`cell.set`,
`format.bold`, `para.style`…). These apps keep the engines **unchanged** (they are pulled in as
git dependencies pinned to an exact commit) and add a new touch-first egui interface. Formulas,
xlsx/docx/odt files, page layout and the page rasteriser are all the real thing.

<p>
  <img src="gridcraft-android/screenshots/01-budget.png" width="200" alt="GridCraft Mobile showing the household budget sample">
  <img src="gridcraft-android/screenshots/02-editing-formula.png" width="200" alt="GridCraft Mobile editing a SUM formula with the formula key row">
  <img src="wordcraft-android/screenshots/01-handbook.png" width="200" alt="WordCraft Mobile showing the Open Studio Handbook sample page">
  <img src="wordcraft-android/screenshots/02-new-letter-typing.png" width="200" alt="WordCraft Mobile with a note typed on the phone: title, bold and italic text, bullet list">
</p>

## What you can do

**GridCraft Mobile**
- Drag to scroll, pinch to zoom; frozen row and column headers
- Tap a cell to select it, tap it again to type (the phone keyboard opens); ✔/✖ to commit or cancel
- A formula key row (`=`, `SUM(`, `(`, `:`…) for the characters phone keyboards hide
- Toolbar tabs: **Home** (bold/italic/underline, alignment, wrap, merge, font size, fill and text colours),
  **Number** (currency, percent, comma, decimals), **Edit** (AutoSum, cut/copy/paste, clear, fill down, sort),
  **Cells** (insert/delete rows and columns, range-select mode)
- Sum / average / count of the selection, sheet tabs (tap the active tab to rename or delete, `+` to add)
- Samples (budget, sales, grades), new workbook, open, save (.xlsx), export CSV and PDF, undo/redo

**WordCraft Mobile**
- Real WordCraft page rendering, fitted to the phone's width; drag to scroll, pinch to zoom
- Tap to place the caret and type with the phone keyboard; double tap or long-press selects a word
- **Font** tab (bold, italic, underline, strikethrough, size, colour, highlight), **Paragraph** tab
  (alignment, bullets, numbering, styles: Title, Headings, Quote…), **Insert** tab (table, page break,
  symbols), **Edit** tab (cut/copy/paste, select all/word/paragraph, select mode)
- Templates (blank, letter, résumé, report, the handbook sample), open, save (.docx), save as .odt
  or Markdown, export PDF, undo/redo

Files are saved in the app's private `Documents` folder and listed by **Open…**.

## Install

Grab `gridcraft-mobile.apk` / `wordcraft-mobile.apk` (built by the script below; they are not
committed) and install with `adb install gridcraft-mobile.apk`, or copy the file to the phone and
open it (allow installs from unknown sources). Android 8.0 (API 26) or newer, arm64 phones and
x86_64 emulators. The APKs are signed with a local debug key.

## Build

Needs Rust, the Android SDK (platform 35, build-tools 35), NDK 27, `cargo-ndk`, and the
`aarch64-linux-android` / `x86_64-linux-android` Rust targets.

```sh
rustup target add aarch64-linux-android x86_64-linux-android
cargo install cargo-ndk
export ANDROID_HOME=/path/to/android-sdk
mobile/scripts/build-apk.sh gridcraft     # → mobile/dist/gridcraft-mobile.apk
mobile/scripts/build-apk.sh wordcraft     # → mobile/dist/wordcraft-mobile.apk
ABIS=arm64-v8a mobile/scripts/build-apk.sh wordcraft   # phones only, faster
```

The APKs use Android's `NativeActivity`, so there is no Java/Kotlin and no Gradle: the script
cross-compiles the Rust library with `cargo ndk` and packages it with `aapt2`, `zipalign` and
`apksigner`.

## Develop on a desktop

Each app also runs in a phone-sized desktop window, and has tests that render phone screenshots
with the real wgpu renderer:

```sh
cd mobile/gridcraft-android
cargo run --features desktop --bin gridcraft-mobile-preview
cargo test --features desktop            # engine round trips + screenshots/ PNGs
```

(In a headless Linux box, point Vulkan at a software driver such as lavapipe, e.g.
`VK_ICD_FILENAMES=/path/to/lvp_icd.json`.)

## How it's put together

```
mobile/
  scripts/build-apk.sh          APK packaging (cargo ndk + aapt2 + apksigner)
  gridcraft-android/
    src/lib.rs                  android_main + desktop preview entry
    src/app.rs                  screen: title bar, formula bar, toolbar, sheet strip, dialogs
    src/grid.rs                 touch grid painted from the engine's workbook model
    src/platform.rs             documents folder, status-bar/keyboard insets
    android/                    AndroidManifest.xml, launcher icons
    tests/screens.rs            xlsx round trip + screenshots
  wordcraft-android/
    src/app.rs                  screen, toolbar, dialogs, soft-keyboard → engine commands
    src/docview.rs              page rasters (wordcraft-render), caret, selection, hit testing
    ...
```

Typing in WordCraft Mobile goes through a hidden text field placed at the caret: whatever the
keyboard (or an IME) commits there becomes `text.insert`, and each character it deletes becomes
`text.backspace`, so any Android keyboard works without a Java input connection.

## Known limits

- Not yet tried on a physical phone or emulator: this build machine has no KVM, so no Android
  emulator could run. The APKs build, sign and verify, and the same UI code is exercised by the
  desktop tests, but device testing is the next step.
- Files live in the app's private storage. Opening a file shared from another app (the Android
  Storage Access Framework) needs a small Java/Kotlin shim; not done yet.
- NativeActivity keyboards send plain key events, so predictive text and swipe typing may commit
  whole words at once (they still arrive correctly), and some IMEs may behave oddly.
- WordCraft Mobile shows print layout (whole pages, fitted to width); there is no reflowing
  "mobile view" yet. Pinch to zoom in to read small text.
- Only what's on the toolbars is exposed; the engines have hundreds more commands (charts,
  PivotTables, track changes, references…) that a fuller mobile UI could reach.

## Licence

MIT OR Apache-2.0, like GridCraft and WordCraft. The engines, launcher icons and bundled fonts
come from those projects (see their `ATTRIBUTION.md` and `NOTICE` files).
