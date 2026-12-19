const db = require('../db');

// Gửi email bất đồng bộ (không throw lỗi làm sập luồng chính)
function sendEmailAsync({ to, subject, html }) {
  const recipients = (Array.isArray(to) ? to : [to]).filter(Boolean);
  if (recipients.length === 0) return;

  // Chế độ test local khi chưa có API key
  if (!process.env.RESEND_API_KEY) {
    console.log(`[EMAIL MOCK] To: ${recipients.join(', ')} | Subject: ${subject}`);
    return;
  }

  fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || 'Lab Manager <onboarding@resend.dev>',
      to: recipients,
      subject,
      html,
    }),
  })
    .then(async (res) => {
      if (!res.ok) {
        console.error('[EMAIL ERROR]', res.status, await res.text());
      }
    })
    .catch((err) => console.error('[EMAIL NETWORK ERROR]', err.message));
}

// Helper lấy danh sách email theo vai trò (và cơ sở nếu cần)
async function getEmailsByRole(vaiTro, maCoSo = null) {
  const sql = maCoSo
    ? `SELECT email FROM nguoi_dung WHERE vai_tro = $1 AND ma_co_so = $2 AND dang_hoat_dong = TRUE`
    : `SELECT email FROM nguoi_dung WHERE vai_tro = $1 AND dang_hoat_dong = TRUE`;
  const { rows } = await db.query(sql, maCoSo ? [vaiTro, maCoSo] : [vaiTro]);
  return rows.map((r) => r.email);
}

module.exports = { sendEmailAsync, getEmailsByRole };