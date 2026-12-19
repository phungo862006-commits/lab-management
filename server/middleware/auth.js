const jwt = require('jsonwebtoken');
const db = require('../db');

async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Thiếu token xác thực.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);

    const { rows } = await db.query(
      `SELECT ma_nguoi_dung, ma_co_so, ho_ten, email, vai_tro, dang_hoat_dong
       FROM nguoi_dung
       WHERE ma_nguoi_dung = $1`,
      [payload.ma_nguoi_dung]
    );

    const user = rows[0];
    if (!user || !user.dang_hoat_dong) {
      return res.status(403).json({ message: 'Tài khoản không tồn tại hoặc đã bị khóa.' });
    }

    req.user = user; // Chứa sẵn ma_co_so và vai_tro để chống IDOR ở các route sau
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Token không hợp lệ hoặc đã hết hạn.' });
  }
}

// Middleware phụ để kiểm tra vai trò (RBAC)
function requireRoles(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.vai_tro)) {
      return res.status(403).json({ message: 'Bạn không có quyền thực hiện thao tác này.' });
    }
    next();
  };
}

module.exports = { authMiddleware, requireRoles };