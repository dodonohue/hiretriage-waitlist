/**
 * HireTriage Waitlist — Google Apps Script Web App
 *
 * Appends waitlist submissions from the HireTriage landing page into the
 * "HireTriage Waitlist" Google Sheet (tab "Waitlist").
 *
 * Sheet: https://docs.google.com/spreadsheets/d/1dgp2WBIM9n36NGeHmLp6R10qodFzw1q8-EwXpEe-eZo/edit
 *
 * Deploy:
 *   1. Open the sheet → Extensions → Apps Script.
 *   2. Delete the placeholder code, paste this whole file, and click Save.
 *   3. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone.
 *      Authorize, then copy the Web app URL (ends in /exec).
 *   4. Paste that URL into APPS_SCRIPT_URL at the top of script.js, commit and push.
 *
 * Columns: Timestamp | Name | Work Email | Company | Current ATS | Shadow Mode Audit | Source
 * No honeypot field is used (browser autofill can fill hidden fields and silently drop real signups).
 */

var SPREADSHEET_ID = '1dgp2WBIM9n36NGeHmLp6R10qodFzw1q8-EwXpEe-eZo';
var SHEET_NAME = 'Waitlist';
var HEADERS = ['Timestamp', 'Name', 'Work Email', 'Company', 'Current ATS', 'Shadow Mode Audit', 'Source'];
var TIMEZONE = 'America/Los_Angeles';
var MAX_LEN = 500;

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var data = parseBody_(e);

    var name = clean_(data.name || data.fullName || data['Full Name']);
    var email = clean_(data.email || data['Work Email']).toLowerCase();
    var company = clean_(data.company || data['Company Name'] || data['Company']);
    var ats = clean_(data.ats || data['Current ATS']);
    var audit = clean_(data.shadow_audit || data['Shadow Mode Audit']);
    var source = clean_(data.source || data.Source) || 'hiretriage-landing';

    if (!name) return json_({ ok: false, error: 'Missing name' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json_({ ok: false, error: 'Invalid email' });
    if (!company) return json_({ ok: false, error: 'Missing company' });

    audit = /^(yes|true|on|1)$/i.test(audit) ? 'Yes' : 'No';

    var sheet = getSheet_();
    ensureHeaders_(sheet);

    // Skip duplicate emails (still report success to the visitor).
    if (emailExists_(sheet, email)) return json_({ ok: true, duplicate: true });

    var timestamp = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
    sheet.appendRow([timestamp, safe_(name), safe_(email), safe_(company), safe_(ats), audit, safe_(source)]);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

function doGet() {
  return json_({ ok: true, service: 'HireTriage Waitlist', message: 'Endpoint is live. Submit the waitlist form with POST.' });
}

function parseBody_(e) {
  var data = {};
  if (e && e.parameter) {
    for (var k in e.parameter) data[k] = e.parameter[k];
  }
  if (e && e.postData && e.postData.contents) {
    var raw = e.postData.contents;
    var type = String(e.postData.type || '').toLowerCase();
    if (type.indexOf('application/json') !== -1 || /^\s*\{/.test(raw)) {
      try {
        var obj = JSON.parse(raw);
        for (var j in obj) data[j] = obj[j];
      } catch (ignore) {}
    } else if (type.indexOf('application/x-www-form-urlencoded') !== -1 && !e.parameter) {
      raw.split('&').forEach(function (pair) {
        var p = pair.split('=');
        data[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || '').replace(/\+/g, ' '));
      });
    }
  }
  return data;
}

function getSheet_() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  return ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
}

function ensureHeaders_(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
  }
}

function emailExists_(sheet, email) {
  var last = sheet.getLastRow();
  if (last < 2) return false;
  var values = sheet.getRange(2, 3, last - 1, 1).getValues();
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim().toLowerCase() === email) return true;
  }
  return false;
}

function clean_(v) {
  if (v === undefined || v === null) return '';
  return String(v).trim().slice(0, MAX_LEN);
}

function safe_(v) {
  return /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
