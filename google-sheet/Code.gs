/**
 * Unity charter ("אמנת האחדות") backend: Google Apps Script web app.
 * Saves each signature as a row, e-mails the team, and serves ONLY approved signature images to the public wall.
 * See SETUP.md. Nothing but the signature image ever leaves this script publicly.
 */
var SHEET_NAME   = 'חתימות';
var NOTIFY_EMAIL = 'kulanu.israel.official@gmail.com';
var AUTO_APPROVE = false;          // false = a person must write "כן" in the "אושר לפרסום" column first
var MAX_PUBLIC   = 300;            // newest approved signatures shown on the wall
var FOLDER_NAME   = 'חתימות אמנת האחדות';   // dedicated Drive folder (created automatically on first run)
var FOLDER_ID     = '';                    // optional: paste an existing folder's ID to use it instead
var EXCEL_NAME    = 'פרטי החותמים.xlsx';    // Excel copy of all details, kept up to date inside the same Drive folder
var MAX_SIG_LEN  = 45000;          // a sheet cell holds at most 50,000 characters

var HEADERS = ['זמן', 'שם פרטי', 'שם משפחה', 'עיר', 'בית ספר', 'כיתה', 'טלפון', 'צורת חתימה', 'חתימה (תמונה)',
               'אושר לפרסום', 'הצהרת גיל/הורה', 'אישור מדיניות', 'אישור פרסום', 'הסכמה לעדכונים', 'גרסת מדיניות', 'דף', 'קובץ בדרייב'];
var COL_SIG = 9, COL_APPROVED = 10;

/** The spreadsheet: the bound one if the script was opened from a Sheet, otherwise one created once and remembered. */
function ss_() {
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('SHEET_ID');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (x) {} }
  var ss = SpreadsheetApp.create('חתימות אמנת האחדות - נתונים');
  props.setProperty('SHEET_ID', ss.getId());
  try { DriveApp.getFileById(ss.getId()).moveTo(folder_()); } catch (x) {}
  return ss;
}
function sheet_() {
  var ss = ss_();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) { sh = ss.insertSheet(SHEET_NAME); sh.appendRow(HEADERS); sh.setFrozenRows(1); sh.setColumnWidth(COL_SIG, 120); }
  return sh;
}
function folder_() {                         // the dedicated Drive folder, created once
  if (FOLDER_ID) return DriveApp.getFolderById(FOLDER_ID);
  var it = DriveApp.getFoldersByName(FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
}
function saveToDrive_(dataUrl, rowNo) {      // returns the file's link; file name holds no personal data
  var bytes = Utilities.base64Decode(dataUrl.split(',')[1]);
  var name = 'חתימה-' + Utilities.formatDate(new Date(), 'Asia/Jerusalem', 'yyyyMMdd-HHmmss') + '-' + rowNo + '.png';
  var f = folder_().createFile(Utilities.newBlob(bytes, 'image/png', name));
  return f.getUrl();
}
/** Rebuilds the Excel file (all signers' details, without the signature images) inside the Drive folder. */
function updateExcel_() {
  var sh = sheet_(), last = sh.getLastRow();
  if (last < 1) return;
  var all = sh.getRange(1, 1, last, 17).getValues();
  var skip = { 8: true, 15: true };                       // 0-based: signature image (col 9) and page URL (col 16)
  var vals = all.map(function (r) { return r.filter(function (_, i) { return !skip[i]; }); });
  var tmp = SpreadsheetApp.create('tmp-export-amana'), ts = tmp.getSheets()[0];
  var rng = ts.getRange(1, 1, vals.length, vals[0].length);
  rng.setNumberFormat('@').setValues(vals);               // text format keeps phone numbers' leading zero
  ts.setRightToLeft(true); ts.setFrozenRows(1); ts.getRange(1, 1, 1, vals[0].length).setFontWeight('bold');
  SpreadsheetApp.flush();
  var res = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + tmp.getId() + '/export?format=xlsx',
                              { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
  var blob = res.getBlob().setName(EXCEL_NAME), dir = folder_(), old = dir.getFilesByName(EXCEL_NAME);
  while (old.hasNext()) old.next().setTrashed(true);
  dir.createFile(blob);
  DriveApp.getFileById(tmp.getId()).setTrashed(true);
}
function clean_(v) {                       // stop spreadsheet-formula injection and absurd lengths
  v = String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 120);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doPost(e) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var p = (e && e.parameter) || {};
    if (p.type !== 'amana') return out_({ ok: false });
    var sig = String(p.signature || '');
    if (!/^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(sig) || sig.length > MAX_SIG_LEN) return out_({ ok: false, error: 'signature' });
    if (p.guardianConfirmed !== 'yes' || p.privacyApproved !== 'yes' || p.publishConsent !== 'yes') return out_({ ok: false, error: 'consent' });
    var sh = sheet_();
    sh.appendRow([
      new Date(), clean_(p.firstName), clean_(p.lastName), clean_(p.city), clean_(p.school), clean_(p.grade),
      "'" + clean_(p.phone), p.signatureMode === 'typed' ? 'הקלדה' : 'ציור', sig,
      AUTO_APPROVE ? 'כן' : '', 'כן', 'כן', 'כן', p.updatesConsent === 'yes' ? 'כן' : 'לא',
      clean_(p.policyVersion), clean_(p.page), ''
    ]);
    var row = sh.getLastRow();
    try { sh.getRange(row, 17).setValue(saveToDrive_(sig, row)); } catch (x) { sh.getRange(row, 17).setValue('שגיאת שמירה בדרייב: ' + x); }
    try { updateExcel_(); } catch (x) {}
    try { MailApp.sendEmail(NOTIFY_EMAIL, 'חתימה חדשה על האמנה', 'התקבלה חתימה חדשה. לפרסום: פתחו את הגיליון "' + SHEET_NAME + '", בדקו את החתימה וכתבו "כן" בעמודה "אושר לפרסום".'); } catch (x) {}
    return out_({ ok: true });
  } finally { lock.releaseLock(); }
}

function doGet(e) {
  var a = (e && e.parameter && e.parameter.action) || '';
  var sh = sheet_(), last = sh.getLastRow();
  if (a === 'count') return out_({ ok: true, count: Math.max(0, last - 1) });
  if (a === 'signatures') {                        // PUBLIC: approved signature images only, nothing else
    var items = [];
    if (last > 1) {
      var rows = sh.getRange(2, COL_SIG, last - 1, 2).getValues();     // [signature, approved]
      for (var i = rows.length - 1; i >= 0 && items.length < MAX_PUBLIC; i--) {
        if (String(rows[i][1]).trim() === 'כן' && String(rows[i][0]).indexOf('data:image/png;base64,') === 0) items.push(rows[i][0]);
      }
    }
    return out_({ ok: true, items: items });
  }
  return out_({ ok: true });
}

/** Run once from the editor to authorise Sheets + Drive + Mail. */
function setup() {
  sheet_(); var dir = folder_();
  try { DriveApp.getFileById(ss_().getId()).moveTo(dir); } catch (x) {}   // the Sheet itself lives in the folder too
  updateExcel_(); MailApp.getRemainingDailyQuota();
}
