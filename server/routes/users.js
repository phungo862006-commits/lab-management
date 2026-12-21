const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { authMiddleware, requireRoles } = require('../middleware/auth');
const { validatePassword } = require('../utils/password');

const router = express.Router();
router.use(authMiddleware, requireRoles('ADMIN', 'ENGINEER'));

// Hàm kiểm tra giới hạn 3 STAFF đang hoạt động trong 1 cơ sở
async function countActiveStaff(maCoSo) {
  const { rows } = await db.query(
    `SELECT COUNT(*)::int AS total
     FROM nguoi_dung
     WHERE vai_tro = 'STAFF' AND ma_co_so = $1 AND dang_hoat_dong = TRUE`,
    [maCoSo]
  );
  return rows[0].total;
}

// GET /api/users
router.get('/', async (req, res) => {
  try {
    const isAdmin = req.user.vai_tro === 'ADMIN';
    const sql = isAdmin
      ? `SELECT ma_nguoi_dung, ma_co_so, ho_ten, email, vai_tro, dang_hoat_dong, ngay_tao
         FROM nguoi_dung ORDER BY ma_nguoi_dung`
      : `SELECT ma_nguoi_dung, ma_co_so, ho_ten, email, vai_tro, dang_hoat_dong, ngay_tao
         FROM nguoi_dung
         WHERE vai_tro = 'STAFF' AND ma_co_so = $1
         ORDER BY ma_nguoi_dung`;
    const { rows } = await db.query(sql, isAdmin ? [] : [req.user.ma_co_so]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Lỗi lấy danh sách tài khoản.' });
  }
});

// POST /api/users
router.post('/', async (req, res) => {
  const { ho_ten, email, mat_khau, vai_tro, ma_co_so } = req.body;
  if (!ho_ten || !email || !mat_khau || !vai_tro) {
    return res.status(400).json({ message: 'Thiếu thông tin bắt buộc.' });
  }

  const passwordError = validatePassword(mat_khau);
  if (passwordError) {
    return res.status(400).json({ message: passwordError });
  }

  let targetRole = vai_tro;
  let targetCoSo = ma_co_so || null;

  if (req.user.vai_tro === 'ADMIN') {
    if (!['FINANCE', 'ENGINEER', 'TEACHER'].includes(targetRole)) {
      return res.status(400).json({ message: 'Admin chỉ tạo tài khoản FINANCE, ENGINEER hoặc TEACHER.' });
    }
    if (targetRole === 'FINANCE') targetCoSo = null;
    else if (!targetCoSo) return res.status(400).json({ message: 'Vai trò này bắt buộc phải chọn cơ sở.' });
  } else {
    // ENGINEER chỉ được tạo STAFF thuộc cơ sở của chính mình
    if (targetRole !== 'STAFF') {
      return res.status(403).json({ message: 'Kỹ sư chỉ được tạo tài khoản STAFF.' });
    }
    targetCoSo = req.user.ma_co_so;
    const activeCount = await countActiveStaff(targetCoSo);
    if (activeCount >= 3) {
      return res.status(400).json({ message: 'Cơ sở đã đạt tối đa 3 STAFF đang hoạt động.' });
    }
  }

  try {
    const hash = await bcrypt.hash(mat_khau, 10);
    const { rows } = await db.query(
      `INSERT INTO nguoi_dung (ma_co_so, nguoi_tao_id, ho_ten, email, vai_tro, mat_khau_ma_hoa)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING ma_nguoi_dung, ma_co_so, ho_ten, email, vai_tro, dang_hoat_dong`,
      [targetCoSo, req.user.ma_nguoi_dung, ho_ten.trim(), email.trim().toLowerCase(), targetRole, hash]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Email đã được sử dụng.' });
    if (err.code === '23503') return res.status(400).json({ message: 'Cơ sở không tồn tại.' });
    res.status(500).json({ message: 'Lỗi tạo tài khoản.' });
  }
});

// PATCH /api/users/:id/trang-thai (Khóa / Mở khóa tài khoản)
router.patch('/:id/trang-thai', async (req, res) => {
  const { dang_hoat_dong } = req.body;
  if (typeof dang_hoat_dong !== 'boolean') {
    return res.status(400).json({ message: 'dang_hoat_dong phải là true hoặc false.' });
  }
  if (Number(req.params.id) === req.user.ma_nguoi_dung) {
    return res.status(400).json({ message: 'Không thể tự khóa tài khoản của chính mình.' });
  }

  try {
    const { rows: found } = await db.query(
      'SELECT ma_nguoi_dung, vai_tro, ma_co_so, dang_hoat_dong FROM nguoi_dung WHERE ma_nguoi_dung = $1',
      [req.params.id]
    );
    const target = found[0];
    if (!target) return res.status(404).json({ message: 'Không tìm thấy người dùng.' });

    if (req.user.vai_tro === 'ENGINEER') {
      if (target.vai_tro !== 'STAFF' || target.ma_co_so !== req.user.ma_co_so) {
        return res.status(403).json({ message: 'Bạn chỉ được khóa/mở khóa STAFF thuộc cơ sở mình.' });
      }
      // Chặn mở khóa vượt quá 3 STAFF
      if (dang_hoat_dong === true && target.dang_hoat_dong === false) {
        const activeCount = await countActiveStaff(req.user.ma_co_so);
        if (activeCount >= 3) {
          return res.status(400).json({ message: 'Cơ sở đã đủ 3 STAFF đang hoạt động, không thể mở khóa thêm.' });
        }
      }
    }

    const { rows } = await db.query(
      `UPDATE nguoi_dung
       SET dang_hoat_dong = $1, ngay_cap_nhat = NOW()
       WHERE ma_nguoi_dung = $2
       RETURNING ma_nguoi_dung, ho_ten, email, vai_tro, dang_hoat_dong`,
      [dang_hoat_dong, req.params.id]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Lỗi cập nhật trạng thái tài khoản.' });
  }
});

module.exports = router;