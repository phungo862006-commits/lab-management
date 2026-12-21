import { useEffect, useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import PasswordStrengthInput from '../components/PasswordStrengthInput';

const ASCII_PRINTABLE_REGEX = /[^\x21-\x7E]/g;

export default function UsersPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isEngineer = user.vai_tro === 'ENGINEER';

  const [users, setUsers] = useState([]);
  const [coSoList, setCoSoList] = useState([]);
  const [error, setError] = useState('');

  const [hoTen, setHoTen] = useState('');
  const [email, setEmail] = useState('');
  const [hadInvalidEmail, setHadInvalidEmail] = useState(false);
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

  const handleEmailBeforeInput = (e) => {
    if (e.data && ASCII_PRINTABLE_REGEX.test(e.data)) {
      e.preventDefault();
      setHadInvalidEmail(true);
    }
  };

  const handleEmailChange = (e) => {
    const raw = e.target.value;
    if (!raw) {
      setHadInvalidEmail(false);
      setEmail('');
      return;
    }
    const cleaned = raw.replace(/\s+/g, '').replace(ASCII_PRINTABLE_REGEX, '');
    setHadInvalidEmail(cleaned !== raw);
    setEmail(cleaned);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/users', {
        ho_ten: hoTen.trim(),
        email: email.trim().toLowerCase(),
        mat_khau: matKhau,
        vai_tro: isEngineer ? 'STAFF' : vaiTro,
        ma_co_so: !isEngineer && vaiTro !== 'FINANCE' ? Number(maCoSo) : null,
      });
      setHoTen('');
      setEmail('');
      setHadInvalidEmail(false);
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
      <div className="page-header">
        <h2 className="page-title">
          Quản lý Tài khoản {isEngineer && `(STAFF đang hoạt động: ${activeStaffCount}/3)`}
        </h2>
      </div>
      {error && <div style={{ color: '#c62828', marginBottom: 12 }}>{error}</div>}

      <form onSubmit={handleCreate} className="card" style={{ marginBottom: 16 }}>
        <div className="form-grid">
          <input
            className="input"
            placeholder="Họ tên"
            value={hoTen}
            onChange={(e) => setHoTen(e.target.value)}
            required
          />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 220 }}>
            <input
              type="email"
              lang="en"
              inputMode="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="input"
              placeholder="Email (không dấu)"
              value={email}
              onBeforeInput={handleEmailBeforeInput}
              onChange={handleEmailChange}
              required
            />
            {hadInvalidEmail && (
              <small style={{ color: '#dc2626', fontSize: 12 }}>
                Email không hỗ trợ tiếng Việt có dấu hoặc khoảng trắng.
              </small>
            )}
          </div>

          <div style={{ flex: '1 1 240px', minWidth: 220 }}>
            <PasswordStrengthInput
              value={matKhau}
              onChange={setMatKhau}
              placeholder="Mật khẩu (8–64 ký tự ASCII)"
            />
          </div>

          {!isEngineer && (
            <>
              <select className="select" value={vaiTro} onChange={(e) => setVaiTro(e.target.value)}>
                <option value="TEACHER">TEACHER (Giáo viên)</option>
                <option value="ENGINEER">ENGINEER (Kỹ sư)</option>
                <option value="FINANCE">FINANCE (Tài vụ)</option>
              </select>
              {vaiTro !== 'FINANCE' && (
                <select
                  className="select"
                  value={maCoSo}
                  onChange={(e) => setMaCoSo(e.target.value)}
                  required
                >
                  <option value="">-- Chọn cơ sở --</option>
                  {coSoList
                    .filter((c) => c.dang_hoat_dong)
                    .map((cs) => (
                      <option key={cs.ma_co_so} value={cs.ma_co_so}>
                        {cs.ten_co_so}
                      </option>
                    ))}
                </select>
              )}
            </>
          )}

          <button type="submit" className="btn btn-primary" disabled={reachedStaffLimit}>
            {reachedStaffLimit ? 'Đã đủ 3 STAFF' : 'Tạo tài khoản'}
          </button>
        </div>
      </form>

      <div className="card">
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Họ tên</th>
                <th>Email</th>
                <th>Vai trò</th>
                <th>Cơ sở</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const disableUnlock = !u.dang_hoat_dong && reachedStaffLimit;
                return (
                  <tr key={u.ma_nguoi_dung}>
                    <td>{u.ho_ten}</td>
                    <td>{u.email}</td>
                    <td>
                      <strong>{u.vai_tro}</strong>
                    </td>
                    <td>{u.ma_co_so ? `Cơ sở #${u.ma_co_so}` : 'Toàn hệ thống'}</td>
                    <td>{u.dang_hoat_dong ? 'Hoạt động' : 'Đã khóa'}</td>
                    <td>
                      {u.ma_nguoi_dung !== user.ma_nguoi_dung && (
                        <button
                          type="button"
                          className="btn"
                          onClick={() => handleToggleStatus(u)}
                          disabled={disableUnlock}
                        >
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
    </div>
  );
}