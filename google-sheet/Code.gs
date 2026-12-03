/**
 * Unity charter ("אמנת האחדות") backend: Google Apps Script web app.
 * Saves each signature as a row, e-mails the team, and serves ONLY approved signature images to the public wall.
 * See SETUP.md. Nothing but the signature image ever leaves this script publicly.
 */
var SHEET_NAME   = 'חתימות';
var NOTIFY_EMAIL = 'kulanu.israel.official@gmail.com';
var AUTO_APPROVE = false;          // false = a person must write "כן" in the "אושר לפרסום" column first
var MAX_PUBLIC   = 300;            // newest approved signatures shown on the wall
var MAX_SIG_LEN  = 45000;          // a sheet cell holds at most 50,000 characters

var HEADERS = ['זמן', 'שם פרטי', 'שם משפחה', 'עיר', 'בית ספר', 'כיתה', 'טלפון', 'צורת חתימה', 'חתימה (תמונה)',
               'אושר לפרסום', 'הצהרת גיל/הורה', 'אישור מדיניות', 'אישור פרסום', 'הסכמה לעדכונים', 'גרסת מדיניות', 'דף'];
var COL_SIG = 9, COL_APPROVED = 10;

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) { sh = ss.insertSheet(SHEET_NAME); sh.appendRow(HEADERS); sh.setFrozenRows(1); sh.setColumnWidth(COL_SIG, 120); }
  return sh;
}
function clean_(v) {                       // stop spreadsheet-formula injection and absurd lengths
  v = String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 120);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doPost(e) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var p = e.parameter || {};
    if (p.type !== 'amana') return out_({ ok: false });
    var sig = String(p.signature || '');
    if (!/^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(sig) || sig.length > MAX_SIG_LEN) return out_({ ok: false, error: 'signature' });
    if (p.guardianConfirmed !== 'yes' || p.privacyApproved !== 'yes' || p.publishConsent !== 'yes') return out_({ ok: false, error: 'consent' });
    var sh = sheet_();
    sh.appendRow([
      new Date(), clean_(p.firstName), clean_(p.lastName), clean_(p.city), clean_(p.school), clean_(p.grade),
      "'" + clean_(p.phone), p.signatureMode === 'typed' ? 'הקלדה' : 'ציור', sig,
      AUTO_APPROVE ? 'כן' : '', 'כן', 'כן', 'כן', p.updatesConsent === 'yes' ? 'כן' : 'לא',
      clean_(p.policyVersion), clean_(p.page)
    ]);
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

/** Run once from the editor to authorise Sheets + Mail. */
function setup() { sheet_(); MailApp.getRemainingDailyQuota(); }
