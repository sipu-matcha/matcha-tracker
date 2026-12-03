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
 */

const FOLDER_NAME = "Matcha Watch feedback images";
const EMAIL_ME = true;          // set to false if you don't want an email for each report
const MAX_PER_HOUR = 60;        // simple flood protection
const MAX_IMAGES = 3;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (d.hp) return reply("ok");                                   // honeypot field filled in -> a bot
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

// Stop text from being read as a spreadsheet formula (e.g. starting with "=")
function safe(v, max) {
  const s = String(v == null ? "" : v).slice(0, max);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function reply(s) {
  return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.TEXT);
}
