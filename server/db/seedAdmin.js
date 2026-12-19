const bcrypt = require('bcryptjs');
const db = require('./index');

async function seedAdmin() {
  const email = 'admin@lab.local';
  const matKhau = 'Admin@123';
  const hash = await bcrypt.hash(matKhau, 10);

  const sql = `
    INSERT INTO nguoi_dung (ho_ten, email, vai_tro, mat_khau_ma_hoa)
    VALUES ($1, $2, 'ADMIN', $3)
    ON CONFLICT (email) DO NOTHING
    RETURNING ma_nguoi_dung, email, vai_tro;
  `;

  const { rows } = await db.query(sql, ['Quản trị hệ thống', email, hash]);
  if (rows.length > 0) {
    console.log('Đã tạo Admin gốc:', rows[0]);
  } else {
    console.log('Admin gốc đã tồn tại, bỏ qua.');
  }
  process.exit(0);
}

seedAdmin().catch((err) => {
  console.error('Lỗi seed Admin:', err.message);
  process.exit(1);
});