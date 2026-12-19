import { useEffect, useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

export default function TicketsPage() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [staffList, setStaffList] = useState([]);
  const [assigneeId, setAssigneeId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');

  const loadTickets = async (filter = statusFilter) => {
    try {
      const { data } = await api.get('/tickets', { params: filter ? { trang_thai: filter } : {} });
      setTickets(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Lỗi tải danh sách phiếu.');
    }
  };

  const loadDetail = async (maPhieu) => {
    try {
      const { data } = await api.get(`/tickets/${maPhieu}`);
      setSelected(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Lỗi tải chi tiết phiếu.');
    }
  };

  useEffect(() => {
    loadTickets();
    if (user.vai_tro === 'ENGINEER') {
      api.get('/users').then((res) => {
        setStaffList(res.data.filter((u) => u.vai_tro === 'STAFF' && u.dang_hoat_dong));
      }).catch(() => {});
    }
  }, [statusFilter]);

  const runAction = async (fn) => {
    setError('');
    try {
      await fn();
      await loadTickets();
      if (selected) await loadDetail(selected.ma_phieu);
    } catch (err) {
      setError(err.response?.data?.message || 'Thao tác thất bại.');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>Phiếu báo hỏng</h2>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ padding: 8 }}>
          <option value="">Tất cả trạng thái</option>
          <option value="OPEN">OPEN</option>
          <option value="IN_PROGRESS">IN_PROGRESS</option>
          <option value="ESCALATED_FINANCE">ESCALATED_FINANCE</option>
          <option value="WAITING_PARTS">WAITING_PARTS</option>
          <option value="FIXED_PENDING_CONFIRM">FIXED_PENDING_CONFIRM</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="CLOSED_UNREPAIRABLE">CLOSED_UNREPAIRABLE</option>
        </select>
      </div>

      {error && <div style={{ color: '#c62828', marginBottom: 12 }}>{error}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: 16, alignItems: 'start' }}>
        {/* CỘT TRÁI: DANH SÁCH PHIẾU */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {tickets.length === 0 && <div style={{ color: '#64748b' }}>Chưa có phiếu nào.</div>}
          {tickets.map((t) => (
            <div
              key={t.ma_phieu}
              onClick={() => loadDetail(t.ma_phieu)}
              style={{
                background: '#fff', padding: 12, borderRadius: 8, cursor: 'pointer',
                border: selected?.ma_phieu === t.ma_phieu ? '2px solid #2563eb' : '1px solid #e2e8f0',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <strong>#{t.ma_phieu} - {t.so_hieu_may} ({t.ten_phong})</strong>
                <span style={{ fontSize: 12, fontWeight: 600, color: '#1d4ed8' }}>{t.trang_thai}</span>
              </div>
              <div style={{ fontSize: 13, marginTop: 4 }}>{t.mo_ta_loi}</div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 6 }}>
                Hạn SLA: {new Date(t.han_xu_ly).toLocaleString('vi-VN')}
                {t.so_lan_tu_choi > 0 && ` • Bị trả lại: ${t.so_lan_tu_choi} lần`}
              </div>
            </div>
          ))}
        </div>

        {/* CỘT PHẢI: CHI TIẾT & THAO TÁC */}
        {selected ? (
          <div style={{ background: '#fff', padding: 16, borderRadius: 8, border: '1px solid #e2e8f0' }}>
            <h3 style={{ marginTop: 0 }}>
              Phiếu #{selected.ma_phieu} — {selected.so_hieu_may} ({selected.ten_phong})
            </h3>
            <p><strong>Trạng thái:</strong> {selected.trang_thai}</p>
            <p><strong>Mô tả lỗi:</strong> {selected.mo_ta_loi}</p>
            <p><strong>Hạn SLA:</strong> {new Date(selected.han_xu_ly).toLocaleString('vi-VN')}</p>

            {/* KHU VỰC NÚT THAO TÁC THEO VAI TRÒ & TRẠNG THÁI */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '16px 0', padding: 12, background: '#f8fafc', borderRadius: 6 }}>
              {/* ENGINEER: Nhận / Giao việc */}
              {user.vai_tro === 'ENGINEER' && ['OPEN', 'IN_PROGRESS'].includes(selected.trang_thai) && (
                <>
                  <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
                    <option value="">Tự nhận sửa</option>
                    {staffList.map((s) => (
                      <option key={s.ma_nguoi_dung} value={s.ma_nguoi_dung}>Giao: {s.ho_ten}</option>
                    ))}
                  </select>
                  <button
                    onClick={() =>
                      runAction(() =>
                        api.patch(`/tickets/${selected.ma_phieu}/nhan-viec`, {
                          nguoi_sua_id: assigneeId ? Number(assigneeId) : undefined,
                        })
                      )
                    }
                  >
                    Nhận / Giao việc
                  </button>
                  <button
                    onClick={() => {
                      const lyDo = window.prompt('Nhập lý do đẩy lên Tài vụ:');
                      if (lyDo?.trim()) {
                        runAction(() => api.patch(`/tickets/${selected.ma_phieu}/day-tai-vu`, { ghi_chu: lyDo }));
                      }
                    }}
                  >
                    Đẩy lên Tài vụ
                  </button>
                </>
              )}

              {/* ENGINEER / STAFF: Báo đã sửa xong */}
              {['ENGINEER', 'STAFF'].includes(user.vai_tro) && selected.trang_thai === 'IN_PROGRESS' && (
                <button
                  onClick={() => {
                    const ghiChu = window.prompt('Ghi chú kết quả sửa (có thể bỏ trống):') || '';
                    runAction(() => api.patch(`/tickets/${selected.ma_phieu}/sua-xong`, { ghi_chu: ghiChu }));
                  }}
                >
                  Đã sửa xong
                </button>
              )}

              {/* FINANCE: Duyệt mua linh kiện / Có hàng / Thanh lý */}
              {user.vai_tro === 'FINANCE' && selected.trang_thai === 'ESCALATED_FINANCE' && (
                <button
                  onClick={() => {
                    const ghiChu = window.prompt('Ghi chú duyệt mua linh kiện:') || '';
                    runAction(() =>
                      api.patch(`/tickets/${selected.ma_phieu}/tai-vu`, { hanh_dong: 'APPROVE_PARTS', ghi_chu: ghiChu })
                    );
                  }}
                >
                  Duyệt mua linh kiện
                </button>
              )}
              {user.vai_tro === 'FINANCE' && selected.trang_thai === 'WAITING_PARTS' && (
                <button
                  onClick={() => {
                    const ghiChu = window.prompt('Ghi chú linh kiện đã về:') || '';
                    runAction(() =>
                      api.patch(`/tickets/${selected.ma_phieu}/tai-vu`, { hanh_dong: 'PARTS_ARRIVED', ghi_chu: ghiChu })
                    );
                  }}
                >
                  Đã có linh kiện (Chuyển sửa)
                </button>
              )}
              {user.vai_tro === 'FINANCE' && ['ESCALATED_FINANCE', 'WAITING_PARTS'].includes(selected.trang_thai) && (
                <button
                  onClick={() => {
                    const ghiChu = window.prompt('Lý do thanh lý máy:');
                    if (ghiChu?.trim()) {
                      runAction(() =>
                        api.patch(`/tickets/${selected.ma_phieu}/tai-vu`, { hanh_dong: 'UNREPAIRABLE', ghi_chu: ghiChu })
                      );
                    }
                  }}
                  style={{ background: '#dc2626', color: '#fff', border: 'none', padding: '6px 10px', borderRadius: 4 }}
                >
                  Chốt thanh lý máy
                </button>
              )}

              {/* TEACHER: Xác nhận xong hoặc Vẫn lỗi */}
              {user.vai_tro === 'TEACHER' && selected.trang_thai === 'FIXED_PENDING_CONFIRM' && (
                <>
                  <button
                    onClick={() =>
                      runAction(() => api.patch(`/tickets/${selected.ma_phieu}/xac-nhan`, { hanh_dong: 'CONFIRM' }))
                    }
                    style={{ background: '#16a34a', color: '#fff', border: 'none', padding: '6px 10px', borderRadius: 4 }}
                  >
                    Xác nhận đã ổn
                  </button>
                  <button
                    onClick={() => {
                      const lyDo = window.prompt('Bắt buộc nhập lý do máy vẫn lỗi:');
                      if (lyDo?.trim()) {
                        runAction(() =>
                          api.patch(`/tickets/${selected.ma_phieu}/xac-nhan`, { hanh_dong: 'REJECT_FIX', ghi_chu: lyDo })
                        );
                      }
                    }}
                    style={{ background: '#ea580c', color: '#fff', border: 'none', padding: '6px 10px', borderRadius: 4 }}
                  >
                    Vẫn lỗi (Trả lại)
                  </button>
                </>
              )}

              {/* Thêm ghi chú chung khi phiếu chưa đóng */}
              {!['COMPLETED', 'CLOSED_UNREPAIRABLE'].includes(selected.trang_thai) && (
                <button
                  onClick={() => {
                    const ghiChu = window.prompt('Nhập ghi chú thêm:');
                    if (ghiChu?.trim()) {
                      runAction(() => api.post(`/tickets/${selected.ma_phieu}/ghi-chu`, { ghi_chu: ghiChu }));
                    }
                  }}
                >
                  + Ghi chú
                </button>
              )}
            </div>

            {/* NHẬT KÝ PHIẾU */}
            <h4>Nhật ký xử lý</h4>
            <ul style={{ paddingLeft: 18, fontSize: 14 }}>
              {selected.nhat_ky?.map((nk) => (
                <li key={nk.ma_nhat_ky} style={{ marginBottom: 6 }}>
                  <strong>{nk.hanh_dong}</strong> — {nk.ho_ten || 'Hệ thống (Cron)'}{' '}
                  <span style={{ color: '#64748b', fontSize: 12 }}>
                    ({new Date(nk.ngay_tao).toLocaleString('vi-VN')})
                  </span>
                  {nk.ghi_chu && <div><em>"{nk.ghi_chu}"</em></div>}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div style={{ background: '#fff', padding: 24, borderRadius: 8, border: '1px solid #e2e8f0', color: '#64748b' }}>
            Chọn một phiếu bên trái để xem chi tiết và thao tác.
          </div>
        )}
      </div>
    </div>
  );
}