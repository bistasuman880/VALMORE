/**
 * VALMORÉ — Gmail relay (Google Apps Script)
 * Lets the website send order emails from YOUR Gmail over HTTPS.
 *
 * Setup (once):
 *  1. Go to https://script.google.com → New project → delete the sample code → paste this file.
 *  2. Replace PASTE_YOUR_MAIL_SECRET_HERE below with the MAIL_SECRET value from your .env file.
 *  3. Deploy → New deployment → type "Web app"
 *       Execute as: Me      Who has access: Anyone
 *     → Deploy → Authorize access (choose your Gmail, Advanced → Go to project → Allow).
 *  4. Copy the "Web app URL" (ends with /exec) and put it in MAIL_WEBHOOK_URL.
 */
const SECRET = "PASTE_YOUR_MAIL_SECRET_HERE";

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (!d.secret || d.secret !== SECRET) return reply({ ok: false, error: "forbidden" });
    MailApp.sendEmail({
      to: d.to,
      subject: d.subject,
      htmlBody: d.html,
      name: d.fromName || "Valmoré",
      replyTo: d.replyTo || undefined,
    });
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  }
}

function doGet() {
  return reply({ ok: true, service: "Valmoré mail relay", quotaLeft: MailApp.getRemainingDailyQuota() });
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
