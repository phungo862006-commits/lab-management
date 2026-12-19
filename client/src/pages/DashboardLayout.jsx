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
  const allowedMenu = MENU_ITEMS.filter((item) => item.roles.includes(user.vai_tro));

  return (
    <div style={{ display: 'flex', minHeight: '100vh', fontFamily: 'sans-serif' }}>
      <aside style={{ width: 240, background: '#1e293b', color: '#fff', padding: 16, display: 'flex', flexDirection: 'column' }}>
        <h3 style={{ marginTop: 0 }}>Lab Manager</h3>
        <div style={{ fontSize: 13, color: '#94a3b8', marginBottom: 20 }}>
          <div>{user.ho_ten}</div>
          <div>Vai trò: <strong>{user.vai_tro}</strong></div>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
          {allowedMenu.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px',
                borderRadius: 6, textDecoration: 'none', color: '#fff',
                background: isActive ? '#334155' : 'transparent',
              })}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <button
          onClick={logout}
          style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 10, cursor: 'pointer', background: '#ef4444', color: '#fff', border: 'none', borderRadius: 6 }}
        >
          <LogOut size={16} /> Đăng xuất
        </button>
      </aside>

      <main style={{ flex: 1, padding: 24, background: '#f8fafc' }}>
        <Outlet />
      </main>
    </div>
  );
}