import { useEffect, useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import InputModal from '../components/InputModal';

const STATUS_BADGE = {
  BINH_THUONG: { text: 'Bình thường', bg: '#dcfce7', color: '#166534' },
  OPEN: { text: 'Mới báo hỏng', bg: '#fee2e2', color: '#991b1b' },
  IN_PROGRESS: { text: 'Đang sửa', bg: '#fef9c3', color: '#854d0e' },
  ESCALATED_FINANCE: { text: 'Chờ Tài vụ', bg: '#ffedd5', color: '#9a3412' },
  WAITING_PARTS: { text: 'Chờ linh kiện', bg: '#e0e7ff', color: '#3730a3' },
  FIXED_PENDING_CONFIRM: { text: 'Chờ GV xác nhận', bg: '#dbeafe', color: '#1e40af' },
};

export default function ComputersPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [phongList, setPhongList] = useState([]);
  const [mayList, setMayList] = useState([]);
  const [maPhongLoc, setMaPhongLoc] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);

  const loadData = async (maPhong = maPhongLoc) => {
    try {
      const [phRes, mtRes] = await Promise.all([
        api.get('/catalog/phong'),
        api.get('/catalog/may-tinh', { params: maPhong ? { ma_phong: maPhong } : {} }),
      ]);
      setPhongList(phRes.data);
      setMayList(mtRes.data);
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Lỗi tải danh sách máy tính.';
      setError(errMsg);
      showToast(errMsg, 'error');
    }
  };

  useEffect(() => {
    loadData(maPhongLoc);
  }, [maPhongLoc]);

  const openReportModal = (may) => {
    setModal({
      title: `Báo hỏng: ${may.so_hieu_may}`,
      description: `Phòng ${may.ten_phong} — Mô tả rõ lỗi để kỹ thuật viên mang đúng linh kiện.`,
      placeholder: 'VD: Màn hình không lên, mất mạng, hỏng chuột...',
      confirmText: 'Gửi báo hỏng',
      confirmColor: '#dc2626',
      required: true,
      onSubmit: async (moTa) => {
        const trimmed = moTa?.trim();
        if (!trimmed) return;
        setError('');
        setMessage('');
        try {
          await api.post('/tickets', { ma_may: may.ma_may, mo_ta_loi: trimmed });
          const successMsg = `Đã tạo phiếu báo hỏng cho máy ${may.so_hieu_may}.`;
          setMessage(successMsg);
          showToast(successMsg, 'success');
          await loadData(maPhongLoc);
        } catch (err) {
          const errMsg = err.response?.data?.message || 'Không thể tạo phiếu.';
          setError(errMsg);
          showToast(errMsg, 'error');
          throw err;
        }
      },
    });
  };

  const openNoteModal = (may) => {
    setModal({
      title: `Thêm ghi chú: ${may.so_hieu_may}`,
      description: `Máy đang có phiếu #${may.ma_phieu_dang_mo}. Nhập thông tin bổ sung.`,
      placeholder: 'Nhập ghi chú bổ sung...',
      confirmText: 'Lưu ghi chú',
      confirmColor: '#2563eb',
      required: true,
      onSubmit: async (ghiChu) => {
        const trimmed = ghiChu?.trim();
        if (!trimmed) return;
        setError('');
        setMessage('');
        try {
          await api.post(`/tickets/${may.ma_phieu_dang_mo}/ghi-chu`, { ghi_chu: trimmed });
          const successMsg = `Đã thêm ghi chú vào phiếu #${may.ma_phieu_dang_mo}.`;
          setMessage(successMsg);
          showToast(successMsg, 'success');
        } catch (err) {
          const errMsg = err.response?.data?.message || 'Không thể thêm ghi chú.';
          setError(errMsg);
          showToast(errMsg, 'error');
          throw err;
        }
      },
    });
  };

  return (
    <div>
      <div className="page-header">
        <h2 className="page-title">Phòng & Máy tính</h2>
        <select
          className="select"
          value={maPhongLoc}
          onChange={(e) => setMaPhongLoc(e.target.value)}
        >
          <option value="">Tất cả phòng</option>
          {phongList.map((p) => (
            <option key={p.ma_phong} value={p.ma_phong}>
              {p.ten_phong}
            </option>
          ))}
        </select>
      </div>

      {message && <div style={{ color: '#166534', marginBottom: 12 }}>{message}</div>}
      {error && <div style={{ color: '#c62828', marginBottom: 12 }}>{error}</div>}

      <div className="computer-grid">
        {mayList.map((m) => {
          const badge = STATUS_BADGE[m.trang_thai_hien_tai] || {
            text: m.trang_thai_hien_tai,
            bg: '#e2e8f0',
            color: '#334155',
          };
          const isBroken = m.ma_phieu_dang_mo != null;

          return (
            <div
              key={m.ma_may}
              className={`computer-card${isBroken ? ' is-broken' : ''}`}
              style={{ opacity: m.dang_hoat_dong ? 1 : 0.6 }}
            >
              <div style={{ fontWeight: 'bold', fontSize: 16 }}>{m.so_hieu_may}</div>
              <div style={{ fontSize: 13, color: '#64748b', marginBottom: 8 }}>{m.ten_phong}</div>

              {!m.dang_hoat_dong ? (
                <span style={{ ...pillStyle, background: '#cbd5e1', color: '#334155' }}>
                  Đã thanh lý / Khóa
                </span>
              ) : (
                <span style={{ ...pillStyle, background: badge.bg, color: badge.color }}>
                  {badge.text}
                </span>
              )}

              {user.vai_tro === 'TEACHER' && m.dang_hoat_dong && (
                <div style={{ marginTop: 12 }}>
                  {m.trang_thai_hien_tai === 'BINH_THUONG' ? (
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => openReportModal(m)}
                      style={{ width: '100%' }}
                    >
                      Báo hỏng
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => openNoteModal(m)}
                      style={{ width: '100%' }}
                    >
                      Thêm ghi chú (#{m.ma_phieu_dang_mo})
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <InputModal
        isOpen={Boolean(modal)}
        title={modal?.title}
        description={modal?.description}
        placeholder={modal?.placeholder}
        confirmText={modal?.confirmText}
        confirmColor={modal?.confirmColor}
        required={modal?.required}
        onClose={() => setModal(null)}
        onSubmit={modal?.onSubmit}
      />
    </div>
  );
}

const pillStyle = {
  display: 'inline-block',
  padding: '4px 8px',
  borderRadius: 12,
  fontSize: 12,
  fontWeight: 600,
};