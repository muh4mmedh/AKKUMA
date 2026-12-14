/**
 * Travel Fin Global · Sri Lanka Trip Questionnaire → Google Sheet
 *
 * Setup (5 minutes):
 * 1. Create a new Google Sheet (e.g. "Sri Lanka Trip Responses").
 * 2. Extensions → Apps Script. Delete the sample code and paste this whole file.
 * 3. Optional: put your email in NOTIFY_EMAIL to get an email for every new response.
 * 4. Deploy → New deployment → type "Web app".
 *      Execute as: Me    ·    Who has access: Anyone
 * 5. Copy the Web app URL and paste it into SUBMIT_URL near the top of the
 *    <script> in src.html, then run `python3 build.py` (or edit index.html directly).
 */
const NOTIFY_EMAIL = ""; // e.g. "bookings@travelfinglobal.com"
const SHEET_NAME = "Responses";

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const data = JSON.parse(e.parameter.payload);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);

    // Header row grows automatically when new questions appear.
    const lastCol = sheet.getLastColumn();
    let headers = lastCol ? sheet.getRange(1, 1, 1, lastCol).getValues()[0] : [];
    const want = ["Submitted", "Reference"].concat(data.answers.map(a => a[0]));
    want.forEach(h => { if (headers.indexOf(h) === -1) headers.push(h); });
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
    sheet.setFrozenRows(1);

    const row = headers.map(() => "");
    row[headers.indexOf("Submitted")] = new Date();
    row[headers.indexOf("Reference")] = data.ref;
    data.answers.forEach(([q, v]) => { row[headers.indexOf(q)] = v; });
    sheet.appendRow(row);

    if (NOTIFY_EMAIL) {
      const body = data.answers.filter(a => a[1]).map(a => a[0] + ": " + a[1]).join("\n");
      MailApp.sendEmail(NOTIFY_EMAIL, "New Sri Lanka trip questionnaire · " + data.ref, body);
    }
    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}
