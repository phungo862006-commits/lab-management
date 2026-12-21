import { useState, useEffect, useRef } from 'react';

export default function InputModal({
  isOpen,
  title,
  description,
  placeholder = 'Nhập nội dung...',
  confirmText = 'Xác nhận',
  confirmColor = '#2563eb',
  required = true,
  onClose,
  onSubmit,
}) {
  const [value, setValue] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    setValue('');
    setSubmitting(false);
    submittingRef.current = false;
    const timer = setTimeout(() => inputRef.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submittingRef.current) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const trimmed = value.trim();
    if (required && !trimmed) return;

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await onSubmit(trimmed);
      onClose();
    } catch {
      // Lỗi đã được xử lý/toast ở trang gọi; giữ modal mở để người dùng sửa lại
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={() => !submittingRef.current && onClose()}
      style={{
        position: 'fixed',
        inset: 0,
        height: '100dvh',
        background: 'rgba(15, 23, 42, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px calc(16px + env(safe-area-inset-right, 0px)) calc(16px + env(safe-area-inset-bottom, 0px)) calc(16px + env(safe-area-inset-left, 0px))',
        overflowY: 'auto',
        boxSizing: 'border-box',
        zIndex: 1000,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#fff',
          borderRadius: 12,
          width: '100%',
          maxWidth: 440,
          maxHeight: 'calc(100dvh - 32px)',
          overflowY: 'auto',
          padding: 20,
          boxSizing: 'border-box',
          boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
        }}
      >
        <h3 style={{ margin: '0 0 6px', fontSize: 18 }}>{title}</h3>
        {description && (
          <p style={{ margin: '0 0 12px', fontSize: 14, color: '#475569' }}>
            {description}
          </p>
        )}

        <form onSubmit={handleConfirm}>
          <textarea
            ref={inputRef}
            rows={4}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={placeholder}
            disabled={submitting}
            required={required}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: 10,
              borderRadius: 8,
              border: '1px solid #cbd5e1',
              fontSize: 14,
              fontFamily: 'inherit',
              resize: 'vertical',
            }}
          />

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 8,
              marginTop: 14,
            }}
          >
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              style={{
                padding: '8px 14px',
                borderRadius: 8,
                border: '1px solid #cbd5e1',
                background: '#fff',
                cursor: submitting ? 'not-allowed' : 'pointer',
              }}
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting || (required && !value.trim())}
              style={{
                padding: '8px 16px',
                borderRadius: 8,
                border: 'none',
                background: confirmColor,
                color: '#fff',
                cursor: submitting ? 'not-allowed' : 'pointer',
                opacity: submitting || (required && !value.trim()) ? 0.6 : 1,
              }}
            >
              {submitting ? 'Đang gửi...' : confirmText}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}