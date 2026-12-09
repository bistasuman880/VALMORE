/* ============================================================
   VALMORÉ — email sending
   1. MAIL_WEBHOOK_URL + MAIL_SECRET → your Gmail sends via a Google Apps
      Script over HTTPS (works on Render's free plan, which blocks SMTP)
   2. GMAIL_USER + GMAIL_APP_PASSWORD → Gmail SMTP (fine on your own PC)
   3. neither → emails are skipped (orders are still saved)
   ============================================================ */
const WEBHOOK = process.env.MAIL_WEBHOOK_URL || "";
const SECRET = process.env.MAIL_SECRET || "";
const GMAIL_USER = process.env.GMAIL_USER || "";
const GMAIL_APP_PASSWORD = (process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, "");

let smtp = null;
if (!WEBHOOK && GMAIL_USER && GMAIL_APP_PASSWORD) {
  smtp = require("nodemailer").createTransport({ service: "gmail", auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD } });
}

const mode = WEBHOOK && SECRET ? "Google Apps Script (HTTPS)" : smtp ? "Gmail SMTP" : null;

/** send({ to, subject, html, replyTo, fromName }) */
async function send(msg) {
  if (WEBHOOK && SECRET) {
    const res = await fetch(WEBHOOK, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...msg, secret: SECRET }),
      redirect: "follow",
    });
    const text = await res.text();
    let data; try { data = JSON.parse(text); } catch { data = null; }
    if (!res.ok || !data || !data.ok) throw new Error("Mail relay error: " + (data?.error || text.slice(0, 120)));
    return;
  }
  if (smtp) {
    await smtp.sendMail({ from: `"${msg.fromName || "Valmoré"}" <${GMAIL_USER}>`, to: msg.to, replyTo: msg.replyTo, subject: msg.subject, html: msg.html });
    return;
  }
  throw new Error("Email is not configured");
}

module.exports = { send, mode };
