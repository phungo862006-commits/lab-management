const express = require('express');
const db = require('../db');
const { authMiddleware, requireRoles } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

const isGlobalRole = (role) => role === 'ADMIN' || role === 'FINANCE';

// ================= 1. CƠ SỞ =================
router.get('/co-so', async (req, res) => {
  try {
    const sql = isGlobalRole(req.user.vai_tro)
      ? 'SELECT * FROM co_so ORDER BY ma_co_so'
      : 'SELECT * FROM co_so WHERE ma_co_so = $1 AND dang_hoat_dong = TRUE';
    const params = isGlobalRole(req.user.vai_tro) ? [] : [req.user.ma_co_so];
    const { rows } = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Lỗi lấy danh sách cơ sở.' });
  }
});

router.post('/co-so', requireRoles('ADMIN'), async (req, res) => {
  const { ten_co_so, dia_chi } = req.body;
  if (!ten_co_so) return res.status(400).json({ message: 'Thiếu tên cơ sở.' });

  try {
    const { rows } = await db.query(
      'INSERT INTO co_so (ten_co_so, dia_chi) VALUES ($1, $2) RETURNING *',
      [ten_co_so.trim(), dia_chi || null]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Tên cơ sở đã tồn tại.' });
    res.status(500).json({ message: 'Lỗi tạo cơ sở.' });
  }
});

router.patch('/co-so/:id', requireRoles('ADMIN'), async (req, res) => {
  const { ten_co_so, dia_chi, dang_hoat_dong } = req.body;
  try {
    const { rows } = await db.query(
      `UPDATE co_so
       SET ten_co_so = COALESCE($1, ten_co_so),
           dia_chi = COALESCE($2, dia_chi),
           dang_hoat_dong = COALESCE($3, dang_hoat_dong),
           ngay_cap_nhat = NOW()
       WHERE ma_co_so = $4
       RETURNING *`,
      [ten_co_so, dia_chi, dang_hoat_dong, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Không tìm thấy cơ sở.' });
    res.json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Tên cơ sở đã tồn tại.' });
    res.status(500).json({ message: 'Lỗi cập nhật cơ sở.' });
  }
});

// ================= 2. PHÒNG THỰC HÀNH =================
router.get('/phong', async (req, res) => {
  try {
    const maCoSo = isGlobalRole(req.user.vai_tro) ? req.query.ma_co_so : req.user.ma_co_so;
    const sql = maCoSo
      ? 'SELECT * FROM phong_thuc_hanh WHERE ma_co_so = $1 ORDER BY ma_phong'
      : 'SELECT * FROM phong_thuc_hanh ORDER BY ma_co_so, ma_phong';
    const { rows } = await db.query(sql, maCoSo ? [maCoSo] : []);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Lỗi lấy danh sách phòng.' });
  }
});

router.post('/phong', requireRoles('ADMIN'), async (req, res) => {
  const { ma_co_so, ten_phong } = req.body;
  if (!ma_co_so || !ten_phong) {
    return res.status(400).json({ message: 'Thiếu mã cơ sở hoặc tên phòng.' });
  }

  try {
    const { rows } = await db.query(
      'INSERT INTO phong_thuc_hanh (ma_co_so, ten_phong) VALUES ($1, $2) RETURNING *',
      [ma_co_so, ten_phong.trim()]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Tên phòng đã tồn tại trong cơ sở này.' });
    if (err.code === '23503') return res.status(400).json({ message: 'Cơ sở không tồn tại.' });
    res.status(500).json({ message: 'Lỗi tạo phòng.' });
  }
});

router.patch('/phong/:id', requireRoles('ADMIN'), async (req, res) => {
  const { ten_phong, dang_hoat_dong } = req.body;
  try {
    const { rows } = await db.query(
      `UPDATE phong_thuc_hanh
       SET ten_phong = COALESCE($1, ten_phong),
           dang_hoat_dong = COALESCE($2, dang_hoat_dong),
           ngay_cap_nhat = NOW()
       WHERE ma_phong = $3
       RETURNING *`,
      [ten_phong, dang_hoat_dong, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Không tìm thấy phòng.' });
    res.json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Tên phòng bị trùng.' });
    res.status(500).json({ message: 'Lỗi cập nhật phòng.' });
  }
});

// ================= 3. MÁY TÍNH =================
router.get('/may-tinh', async (req, res) => {
  try {
    const conditions = [];
    const params = [];

    if (!isGlobalRole(req.user.vai_tro)) {
      params.push(req.user.ma_co_so);
      conditions.push(`p.ma_co_so = $${params.length}`);
    }
    if (req.query.ma_phong) {
      params.push(req.query.ma_phong);
      conditions.push(`m.ma_phong = $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    // Suy ra trạng thái máy trực tiếp từ phiếu chưa đóng
    const sql = `
      SELECT m.*, p.ten_phong, p.ma_co_so,
             pbh.ma_phieu AS ma_phieu_dang_mo,
             COALESCE(pbh.trang_thai, 'BINH_THUONG') AS trang_thai_hien_tai
      FROM may_tinh m
      JOIN phong_thuc_hanh p ON m.ma_phong = p.ma_phong
      LEFT JOIN phieu_bao_hong pbh
        ON pbh.ma_may = m.ma_may
       AND pbh.trang_thai NOT IN ('COMPLETED', 'CLOSED_UNREPAIRABLE')
      ${where}
      ORDER BY m.ma_phong, m.so_hieu_may
    `;
    const { rows } = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Lỗi lấy danh sách máy tính.' });
  }
});

router.post('/may-tinh', requireRoles('ADMIN'), async (req, res) => {
  const { ma_phong, so_hieu_may } = req.body;
  if (!ma_phong || !so_hieu_may) {
    return res.status(400).json({ message: 'Thiếu mã phòng hoặc số hiệu máy.' });
  }

  try {
    const { rows } = await db.query(
      'INSERT INTO may_tinh (ma_phong, so_hieu_may) VALUES ($1, $2) RETURNING *',
      [ma_phong, so_hieu_may.trim()]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Số hiệu máy đã tồn tại trong phòng này.' });
    if (err.code === '23503') return res.status(400).json({ message: 'Phòng không tồn tại.' });
    res.status(500).json({ message: 'Lỗi tạo máy tính.' });
  }
});

router.patch('/may-tinh/:id', requireRoles('ADMIN'), async (req, res) => {
  const { so_hieu_may, dang_hoat_dong } = req.body;
  try {
    const { rows } = await db.query(
      `UPDATE may_tinh
       SET so_hieu_may = COALESCE($1, so_hieu_may),
           dang_hoat_dong = COALESCE($2, dang_hoat_dong),
           ngay_cap_nhat = NOW()
       WHERE ma_may = $3
       RETURNING *`,
      [so_hieu_may, dang_hoat_dong, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Không tìm thấy máy tính.' });
    res.json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Số hiệu máy bị trùng.' });
    res.status(500).json({ message: 'Lỗi cập nhật máy tính.' });
  }
});

module.exports = router;