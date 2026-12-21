import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function EyeIcon({ open }) {
  if (open) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.77 21.77 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a21.79 21.79 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

const ASCII_PRINTABLE_REGEX = /[^\x21-\x7E]/g;

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [matKhau, setMatKhau] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [hadInvalidEmail, setHadInvalidEmail] = useState(false);
  const [hadInvalidPassword, setHadInvalidPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleBeforeInputAscii = (e) => {
    if (e.data && ASCII_PRINTABLE_REGEX.test(e.data)) {
      e.preventDefault();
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

  const handlePasswordChange = (e) => {
    const raw = e.target.value;
    if (!raw) {
      setHadInvalidPassword(false);
      setMatKhau('');
      return;
    }
    const sliced = raw.slice(0, 64);
    const cleaned = sliced.replace(ASCII_PRINTABLE_REGEX, '');
    setHadInvalidPassword(cleaned !== sliced);
    setMatKhau(cleaned);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim().toLowerCase(), matKhau);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Đăng nhập thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 380, margin: '100px auto', padding: 24, border: '1px solid #ddd', borderRadius: 8 }}>
      <h2 style={{ marginTop: 0 }}>Quản Lý Phòng Thực Hành</h2>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input
          type="email"
          lang="en"
          inputMode="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Email (không dấu)"
          value={email}
          onBeforeInput={handleBeforeInputAscii}
          onChange={handleEmailChange}
          required
          autoComplete="username"
          style={{ padding: 10, borderRadius: 6, border: '1px solid #cbd5e1' }}
        />
        {hadInvalidEmail && (
          <small style={{ color: '#dc2626', fontSize: 12, marginTop: -6 }}>
            Email không hỗ trợ tiếng Việt có dấu hoặc khoảng trắng.
          </small>
        )}

        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <input
            type={showPassword ? 'text' : 'password'}
            lang="en"
            inputMode="latin"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Mật khẩu (8–64 ký tự không dấu)"
            value={matKhau}
            onBeforeInput={handleBeforeInputAscii}
            onChange={handlePasswordChange}
            required
            maxLength={64}
            autoComplete="current-password"
            className="pw-no-reveal"
            style={{
              width: '100%',
              padding: '10px 40px 10px 10px',
              borderRadius: 6,
              border: '1px solid #cbd5e1',
              boxSizing: 'border-box',
            }}
          />
          <button
            type="button"
            aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setShowPassword((prev) => !prev)}
            style={{
              position: 'absolute',
              right: 8,
              background: 'transparent',
              border: 'none',
              padding: 4,
              cursor: 'pointer',
              color: '#475569',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <EyeIcon open={showPassword} />
          </button>
        </div>

        {hadInvalidPassword && (
          <small style={{ color: '#dc2626', fontSize: 12, marginTop: -6 }}>
            Không hỗ trợ tiếng Việt có dấu hoặc khoảng trắng (nên tắt Unikey/EVKey).
          </small>
        )}

        {error && <div style={{ color: '#c62828', fontSize: 14 }}>{error}</div>}
        <button type="submit" disabled={submitting} style={{ padding: 10, cursor: 'pointer' }}>
          {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
        </button>
      </form>
    </div>
  );
}