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
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const allowedMenu = MENU_ITEMS.filter((item) => item.roles.includes(user?.vai_tro));
  const closeMobile = () => setMobileOpen(false);
  const avatarChar = (user?.ho_ten || user?.email || 'U').charAt(0).toUpperCase();

  return (
    <div className="app-shell">
      <header className="mobile-topbar">
        <button
          type="button"
          className="collapse-btn"
          onClick={() => setMobileOpen(true)}
          aria-label="Mở menu"
        >
          ☰
        </button>
        <strong style={{ fontSize: 15 }}>Lab Manager</strong>
        <span style={{ fontSize: 12, opacity: 0.8 }}>{user?.vai_tro}</span>
      </header>

      <div
        className={`sidebar-backdrop ${mobileOpen ? 'mobile-open' : ''}`}
        onClick={closeMobile}
      />

      <aside
        className={`glass-sidebar ${collapsed ? 'collapsed' : ''} ${
          mobileOpen ? 'mobile-open' : ''
        }`}
      >
        <div className="sidebar-header">
          <div className="brand-box">
            <div className="brand-icon">💻</div>
            <span className="brand-text">Lab Manager</span>
          </div>

          <button
            type="button"
            className="collapse-btn"
            onClick={() =>
              window.innerWidth <= 768
                ? closeMobile()
                : setCollapsed((prev) => !prev)
            }
            title={collapsed ? 'Mở rộng' : 'Thu gọn'}
          >
            {mobileOpen ? '×' : collapsed ? '»' : '«'}
          </button>
        </div>

        <nav className="sidebar-nav">
          {allowedMenu.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={closeMobile}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              title={label}
            >
              <Icon size={18} />
              <span className="nav-label">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-pill">
            <div className="user-avatar">{avatarChar}</div>
            <div
              className="user-meta"
              style={{ overflow: 'hidden' }}
            >
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: '#fff',
                  whiteSpace: 'nowrap',
                  textOverflow: 'ellipsis',
                  overflow: 'hidden',
                }}
              >
                {user?.ho_ten || 'Người dùng'}
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>{user?.vai_tro}</div>
            </div>
          </div>

          <button
            type="button"
            className="logout-btn"
            onClick={() => {
              closeMobile();
              logout();
            }}
            title="Đăng xuất"
          >
            <LogOut size={16} />
            <span className="logout-text">Đăng xuất</span>
          </button>
        </div>
      </aside>

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}