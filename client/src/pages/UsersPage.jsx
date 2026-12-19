import { useEffect, useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function UsersPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isEngineer = user.vai_tro === 'ENGINEER';

  const [users, setUsers] = useState([]);
  const [coSoList, setCoSoList] = useState([]);
  const [error, setError] = useState('');

  const [hoTen, setHoTen] = useState('');
  const [email, setEmail] = useState('');
  const [matKhau, setMatKhau] = useState('');
  const [vaiTro, setVaiTro] = useState(isEngineer ? 'STAFF' : 'TEACHER');
  const [maCoSo, setMaCoSo] = useState('');

  const loadData = async () => {
    try {
      const [uRes, csRes] = await Promise.all([api.get('/users'), api.get('/catalog/co-so')]);
      setUsers(uRes.data);
      setCoSoList(csRes.data);
    } catch (err) {
      const msg = err.response?.data?.message || 'Lỗi tải danh sách tài khoản.';
      setError(msg);
      showToast(msg, 'error');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const activeStaffCount = users.filter((u) => u.vai_tro === 'STAFF' && u.dang_hoat_dong).length;
  const reachedStaffLimit = isEngineer && activeStaffCount >= 3;

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/users', {
        ho_ten: hoTen,
        email,
        mat_khau: matKhau,
        vai_tro: isEngineer ? 'STAFF' : vaiTro,
        ma_co_so: !isEngineer && vaiTro !== 'FINANCE' ? Number(maCoSo) : null,
      });
      setHoTen('');
      setEmail('');
      setMatKhau('');
      showToast('Đã tạo tài khoản thành công.', 'success');
      await loadData();
    } catch (err) {
      const msg = err.response?.data?.message || 'Lỗi tạo tài khoản.';
      setError(msg);
      showToast(msg, 'error');
    }
  };

  const handleToggleStatus = async (targetUser) => {
    setError('');
    const nextActive = !targetUser.dang_hoat_dong;
    try {
      await api.patch(`/users/${targetUser.ma_nguoi_dung}/trang-thai`, {
        dang_hoat_dong: nextActive,
      });
      showToast(nextActive ? 'Đã mở khóa tài khoản.' : 'Đã khóa tài khoản.', 'success');
      await loadData();
    } catch (err) {
      const msg = err.response?.data?.message || 'Lỗi cập nhật trạng thái.';
      setError(msg);
      showToast(msg, 'error');
    }
  };

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>
        Quản lý Tài khoản {isEngineer && `(STAFF đang hoạt động: ${activeStaffCount}/3)`}
      </h2>
      {error && <div style={{ color: '#c62828', marginBottom: 12 }}>{error}</div>}

      <form
        onSubmit={handleCreate}
        style={{
          background: '#fff',
          padding: 16,
          borderRadius: 8,
          marginBottom: 16,
          display: 'flex',
          gap: 8,
          flexWrap: 'wrap',
          border: '1px solid #e2e8f0',
        }}
      >
        <input placeholder="Họ tên" value={hoTen} onChange={(e) => setHoTen(e.target.value)} required />
        <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input type="password" placeholder="Mật khẩu" value={matKhau} onChange={(e) => setMatKhau(e.target.value)} required />

        {!isEngineer && (
          <>
            <select value={vaiTro} onChange={(e) => setVaiTro(e.target.value)}>
              <option value="TEACHER">TEACHER (Giáo viên)</option>
              <option value="ENGINEER">ENGINEER (Kỹ sư)</option>
              <option value="FINANCE">FINANCE (Tài vụ)</option>
            </select>
            {vaiTro !== 'FINANCE' && (
              <select value={maCoSo} onChange={(e) => setMaCoSo(e.target.value)} required>
                <option value="">-- Chọn cơ sở --</option>
                {coSoList.filter((c) => c.dang_hoat_dong).map((cs) => (
                  <option key={cs.ma_co_so} value={cs.ma_co_so}>
                    {cs.ten_co_so}
                  </option>
                ))}
              </select>
            )}
          </>
        )}

        <button type="submit" disabled={reachedStaffLimit}>
          {reachedStaffLimit ? 'Đã đủ 3 STAFF' : 'Tạo tài khoản'}
        </button>
      </form>

      <div className="table-responsive">
        <table style={{ width: '100%', minWidth: 640, background: '#fff', borderCollapse: 'collapse', border: '1px solid #e2e8f0' }}>
          <thead>
            <tr style={{ background: '#f1f5f9', textAlign: 'left' }}>
              <th style={cellStyle}>Họ tên</th>
              <th style={cellStyle}>Email</th>
              <th style={cellStyle}>Vai trò</th>
              <th style={cellStyle}>Cơ sở</th>
              <th style={cellStyle}>Trạng thái</th>
              <th style={cellStyle}>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const disableUnlock = !u.dang_hoat_dong && reachedStaffLimit;
              return (
                <tr key={u.ma_nguoi_dung} style={{ borderTop: '1px solid #e2e8f0' }}>
                  <td style={cellStyle}>{u.ho_ten}</td>
                  <td style={cellStyle}>{u.email}</td>
                  <td style={cellStyle}>
                    <strong>{u.vai_tro}</strong>
                  </td>
                  <td style={cellStyle}>{u.ma_co_so ? `Cơ sở #${u.ma_co_so}` : 'Toàn hệ thống'}</td>
                  <td style={cellStyle}>{u.dang_hoat_dong ? 'Hoạt động' : 'Đã khóa'}</td>
                  <td style={cellStyle}>
                    {u.ma_nguoi_dung !== user.ma_nguoi_dung && (
                      <button onClick={() => handleToggleStatus(u)} disabled={disableUnlock}>
                        {u.dang_hoat_dong ? 'Khóa' : 'Mở khóa'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const cellStyle = { padding: '10px 12px', whiteSpace: 'nowrap' };