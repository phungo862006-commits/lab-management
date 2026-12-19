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

  // Reset ô nhập và tự focus mỗi khi mở Modal
  useEffect(() => {
    if (isOpen) {
      setValue('');
      setSubmitting(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Đóng khi bấm phím Esc
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const handleConfirm = async (e) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (required && !trimmed) return;

    setSubmitting(true);
    try {
      await onSubmit(trimmed);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={() => !submitting && onClose()}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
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
          padding: 20,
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
                cursor: 'pointer',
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