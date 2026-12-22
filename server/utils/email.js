const nodemailer = require('nodemailer');
const db = require('../db');

let transporter = null;
let cachedAuthKey = '';

function getTransporter() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;

  if (!user || !pass) {
    return null;
  }

  const authKey = `${user}:${pass}`;
  if (!transporter || cachedAuthKey !== authKey) {
    const port = Number(process.env.SMTP_PORT || 587);
    const secure = port === 465;

    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port,
      secure,
      requireTLS: !secure,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      auth: { user, pass },
    });
    cachedAuthKey = authKey;
  }

  return transporter;
}

function buildFallbackText(html = '') {
  return String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Gửi email bất đồng bộ (fire-and-forget), nhận 1 email hoặc mảng email.
 * Không throw lỗi để tránh làm sập luồng chính.
 */
function sendEmailAsync({ to, subject, text, html }) {
  const recipients = [
    ...new Set(
      (Array.isArray(to) ? to : [to])
        .map((e) => e && String(e).trim())
        .filter(Boolean)
    ),
  ];
  if (recipients.length === 0) return;

  const client = getTransporter();
  const plainText = text || buildFallbackText(html);

  if (!client) {
    console.log(`[MOCK EMAIL] To: ${recipients.join(', ')} | Subject: ${subject}\n${plainText}`);
    return;
  }

  client
    .sendMail({
      from: `"Lab Manager" <${process.env.GMAIL_USER}>`,
      to: recipients.join(', '),
      subject,
      text: plainText,
      html,
    })
    .catch((err) => {
      console.error('[EMAIL ERROR]', err.message, {
        code: err.code,
        command: err.command,
        responseCode: err.responseCode,
      });
    });
}

/**
 * Lấy danh sách email đang hoạt động theo vai trò (và cơ sở nếu có).
 */
async function getEmailsByRole(vaiTro, maCoSo = null) {
  const params = [vaiTro];
  let sql = `SELECT email FROM nguoi_dung WHERE vai_tro = $1 AND dang_hoat_dong = TRUE`;

  if (maCoSo != null) {
    params.push(maCoSo);
    sql += ` AND ma_co_so = $2`;
  }

  const queryFn = typeof db.query === 'function' ? db.query.bind(db) : db.pool.query.bind(db.pool);
  const { rows } = await queryFn(sql, params);
  return [...new Set(rows.map((r) => r.email).filter(Boolean))];
}

module.exports = { sendEmailAsync, getEmailsByRole };