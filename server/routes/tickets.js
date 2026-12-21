const express = require('express');
const db = require('../db');
const { authMiddleware, requireRoles } = require('../middleware/auth');
const { addBusinessHours } = require('../utils/sla');
const { sendEmailAsync, getEmailsByRole } = require('../utils/email');

const router = express.Router();
router.use(authMiddleware);

const isGlobalRole = (role) => role === 'ADMIN' || role === 'FINANCE';

// Hàm dùng chung: Lấy phiếu kèm ma_co_so để kiểm tra IDOR
async function getTicketWithScope(client, maPhieu, user) {
  const { rows } = await client.query(
    `SELECT pbh.*, m.so_hieu_may, m.ma_phong, p.ten_phong, p.ma_co_so
     FROM phieu_bao_hong pbh
     JOIN may_tinh m ON pbh.ma_may = m.ma_may
     JOIN phong_thuc_hanh p ON m.ma_phong = p.ma_phong
     WHERE pbh.ma_phieu = $1`,
    [maPhieu]
  );
  const ticket = rows[0];
  if (!ticket) return { error: 404, message: 'Không tìm thấy phiếu.' };

  if (!isGlobalRole(user.vai_tro) && ticket.ma_co_so !== user.ma_co_so) {
    return { error: 403, message: 'Bạn không có quyền truy cập phiếu của cơ sở khác.' };
  }
  return { ticket };
}

// 1. GET /api/tickets — Danh sách phiếu (tự lọc theo cơ sở)
router.get('/', async (req, res) => {
  try {
    const conditions = [];
    const params = [];

    if (!isGlobalRole(req.user.vai_tro)) {
      params.push(req.user.ma_co_so);
      conditions.push(`p.ma_co_so = $${params.length}`);
    }
    if (req.query.trang_thai) {
      params.push(req.query.trang_thai);
      conditions.push(`pbh.trang_thai = $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await db.query(
      `SELECT pbh.*, m.so_hieu_may, p.ten_phong, p.ma_co_so,
              nb.ho_ten AS ten_nguoi_bao, ns.ho_ten AS ten_nguoi_sua
       FROM phieu_bao_hong pbh
       JOIN may_tinh m ON pbh.ma_may = m.ma_may
       JOIN phong_thuc_hanh p ON m.ma_phong = p.ma_phong
       JOIN nguoi_dung nb ON pbh.nguoi_bao_id = nb.ma_nguoi_dung
       LEFT JOIN nguoi_dung ns ON pbh.nguoi_sua_id = ns.ma_nguoi_dung
       ${where}
       ORDER BY pbh.ngay_tao DESC`,
      params
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Lỗi lấy danh sách phiếu.' });
  }
});

// 2. GET /api/tickets/:id — Chi tiết phiếu + Nhật ký
router.get('/:id', async (req, res) => {
  try {
    const { ticket, error, message } = await getTicketWithScope(db, req.params.id, req.user);
    if (error) return res.status(error).json({ message });

    const { rows: logs } = await db.query(
      `SELECT nk.*, nd.ho_ten
       FROM nhat_ky_phieu nk
       LEFT JOIN nguoi_dung nd ON nk.ma_nguoi_dung = nd.ma_nguoi_dung
       WHERE nk.ma_phieu = $1
       ORDER BY nk.ngay_tao ASC`,
      [req.params.id]
    );
    res.json({ ...ticket, nhat_ky: logs });
  } catch (err) {
    res.status(500).json({ message: 'Lỗi lấy chi tiết phiếu.' });
  }
});

// 3. POST /api/tickets — TEACHER tạo phiếu báo hỏng (OPEN)
router.post('/', requireRoles('TEACHER'), async (req, res) => {
  const { ma_may, mo_ta_loi } = req.body;
  if (!ma_may || !mo_ta_loi?.trim()) {
    return res.status(400).json({ message: 'Thiếu mã máy hoặc mô tả lỗi.' });
  }

  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');

    // Chống IDOR: Kiểm tra máy có thuộc cơ sở của Giáo viên và còn hoạt động không
    const { rows: mayRows } = await client.query(
      `SELECT m.ma_may, m.so_hieu_may, m.dang_hoat_dong, p.ma_co_so, p.ten_phong
       FROM may_tinh m
       JOIN phong_thuc_hanh p ON m.ma_phong = p.ma_phong
       WHERE m.ma_may = $1`,
      [ma_may]
    );
    const may = mayRows[0];
    if (!may || !may.dang_hoat_dong) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Máy tính không tồn tại hoặc đã thanh lý.' });
    }
    if (may.ma_co_so !== req.user.ma_co_so) {
      await client.query('ROLLBACK');
      return res.status(403).json({ message: 'Không thể báo hỏng máy thuộc cơ sở khác.' });
    }

    const hanXuLy = addBusinessHours(new Date(), 24);
    const cleanDesc = mo_ta_loi.trim();
    const { rows: ticketRows } = await client.query(
      `INSERT INTO phieu_bao_hong (ma_may, nguoi_bao_id, mo_ta_loi, trang_thai, han_xu_ly)
       VALUES ($1, $2, $3, 'OPEN', $4)
       RETURNING *`,
      [ma_may, req.user.ma_nguoi_dung, cleanDesc, hanXuLy]
    );

    const createdTicket = ticketRows[0];
    await client.query(
      `INSERT INTO nhat_ky_phieu (ma_phieu, ma_nguoi_dung, hanh_dong, ghi_chu)
       VALUES ($1, $2, 'TAO_PHIEU', $3)`,
      [createdTicket.ma_phieu, req.user.ma_nguoi_dung, cleanDesc]
    );

    await client.query('COMMIT');

    getEmailsByRole('ENGINEER', may.ma_co_so)
      .then((emails) => {
        sendEmailAsync({
          to: emails,
          subject: `[Báo hỏng] ${may.so_hieu_may} - ${may.ten_phong}`,
          text: `Giáo viên ${req.user.ho_ten} vừa báo hỏng máy ${may.so_hieu_may} (${may.ten_phong}).\nMô tả lỗi: ${cleanDesc}\nVui lòng vào hệ thống để tiếp nhận hoặc giao cho nhân viên.`,
          html: `<p>Giáo viên <b>${req.user.ho_ten}</b> vừa báo hỏng máy <b>${may.so_hieu_may}</b> (${may.ten_phong}).</p><p>Lỗi: ${cleanDesc}</p>`,
        });
      })
      .catch((err) => console.error('[EMAIL LOOKUP ERROR]', err.message));

    res.status(201).json(createdTicket);
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return res.status(409).json({
        message: 'Máy này đang có phiếu báo hỏng chưa đóng. Vui lòng thêm ghi chú vào phiếu hiện tại.',
      });
    }
    res.status(500).json({ message: 'Lỗi tạo phiếu báo hỏng.' });
  } finally {
    client.release();
  }
});

// 4. POST /api/tickets/:id/ghi-chu — Thêm ghi chú vào phiếu đang mở
router.post('/:id/ghi-chu', async (req, res) => {
  const { ghi_chu } = req.body;
  if (!ghi_chu?.trim()) return res.status(400).json({ message: 'Nội dung ghi chú không được trống.' });

  try {
    const { ticket, error, message } = await getTicketWithScope(db, req.params.id, req.user);
    if (error) return res.status(error).json({ message });

    if (['COMPLETED', 'CLOSED_UNREPAIRABLE'].includes(ticket.trang_thai)) {
      return res.status(400).json({ message: 'Phiếu đã đóng, không thể thêm ghi chú.' });
    }

    const { rows } = await db.query(
      `INSERT INTO nhat_ky_phieu (ma_phieu, ma_nguoi_dung, hanh_dong, ghi_chu)
       VALUES ($1, $2, 'THEM_GHI_CHU', $3)
       RETURNING *`,
      [ticket.ma_phieu, req.user.ma_nguoi_dung, ghi_chu.trim()]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Lỗi thêm ghi chú.' });
  }
});

// 5. PATCH /api/tickets/:id/nhan-viec — ENGINEER nhận tự sửa hoặc giao cho STAFF
router.patch('/:id/nhan-viec', requireRoles('ENGINEER'), async (req, res) => {
  const targetAssigneeId = req.body?.nguoi_sua_id || req.body?.ma_nhan_vien || req.user.ma_nguoi_dung;
  const client = await db.pool.connect();

  try {
    await client.query('BEGIN');
    const { ticket, error, message } = await getTicketWithScope(client, req.params.id, req.user);
    if (error) {
      await client.query('ROLLBACK');
      return res.status(error).json({ message });
    }
    if (!['OPEN', 'IN_PROGRESS'].includes(ticket.trang_thai)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Chỉ có thể nhận/giao việc khi phiếu đang OPEN hoặc IN_PROGRESS.' });
    }

    let nguoiSuaId = req.user.ma_nguoi_dung;
    let assignedStaff = null;
    let logNote = `Kỹ sư ${req.user.ho_ten} tự tiếp nhận xử lý`;

    if (Number(targetAssigneeId) !== Number(req.user.ma_nguoi_dung)) {
      const { rows: staffRows } = await client.query(
        `SELECT ma_nguoi_dung, ho_ten, email
         FROM nguoi_dung
         WHERE ma_nguoi_dung = $1 AND vai_tro = 'STAFF'
           AND ma_co_so = $2 AND dang_hoat_dong = TRUE`,
        [targetAssigneeId, req.user.ma_co_so]
      );
      if (!staffRows[0]) {
        await client.query('ROLLBACK');
        return res.status(400).json({ message: 'STAFF không hợp lệ hoặc không thuộc cơ sở của bạn.' });
      }
      assignedStaff = staffRows[0];
      nguoiSuaId = assignedStaff.ma_nguoi_dung;
      logNote = `Kỹ sư ${req.user.ho_ten} giao cho ${assignedStaff.ho_ten}`;
    }

    const { rows } = await client.query(
      `UPDATE phieu_bao_hong
       SET trang_thai = 'IN_PROGRESS', nguoi_sua_id = $1, ngay_cap_nhat = NOW()
       WHERE ma_phieu = $2
       RETURNING *`,
      [nguoiSuaId, ticket.ma_phieu]
    );

    await client.query(
      `INSERT INTO nhat_ky_phieu (ma_phieu, ma_nguoi_dung, hanh_dong, ghi_chu)
       VALUES ($1, $2, 'NHAN_GIAO_VIEC', $3)`,
      [ticket.ma_phieu, req.user.ma_nguoi_dung, logNote]
    );

    await client.query('COMMIT');

    db.query('SELECT email FROM nguoi_dung WHERE ma_nguoi_dung = $1', [ticket.nguoi_bao_id])
      .then(({ rows: emailRows }) => {
        sendEmailAsync({
          to: emailRows[0]?.email,
          subject: `[Phiếu #${ticket.ma_phieu}] Đã tiếp nhận sửa chữa`,
          text: `Phiếu báo hỏng máy ${ticket.so_hieu_may} (${ticket.ten_phong}) đã được chuyển sang trạng thái IN_PROGRESS.`,
          html: `<p>Phiếu báo hỏng máy <b>${ticket.so_hieu_may}</b> (${ticket.ten_phong}) đã được chuyển sang trạng thái <b>IN_PROGRESS</b>.</p>`,
        });
      })
      .catch((err) => console.error('[EMAIL LOOKUP ERROR]', err.message));

    if (assignedStaff?.email) {
      sendEmailAsync({
        to: assignedStaff.email,
        subject: `[Giao việc] Sửa máy ${ticket.so_hieu_may} - ${ticket.ten_phong}`,
        text: `Kỹ sư ${req.user.ho_ten} đã giao phiếu #${ticket.ma_phieu} cho bạn.\nMáy: ${ticket.so_hieu_may} (${ticket.ten_phong})\nLỗi: ${ticket.mo_ta_loi}`,
        html: `<p>Kỹ sư <b>${req.user.ho_ten}</b> đã giao phiếu <b>#${ticket.ma_phieu}</b> cho bạn.</p><p>Máy: <b>${ticket.so_hieu_may}</b> (${ticket.ten_phong})<br/>Lỗi: ${ticket.mo_ta_loi}</p>`,
      });
    }

    res.json(rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ message: 'Lỗi nhận/giao việc.' });
  } finally {
    client.release();
  }
});

// 6. PATCH /api/tickets/:id/day-tai-vu — ENGINEER đẩy phiếu lên Tài vụ
router.patch('/:id/day-tai-vu', requireRoles('ENGINEER'), async (req, res) => {
  const { ghi_chu } = req.body;
  if (!ghi_chu?.trim()) return res.status(400).json({ message: 'Bắt buộc ghi rõ lý do đẩy lên Tài vụ.' });

  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const { ticket, error, message } = await getTicketWithScope(client, req.params.id, req.user);
    if (error) {
      await client.query('ROLLBACK');
      return res.status(error).json({ message });
    }
    if (!['OPEN', 'IN_PROGRESS'].includes(ticket.trang_thai)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Trạng thái phiếu không hợp lệ để đẩy lên Tài vụ.' });
    }

    const { rows } = await client.query(
      `UPDATE phieu_bao_hong
       SET trang_thai = 'ESCALATED_FINANCE', ngay_cap_nhat = NOW()
       WHERE ma_phieu = $1 RETURNING *`,
      [ticket.ma_phieu]
    );

    await client.query(
      `INSERT INTO nhat_ky_phieu (ma_phieu, ma_nguoi_dung, hanh_dong, ghi_chu)
       VALUES ($1, $2, 'DAY_LEN_TAI_VU', $3)`,
      [ticket.ma_phieu, req.user.ma_nguoi_dung, ghi_chu.trim()]
    );

    await client.query('COMMIT');
    getEmailsByRole('FINANCE')
      .then((emails) => {
        sendEmailAsync({
          to: emails,
          subject: `[Cần Tài vụ xử lý #${ticket.ma_phieu}] Kỹ sư đẩy phiếu lên`,
          text: `Máy ${ticket.so_hieu_may} (${ticket.ten_phong}) cần Tài vụ xử lý.\nLý do: ${ghi_chu.trim()}`,
          html: `<p>Máy <b>${ticket.so_hieu_may}</b> (${ticket.ten_phong}) cần Tài vụ xử lý.</p><p>Lý do: ${ghi_chu.trim()}</p>`,
        });
      })
      .catch((err) => console.error('[EMAIL LOOKUP ERROR]', err.message));
    res.json(rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ message: 'Lỗi đẩy phiếu lên Tài vụ.' });
  } finally {
    client.release();
  }
});

// 7. PATCH /api/tickets/:id/tai-vu — FINANCE duyệt mua linh kiện / báo có hàng / thanh lý
router.patch('/:id/tai-vu', requireRoles('FINANCE'), async (req, res) => {
  const { hanh_dong, ghi_chu } = req.body;
  if (!['APPROVE_PARTS', 'PARTS_ARRIVED', 'UNREPAIRABLE'].includes(hanh_dong)) {
    return res.status(400).json({ message: 'Hành động không hợp lệ.' });
  }

  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const { ticket, error, message } = await getTicketWithScope(client, req.params.id, req.user);
    if (error) {
      await client.query('ROLLBACK');
      return res.status(error).json({ message });
    }

    let nextStatus = null;
    if (hanh_dong === 'APPROVE_PARTS' && ticket.trang_thai === 'ESCALATED_FINANCE') {
      nextStatus = 'WAITING_PARTS';
    } else if (hanh_dong === 'PARTS_ARRIVED' && ticket.trang_thai === 'WAITING_PARTS') {
      nextStatus = 'IN_PROGRESS';
    } else if (hanh_dong === 'UNREPAIRABLE' && ['ESCALATED_FINANCE', 'WAITING_PARTS'].includes(ticket.trang_thai)) {
      nextStatus = 'CLOSED_UNREPAIRABLE';
    } else {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Không thể chuyển trạng thái từ bước hiện tại.' });
    }

    const { rows } = await client.query(
      `UPDATE phieu_bao_hong SET trang_thai = $1, ngay_cap_nhat = NOW()
       WHERE ma_phieu = $2 RETURNING *`,
      [nextStatus, ticket.ma_phieu]
    );

    if (nextStatus === 'CLOSED_UNREPAIRABLE') {
      await client.query(
        'UPDATE may_tinh SET dang_hoat_dong = FALSE, ngay_cap_nhat = NOW() WHERE ma_may = $1',
        [ticket.ma_may]
      );
    }

    await client.query(
      `INSERT INTO nhat_ky_phieu (ma_phieu, ma_nguoi_dung, hanh_dong, ghi_chu)
       VALUES ($1, $2, $3, $4)`,
      [ticket.ma_phieu, req.user.ma_nguoi_dung, hanh_dong, ghi_chu?.trim() || null]
    );

    await client.query('COMMIT');
    res.json(rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ message: 'Lỗi xử lý phiếu Tài vụ.' });
  } finally {
    client.release();
  }
});

// 8. PATCH /api/tickets/:id/sua-xong — ENGINEER / STAFF bấm "Đã sửa xong"
router.patch('/:id/sua-xong', requireRoles('ENGINEER', 'STAFF'), async (req, res) => {
  const { ghi_chu } = req.body;
  const client = await db.pool.connect();

  try {
    await client.query('BEGIN');
    const { ticket, error, message } = await getTicketWithScope(client, req.params.id, req.user);
    if (error) {
      await client.query('ROLLBACK');
      return res.status(error).json({ message });
    }
    if (ticket.trang_thai !== 'IN_PROGRESS') {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Chỉ có thể báo sửa xong khi phiếu đang IN_PROGRESS.' });
    }
    if (req.user.vai_tro === 'STAFF' && ticket.nguoi_sua_id !== req.user.ma_nguoi_dung) {
      await client.query('ROLLBACK');
      return res.status(403).json({ message: 'Bạn chỉ được báo xong phiếu được giao cho mình.' });
    }

    const { rows } = await client.query(
      `UPDATE phieu_bao_hong
       SET trang_thai = 'FIXED_PENDING_CONFIRM', ngay_sua_xong = NOW(), ngay_cap_nhat = NOW()
       WHERE ma_phieu = $1 RETURNING *`,
      [ticket.ma_phieu]
    );

    await client.query(
      `INSERT INTO nhat_ky_phieu (ma_phieu, ma_nguoi_dung, hanh_dong, ghi_chu)
       VALUES ($1, $2, 'DA_SUA_XONG', $3)`,
      [ticket.ma_phieu, req.user.ma_nguoi_dung, ghi_chu?.trim() || 'Đã hoàn tất sửa chữa']
    );

    await client.query('COMMIT');
    res.json(rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ message: 'Lỗi cập nhật sửa xong.' });
  } finally {
    client.release();
  }
});

// 9. PATCH /api/tickets/:id/xac-nhan — TEACHER xác nhận ổn (COMPLETED) hoặc "Vẫn lỗi" (REJECT_FIX)
router.patch('/:id/xac-nhan', requireRoles('TEACHER'), async (req, res) => {
  const { hanh_dong, ghi_chu } = req.body;
  if (!['CONFIRM', 'REJECT_FIX'].includes(hanh_dong)) {
    return res.status(400).json({ message: 'Hành động phải là CONFIRM hoặc REJECT_FIX.' });
  }
  if (hanh_dong === 'REJECT_FIX' && !ghi_chu?.trim()) {
    return res.status(400).json({ message: 'Bắt buộc ghi lý do khi báo Vẫn lỗi.' });
  }

  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const { ticket, error, message } = await getTicketWithScope(client, req.params.id, req.user);
    if (error) {
      await client.query('ROLLBACK');
      return res.status(error).json({ message });
    }
    if (ticket.trang_thai !== 'FIXED_PENDING_CONFIRM') {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Phiếu chưa ở trạng thái chờ Giáo viên xác nhận.' });
    }

    let updated;
    if (hanh_dong === 'CONFIRM') {
      const { rows } = await client.query(
        `UPDATE phieu_bao_hong
         SET trang_thai = 'COMPLETED',
             nguoi_xac_nhan_id = $1,
             ngay_xac_nhan = NOW(),
             ngay_cap_nhat = NOW()
         WHERE ma_phieu = $2 RETURNING *`,
        [req.user.ma_nguoi_dung, ticket.ma_phieu]
      );
      updated = rows[0];
    } else {
      const { rows } = await client.query(
        `UPDATE phieu_bao_hong
         SET trang_thai = 'IN_PROGRESS',
             so_lan_tu_choi = so_lan_tu_choi + 1,
             ngay_cap_nhat = NOW()
         WHERE ma_phieu = $1 RETURNING *`,
        [ticket.ma_phieu]
      );
      updated = rows[0];
    }

    await client.query(
      `INSERT INTO nhat_ky_phieu (ma_phieu, ma_nguoi_dung, hanh_dong, ghi_chu)
       VALUES ($1, $2, $3, $4)`,
      [ticket.ma_phieu, req.user.ma_nguoi_dung, hanh_dong, ghi_chu?.trim() || null]
    );

    await client.query('COMMIT');
    res.json(updated);
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ message: 'Lỗi xác nhận phiếu.' });
  } finally {
    client.release();
  }
});

module.exports = router;