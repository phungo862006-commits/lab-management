import { useState } from 'react';
import api from '../api/axios';
import { useToast } from '../context/ToastContext';
import PasswordStrengthInput from '../components/PasswordStrengthInput';

export default function ChangePasswordPage() {
  const { showToast } = useToast();
  const [matKhauCu, setMatKhauCu] = useState('');
  const [matKhauMoi, setMatKhauMoi] = useState('');
  const [xacNhan, setXacNhan] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (matKhauMoi !== xacNhan) {
      const msg = 'Xác nhận mật khẩu mới không khớp.';
      setError(msg);
      showToast(msg, 'error');
      return;
    }

    try {
      const { data } = await api.patch('/auth/change-password', {
        mat_khau_cu: matKhauCu,
        mat_khau_moi: matKhauMoi,
      });
      const successMsg = data.message || 'Đổi mật khẩu thành công!';
      setMessage(successMsg);
      showToast('Đổi mật khẩu thành công!', 'success');
      setMatKhauCu('');
      setMatKhauMoi('');
      setXacNhan('');
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Đổi mật khẩu thất bại';
      setError(errMsg);
      showToast(errMsg, 'error');
    }
  };

  return (
    <div style={{ maxWidth: 400, background: '#fff', padding: 20, borderRadius: 8, border: '1px solid #e2e8f0' }}>
      <h2 style={{ marginTop: 0 }}>Đổi mật khẩu</h2>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input
          type="password"
          placeholder="Mật khẩu hiện tại"
          value={matKhauCu}
          onChange={(e) => setMatKhauCu(e.target.value)}
          required
          style={{ padding: 10 }}
        />
        <PasswordStrengthInput
          value={matKhauMoi}
          onChange={setMatKhauMoi}
          placeholder="Mật khẩu mới (8–64 ký tự ASCII)"
          required
        />
        <input
          type="password"
          placeholder="Nhập lại mật khẩu mới"
          value={xacNhan}
          onChange={(e) => setXacNhan(e.target.value)}
          required
          style={{ padding: 10 }}
        />
        {error && <div style={{ color: '#c62828', fontSize: 14 }}>{error}</div>}
        {message && <div style={{ color: '#166534', fontSize: 14 }}>{message}</div>}
        <button type="submit" style={{ padding: 10, cursor: 'pointer' }}>
          Cập nhật mật khẩu
        </button>
      </form>
    </div>
  );
}