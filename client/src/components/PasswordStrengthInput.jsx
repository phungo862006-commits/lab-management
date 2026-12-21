import { useState } from 'react';

const ASCII_PRINTABLE_REGEX = /[^\x21-\x7E]/g;

export function getPasswordScore(pw) {
  const str = typeof pw === 'string' ? pw : '';
  let score = 0;
  if (str.length >= 8) score++;
  if (/[A-Z]/.test(str)) score++;
  if (/[0-9]/.test(str)) score++;
  if (/[^A-Za-z0-9]/.test(str)) score++;
  return score;
}

const LEVELS = [
  { label: '', color: '#e2e8f0' },
  { label: 'Yếu', color: '#dc2626' },
  { label: 'Trung bình', color: '#f59e0b' },
  { label: 'Khá mạnh', color: '#3b82f6' },
  { label: 'Mạnh', color: '#16a34a' },
];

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

export default function PasswordStrengthInput({
  value = '',
  onChange,
  placeholder = 'Nhập mật khẩu (8–64 ký tự không dấu)',
  required = true,
}) {
  const [hadInvalidChar, setHadInvalidChar] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isComposing, setIsComposing] = useState(false);
  const safeValue = typeof value === 'string' ? value : '';

  const applyFilter = (raw) => {
    if (raw === '') {
      setHadInvalidChar(false);
      onChange?.('');
      return;
    }
    const sliced = raw.slice(0, 64);
    const cleaned = sliced.replace(ASCII_PRINTABLE_REGEX, '');
    setHadInvalidChar(cleaned !== sliced);
    onChange?.(cleaned);
  };

  const handleBeforeInput = (e) => {
    if (e.data && ASCII_PRINTABLE_REGEX.test(e.data)) {
      e.preventDefault();
      setHadInvalidChar(true);
    }
  };

  const handleChange = (e) => {
    const raw = e.target.value;
    if (raw === '') {
      setHadInvalidChar(false);
      onChange?.('');
      return;
    }
    if (isComposing || e.nativeEvent?.isComposing) {
      const sliced = raw.slice(0, 64);
      setHadInvalidChar(ASCII_PRINTABLE_REGEX.test(sliced));
      onChange?.(sliced);
      return;
    }
    applyFilter(raw);
  };

  const score = getPasswordScore(safeValue);
  const level = LEVELS[score];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <input
          type={showPassword ? 'text' : 'password'}
          lang="en"
          inputMode="latin"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={safeValue}
          onBeforeInput={handleBeforeInput}
          onChange={handleChange}
          onCompositionStart={() => setIsComposing(true)}
          onCompositionEnd={(e) => {
            setIsComposing(false);
            applyFilter(e.target.value);
          }}
          placeholder={placeholder}
          maxLength={64}
          required={required}
          className="pw-no-reveal"
          style={{
            width: '100%',
            padding: '8px 38px 8px 10px',
            borderRadius: 8,
            border: '1px solid #cbd5e1',
            fontSize: 14,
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

      {hadInvalidChar && (
        <small style={{ color: '#dc2626', fontSize: 12 }}>
          Không hỗ trợ tiếng Việt có dấu hoặc khoảng trắng (nên chuyển Unikey/EVKey sang tiếng Anh).
        </small>
      )}

      {safeValue.length > 0 && (
        <div>
          <div style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
            {[1, 2, 3, 4].map((step) => (
              <div
                key={step}
                style={{
                  flex: 1,
                  height: 5,
                  borderRadius: 4,
                  background: score >= step ? level.color : '#e2e8f0',
                  transition: 'background 0.2s',
                }}
              />
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
            <span style={{ color: level.color, fontWeight: 600 }}>
              Độ mạnh: {level.label}
            </span>
            <span style={{ color: '#64748b' }}>{safeValue.length}/64</span>
          </div>

          <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
            {safeValue.length >= 8 ? '✓' : '○'} ≥8 ký tự ·{' '}
            {/[A-Z]/.test(safeValue) ? '✓' : '○'} Chữ hoa ·{' '}
            {/[0-9]/.test(safeValue) ? '✓' : '○'} Số ·{' '}
            {/[^A-Za-z0-9]/.test(safeValue) ? '✓' : '○'} Ký tự đặc biệt
          </div>
        </div>
      )}
    </div>
  );
}