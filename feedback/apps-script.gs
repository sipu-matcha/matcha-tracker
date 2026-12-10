/**
 * Matcha Watch – feedback receiver (Google Apps Script web app)
 *
 * Saves each report as a row in this Google Sheet, puts attached screenshots in a private Drive folder,
 * and emails you a copy. Visitors don't need any account. Nothing here is public: only you can open the Sheet and folder.
 *
 * Setup (once):
 *  1. Create a Google Sheet, e.g. "Matcha Watch feedback".
 *  2. In the Sheet: Extensions -> Apps Script. Delete what's there, paste this whole file, click Save.
 *  3. Deploy -> New deployment -> type "Web app".
 *       Execute as: Me      Who has access: Anyone
 *     Click Deploy, allow the permissions it asks for (it's your own script), and copy the "Web app URL".
 *  4. Put that URL in site/config.js as feedbackUrl.
 *
 * Updating this script later (keeps the same URL): paste the new version, Save, then
 *   Deploy -> Manage deployments -> pencil (Edit) -> Version: "New version" -> Deploy.
 *
 * Also receives anonymous personality-quiz results (kind = "quiz"). They go to a separate tab, "Quiz results",
 * with no email. No names, emails or anything that identifies a person is sent - only the answers and the result.
 * When someone taps "show other picks" on the results page (kind = "quiz_more"), a row goes to "Quiz more picks":
 * the set they saw and the set they asked for. "Quiz ID" is a random id for that one result, so both tabs can be matched.
 */

const FOLDER_NAME = "Matcha Watch feedback images";
const EMAIL_ME = true;          // set to false if you don't want an email for each report
const MAX_PER_HOUR = 60;        // simple flood protection
const MAX_IMAGES = 3;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

const QUIZ_SHEET = "Quiz results";
const QUIZ_MAX_PER_HOUR = 600;
const QUIZ_COLS = ["Time", "Language", "Device", "Level", "How often", "Main drink", "Also drinks", "Milk", "Sweetness",
  "Taste x (light-rich)", "Taste y (sweet-bold)", "Taste moved", "When", "Weekend", "Budget (JPY per 30g)",
  "Tried: loved", "Tried: okay", "Tried: not for me", "Character", "Type label", "Hashtags", "Intensity %", "Monthly g",
  "Pick 1", "Pick 2", "Pick 3", "Questions answered", "Version", "Aromas", "Body", "Quiz ID"];
const MORE_SHEET = "Quiz more picks";
const MORE_COLS = ["Time", "Quiz ID", "Language", "Times asked", "Character", "Main drink", "Budget (JPY per 30g)",
  "Skipped 1", "Skipped 2", "Skipped 3", "New 1", "New 2", "New 3", "Version"];

function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (d.hp) return reply("ok");                                   // honeypot field filled in -> a bot
    if (d.kind === "quiz") return saveQuiz(d);
    if (d.kind === "quiz_more") return saveMore(d);
    const cache = CacheService.getScriptCache();
    const n = Number(cache.get("n") || 0);
    if (n >= MAX_PER_HOUR) return reply("busy");
    cache.put("n", String(n + 1), 3600);

    const text = String(d.text || "").slice(0, 2000).trim();
    if (!text) return reply("empty");

    const links = [];
    const images = Array.isArray(d.images) ? d.images.slice(0, MAX_IMAGES) : [];
    if (images.length) {
      const it = DriveApp.getFoldersByName(FOLDER_NAME);
      const folder = it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
      images.forEach(function (im, i) {
        const m = String(im || "").match(/^data:(image\/(png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
        if (!m) return;
        const bytes = Utilities.base64Decode(m[3]);
        if (bytes.length > MAX_IMAGE_BYTES) return;
        const ext = m[2] === "jpeg" ? "jpg" : m[2];
        const file = folder.createFile(Utilities.newBlob(bytes, m[1], "feedback-" + Date.now() + "-" + (i + 1) + "." + ext));
        links.push(file.getUrl());
      });
    }

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    if (sheet.getLastRow() === 0) sheet.appendRow(["Time", "Type", "Details", "Page", "Language", "Screen width", "Screenshots"]);
    sheet.appendRow([new Date(), safe(d.type, 40), safe(text, 2000), safe(d.page, 80), safe(d.lang, 5), safe(d.width, 8), links.join("\n")]);

    if (EMAIL_ME) {
      MailApp.sendEmail(Session.getEffectiveUser().getEmail(), "Matcha Watch feedback: " + safe(d.type, 40),
        text + "\n\nPage: " + safe(d.page, 80) + " · Language: " + safe(d.lang, 5) + (links.length ? "\n\nScreenshots:\n" + links.join("\n") : ""));
    }
    return reply("ok");
  } catch (err) {
    return reply("error");
  }
}

// One anonymous quiz result per row in the "Quiz results" tab (created on first use)
function saveQuiz(d) {
  const cache = CacheService.getScriptCache();
  const n = Number(cache.get("q") || 0);
  if (n >= QUIZ_MAX_PER_HOUR) return reply("busy");
  cache.put("q", String(n + 1), 3600);
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = book.getSheetByName(QUIZ_SHEET) || book.insertSheet(QUIZ_SHEET);
  if (sheet.getLastRow() === 0) { sheet.appendRow(QUIZ_COLS); sheet.setFrozenRows(1); }
  else if (sheet.getRange(1, QUIZ_COLS.length).getValue() !== QUIZ_COLS[QUIZ_COLS.length - 1]) {
    sheet.getRange(1, 1, 1, QUIZ_COLS.length).setValues([QUIZ_COLS]);   // headers for columns added later
  }
  const a = d.a || {}, r = d.r || {};
  const num = (v) => (typeof v === "number" && isFinite(v) ? v : "");
  const picks = Array.isArray(r.picks) ? r.picks.slice(0, 3) : [];
  sheet.appendRow([new Date(), safe(d.lang, 5), safe(d.device, 10), safe(a.level, 12), safe(a.freq, 12), safe(a.use1, 12), safe(a.use2, 12),
    safe(a.milk, 12), safe(a.sweet, 12), num(a.x), num(a.y), a.moved ? "yes" : "no", safe(a.time, 12), safe(a.wk, 12), num(a.budget),
    num(a.loved), num(a.ok), num(a.no), safe(r.character, 20), safe(r.type, 40), safe(r.tags, 120), num(r.intensity), num(r.month),
    safe(picks[0], 120), safe(picks[1], 120), safe(picks[2], 120), num(d.steps), safe(d.v, 20), safe(a.aroma, 40), safe(a.body, 10), safe(d.qid, 12)]);
  return reply("ok");
}

// One row each time someone asks for another set of picks on the results page
function saveMore(d) {
  const cache = CacheService.getScriptCache();
  const n = Number(cache.get("q") || 0);
  if (n >= QUIZ_MAX_PER_HOUR) return reply("busy");
  cache.put("q", String(n + 1), 3600);
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = book.getSheetByName(MORE_SHEET) || book.insertSheet(MORE_SHEET);
  if (sheet.getLastRow() === 0) { sheet.appendRow(MORE_COLS); sheet.setFrozenRows(1); }
  const num = (v) => (typeof v === "number" && isFinite(v) ? v : "");
  const b = Array.isArray(d.before) ? d.before.slice(0, 3) : [], f = Array.isArray(d.after) ? d.after.slice(0, 3) : [];
  sheet.appendRow([new Date(), safe(d.qid, 12), safe(d.lang, 5), num(d.round), safe(d.character, 20), safe(d.use1, 12), num(d.budget),
    safe(b[0], 120), safe(b[1], 120), safe(b[2], 120), safe(f[0], 120), safe(f[1], 120), safe(f[2], 120), safe(d.v, 20)]);
  return reply("ok");
}

// Stop text from being read as a spreadsheet formula (e.g. starting with "=")
function safe(v, max) {
  const s = String(v == null ? "" : v).slice(0, max);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function reply(s) {
  return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.TEXT);
}
