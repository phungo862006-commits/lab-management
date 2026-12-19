import { createContext, useContext, useState, useCallback } from 'react';

const ToastContext = createContext(null);

const COLORS = {
  success: { bg: '#16a34a', border: '#15803d' },
  error: { bg: '#dc2626', border: '#b91c1c' },
  info: { bg: '#2563eb', border: '#1d4ed8' },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);

    setTimeout(() => {
      removeToast(id);
    }, 3500);
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      {/* Khung chứa các Toast nổi ở góc phải trên */}
      <div
        style={{
          position: 'fixed',
          top: 16,
          right: 16,
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          maxWidth: 'calc(100vw - 32px)',
          width: 340,
          pointerEvents: 'none',
        }}
      >
        {toasts.map((toast) => {
          const styleColor = COLORS[toast.type] || COLORS.info;
          return (
            <div
              key={toast.id}
              style={{
                background: styleColor.bg,
                borderLeft: `4px solid ${styleColor.border}`,
                color: '#fff',
                padding: '12px 14px',
                borderRadius: 8,
                boxShadow: '0 4px 12px rgba(0,0,0,0.18)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                fontSize: 14,
                lineHeight: 1.4,
                pointerEvents: 'auto',
              }}
            >
              <span>{toast.message}</span>
              <button
                onClick={() => removeToast(toast.id)}
                aria-label="Đóng thông báo"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#fff',
                  cursor: 'pointer',
                  fontSize: 16,
                  lineHeight: 1,
                  padding: 0,
                  opacity: 0.85,
                }}
              >
                ×
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast phải được dùng bên trong ToastProvider');
  return ctx;
}