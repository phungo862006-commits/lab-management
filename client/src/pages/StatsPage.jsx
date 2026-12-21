import { useEffect, useState } from 'react';
import api from '../api/axios';

export default function StatsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/stats/overview')
      .then((res) => setData(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Lỗi tải thống kê.'));
  }, []);

  if (error) return <div style={{ color: '#c62828' }}>{error}</div>;
  if (!data) return <div>Đang tải thống kê...</div>;

  const { summary, top_may_hong } = data;
  const cards = [
    { label: 'Tổng phiếu', value: summary.tong_phieu, color: '#1e293b' },
    { label: 'Đang xử lý', value: summary.dang_xu_ly, color: '#2563eb' },
    { label: 'Đã hoàn thành', value: summary.da_hoan_thanh, color: '#16a34a' },
    { label: 'Quá hạn SLA', value: summary.tong_qua_han_sla, color: '#dc2626' },
    { label: 'Đã thanh lý', value: summary.da_thanh_ly, color: '#64748b' },
  ];

  return (
    <div>
      <div className="page-header">
        <h2 className="page-title">Thống kê tổng quan</h2>
      </div>

      <div className="stat-grid" style={{ marginBottom: 24 }}>
        {cards.map((c) => (
          <div key={c.label} className="stat-card">
            <div className="stat-label">{c.label}</div>
            <div className="stat-value" style={{ color: c.color }}>
              {c.value}
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Top 5 máy hay hỏng nhất</h3>
        {top_may_hong.length === 0 ? (
          <div style={{ color: '#64748b' }}>Chưa có dữ liệu.</div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Số hiệu máy</th>
                  <th>Phòng</th>
                  <th>Số lần báo hỏng</th>
                </tr>
              </thead>
              <tbody>
                {top_may_hong.map((m, idx) => (
                  <tr key={m.ma_may ?? `${m.so_hieu_may}-${idx}`}>
                    <td>
                      <strong>{m.so_hieu_may}</strong>
                    </td>
                    <td>{m.ten_phong}</td>
                    <td>{m.so_lan_hong}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}