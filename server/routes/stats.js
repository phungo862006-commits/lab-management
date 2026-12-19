const express = require('express');
const db = require('../db');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

const isGlobalRole = (role) => role === 'ADMIN' || role === 'FINANCE';

// GET /api/stats/overview
router.get('/overview', async (req, res) => {
  try {
    const isGlobal = isGlobalRole(req.user.vai_tro);
    const params = isGlobal ? [] : [req.user.ma_co_so];
    const scopeWhere = isGlobal ? '' : 'WHERE p.ma_co_so = $1';

    // 1. Gom các chỉ số phiếu trong 1 câu query duy nhất
    const summarySql = `
      SELECT
        COUNT(*)::int AS tong_phieu,
        COUNT(*) FILTER (WHERE pbh.trang_thai IN ('OPEN', 'IN_PROGRESS', 'ESCALATED_FINANCE', 'WAITING_PARTS', 'FIXED_PENDING_CONFIRM'))::int AS dang_xu_ly,
        COUNT(*) FILTER (WHERE pbh.trang_thai = 'COMPLETED')::int AS da_hoan_thanh,
        COUNT(*) FILTER (WHERE pbh.trang_thai = 'CLOSED_UNREPAIRABLE')::int AS da_thanh_ly,
        COUNT(*) FILTER (WHERE pbh.bi_qua_han = TRUE)::int AS tong_qua_han_sla
      FROM phieu_bao_hong pbh
      JOIN may_tinh m ON pbh.ma_may = m.ma_may
      JOIN phong_thuc_hanh p ON m.ma_phong = p.ma_phong
      ${scopeWhere}
    `;

    // 2. Top 5 máy hay hỏng nhất
    const topMaySql = `
      SELECT m.so_hieu_may, p.ten_phong, COUNT(pbh.ma_phieu)::int AS so_lan_hong
      FROM phieu_bao_hong pbh
      JOIN may_tinh m ON pbh.ma_may = m.ma_may
      JOIN phong_thuc_hanh p ON m.ma_phong = p.ma_phong
      ${scopeWhere}
      GROUP BY m.ma_may, m.so_hieu_may, p.ten_phong
      ORDER BY so_lan_hong DESC
      LIMIT 5
    `;

    const [summaryRes, topMayRes] = await Promise.all([
      db.query(summarySql, params),
      db.query(topMaySql, params),
    ]);

    res.json({
      summary: summaryRes.rows[0],
      top_may_hong: topMayRes.rows,
    });
  } catch (err) {
    console.error('Lỗi thống kê:', err);
    res.status(500).json({ message: 'Lỗi lấy dữ liệu thống kê.' });
  }
});

module.exports = router;