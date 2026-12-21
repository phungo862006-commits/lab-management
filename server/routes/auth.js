const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { authMiddleware } = require('../middleware/auth');
const { validatePassword } = require('../utils/password');

const router = express.Router();

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, mat_khau } = req.body;
  if (!email || !mat_khau) {
    return res.status(400).json({ message: 'Vui lòng nhập email và mật khẩu.' });
  }

  try {
    const { rows } = await db.query(
      `SELECT ma_nguoi_dung, ma_co_so, ho_ten, email, vai_tro, mat_khau_ma_hoa, dang_hoat_dong
       FROM nguoi_dung
       WHERE email = $1`,
      [email.trim().toLowerCase()]
    );

    const user = rows[0];
    if (!user) {
      return res.status(401).json({ message: 'Sai email hoặc mật khẩu.' });
    }
    if (!user.dang_hoat_dong) {
      return res.status(403).json({ message: 'Tài khoản đã bị khóa.' });
    }

    const khopMatKhau = await bcrypt.compare(mat_khau, user.mat_khau_ma_hoa);
    if (!khopMatKhau) {
      return res.status(401).json({ message: 'Sai email hoặc mật khẩu.' });
    }

    const token = jwt.sign(
      { ma_nguoi_dung: user.ma_nguoi_dung, vai_tro: user.vai_tro },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: {
        ma_nguoi_dung: user.ma_nguoi_dung,
        ma_co_so: user.ma_co_so,
        ho_ten: user.ho_ten,
        email: user.email,
        vai_tro: user.vai_tro,
      },
    });
  } catch (err) {
    console.error('Lỗi đăng nhập:', err);
    res.status(500).json({ message: 'Lỗi máy chủ.' });
  }
});

// GET /api/auth/me (Test authMiddleware)
router.get('/me', authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

// PATCH /api/auth/change-password
router.patch('/change-password', authMiddleware, async (req, res) => {
  const { mat_khau_cu, mat_khau_moi } = req.body;
  if (!mat_khau_cu || !mat_khau_moi) {
    return res.status(400).json({ message: 'Vui lòng nhập đầy đủ mật khẩu cũ và mật khẩu mới.' });
  }

  const passwordError = validatePassword(mat_khau_moi);
  if (passwordError) {
    return res.status(400).json({ message: passwordError });
  }

  if (mat_khau_cu === mat_khau_moi) {
    return res.status(400).json({ message: 'Mật khẩu mới không được trùng mật khẩu cũ.' });
  }

  try {
    const { rows } = await db.query(
      'SELECT mat_khau_ma_hoa FROM nguoi_dung WHERE ma_nguoi_dung = $1',
      [req.user.ma_nguoi_dung]
    );

    if (!rows[0]) {
      return res.status(404).json({ message: 'Không tìm thấy tài khoản.' });
    }

    const khop = await bcrypt.compare(mat_khau_cu, rows[0].mat_khau_ma_hoa);
    if (!khop) {
      return res.status(400).json({ message: 'Mật khẩu hiện tại không đúng.' });
    }

    const hashMoi = await bcrypt.hash(mat_khau_moi, 10);
    await db.query(
      `UPDATE nguoi_dung
       SET mat_khau_ma_hoa = $1, ngay_cap_nhat = NOW()
       WHERE ma_nguoi_dung = $2`,
      [hashMoi, req.user.ma_nguoi_dung]
    );

    res.json({ message: 'Đổi mật khẩu thành công.' });
  } catch (err) {
    console.error('Lỗi đổi mật khẩu:', err);
    res.status(500).json({ message: 'Lỗi máy chủ.' });
  }
});

module.exports = router;