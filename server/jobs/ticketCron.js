const cron = require('node-cron');
const db = require('../db');
const { subtractBusinessHours } = require('../utils/sla');
const { sendEmailAsync, getEmailsByRole } = require('../utils/email');

// Job 1: Quét phiếu quá hạn SLA 24h -> đẩy lên ESCALATED_FINANCE
async function escalateOverdueTickets() {
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');

    // Atomic Update: Chỉ cập nhật đúng các phiếu đang OPEN/IN_PROGRESS và đã quá han_xu_ly
    const { rows: overdueTickets } = await client.query(`
      UPDATE phieu_bao_hong
      SET trang_thai = 'ESCALATED_FINANCE',
          bi_qua_han = TRUE,
          ngay_cap_nhat = NOW()
      WHERE trang_thai IN ('OPEN', 'IN_PROGRESS')
        AND han_xu_ly <= NOW()
      RETURNING ma_phieu, ma_may
    `);

    for (const t of overdueTickets) {
      await client.query(
        `INSERT INTO nhat_ky_phieu (ma_phieu, ma_nguoi_dung, hanh_dong, ghi_chu)
         VALUES ($1, NULL, 'QUA_HAN_SLA', 'Hệ thống tự động đẩy lên Tài vụ do quá hạn SLA 24h')`,
        [t.ma_phieu]
      );
    }

    await client.query('COMMIT');

    if (overdueTickets.length > 0) {
      console.log(`[CRON] Đã đẩy ${overdueTickets.length} phiếu quá hạn lên Tài vụ.`);
      const financeEmails = await getEmailsByRole('FINANCE');
      const ids = overdueTickets.map((t) => `#${t.ma_phieu}`).join(', ');
      sendEmailAsync({
        to: financeEmails,
        subject: `[Cảnh báo SLA] ${overdueTickets.length} phiếu quá hạn đã đẩy lên Tài vụ`,
        html: `<p>Các phiếu sau đã quá hạn 24h hành chính và được hệ thống tự động chuyển sang <b>ESCALATED_FINANCE</b>: ${ids}</p>`,
      });
    }
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[CRON ERROR - escalateOverdueTickets]', err.message);
  } finally {
    client.release();
  }
}

// Job 2: Tự đóng phiếu FIXED_PENDING_CONFIRM sau 48h hành chính không phản hồi
async function autoClosePendingTickets() {
  const cutoffDate = subtractBusinessHours(new Date(), 48);
  const client = await db.pool.connect();

  try {
    await client.query('BEGIN');

    const { rows: closedTickets } = await client.query(
      `UPDATE phieu_bao_hong
       SET trang_thai = 'COMPLETED',
           ngay_xac_nhan = NOW(),
           ngay_cap_nhat = NOW()
       WHERE trang_thai = 'FIXED_PENDING_CONFIRM'
         AND ngay_sua_xong <= $1
       RETURNING ma_phieu`,
      [cutoffDate]
    );

    for (const t of closedTickets) {
      await client.query(
        `INSERT INTO nhat_ky_phieu (ma_phieu, ma_nguoi_dung, hanh_dong, ghi_chu)
         VALUES ($1, NULL, 'TU_DONG_DONG', 'Hệ thống tự động đóng sau 48h hành chính không phản hồi')`,
        [t.ma_phieu]
      );
    }

    await client.query('COMMIT');
    if (closedTickets.length > 0) {
      console.log(`[CRON] Đã tự động đóng ${closedTickets.length} phiếu chờ xác nhận.`);
    }
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[CRON ERROR - autoClosePendingTickets]', err.message);
  } finally {
    client.release();
  }
}

function startTicketCronJobs() {
  // Chạy mỗi 5 phút một lần
  cron.schedule('*/5 * * * *', async () => {
    await escalateOverdueTickets();
    await autoClosePendingTickets();
  });
  console.log('Đã khởi động Cron Job quét SLA & tự đóng phiếu (mỗi 5 phút).');
}

module.exports = { startTicketCronJobs, escalateOverdueTickets, autoClosePendingTickets };