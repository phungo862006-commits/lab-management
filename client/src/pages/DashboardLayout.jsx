import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { LogOut, Wrench, Monitor, Users, Building2, BarChart3, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const MENU_ITEMS = [
  { to: '/thong-ke', label: 'Thống kê', icon: BarChart3, roles: ['ADMIN', 'FINANCE', 'ENGINEER'] },
  { to: '/tickets', label: 'Phiếu báo hỏng', icon: Wrench, roles: ['ADMIN', 'FINANCE', 'ENGINEER', 'STAFF', 'TEACHER'] },
  { to: '/may-tinh', label: 'Phòng & Máy tính', icon: Monitor, roles: ['ADMIN', 'FINANCE', 'ENGINEER', 'STAFF', 'TEACHER'] },
  { to: '/danh-muc', label: 'Quản lý Cơ sở', icon: Building2, roles: ['ADMIN'] },
  { to: '/tai-khoan', label: 'Quản lý Tài khoản', icon: Users, roles: ['ADMIN', 'ENGINEER'] },
  { to: '/doi-mat-khau', label: 'Đổi mật khẩu', icon: KeyRound, roles: ['ADMIN', 'FINANCE', 'ENGINEER', 'STAFF', 'TEACHER'] },
];

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const allowedMenu = MENU_ITEMS.filter((item) => item.roles.includes(user.vai_tro));
  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="dashboard-wrapper">
      {/* Thanh tiêu đề chỉ hiện trên điện thoại */}
      <header className="mobile-header">
        <button
          type="button"
          className="menu-btn"
          onClick={() => setMenuOpen(true)}
          aria-label="Mở menu"
        >
          ☰
        </button>
        <strong>Quản Lý Phòng Máy</strong>
        <span style={{ fontSize: 12, opacity: 0.85 }}>{user?.vai_tro}</span>
      </header>

      {/* Lớp nền mờ khi mở Sidebar trên điện thoại */}
      <div
        className={`sidebar-overlay ${menuOpen ? 'open' : ''}`}
        onClick={closeMenu}
      />

      {/* Sidebar */}
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0, color: '#fff' }}>Lab Manager</h3>
          {menuOpen && (
            <button
              type="button"
              onClick={closeMenu}
              aria-label="Đóng menu"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#fff',
                fontSize: 22,
                lineHeight: 1,
                cursor: 'pointer',
              }}
            >
              ×
            </button>
          )}
        </div>

        <div style={{ fontSize: 13, color: '#94a3b8', marginBottom: 20 }}>
          <div>{user.ho_ten}</div>
          <div>
            Vai trò: <strong>{user.vai_tro}</strong>
          </div>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
          {allowedMenu.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={closeMenu}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 6,
                textDecoration: 'none',
                color: '#fff',
                background: isActive ? '#334155' : 'transparent',
              })}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => {
            closeMenu();
            logout();
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            padding: 10,
            marginTop: 16,
            cursor: 'pointer',
            background: '#ef4444',
            color: '#fff',
            border: 'none',
            borderRadius: 6,
          }}
        >
          <LogOut size={16} /> Đăng xuất
        </button>
      </aside>

      {/* Nội dung chính */}
      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}