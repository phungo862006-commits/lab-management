import { useEffect, useState } from 'react';
import api from '../api/axios';

export default function StatsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/stats/overview')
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
      <h2 style={{ marginTop: 0 }}>Thống kê tổng quan</h2>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 24 }}>
        {cards.map((c) => (
          <div key={c.label} style={{ background: '#fff', padding: 16, borderRadius: 8, border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: 13, color: '#64748b' }}>{c.label}</div>
            <div style={{ fontSize: 28, fontWeight: 'bold', color: c.color, marginTop: 4 }}>{c.value}</div>
          </div>
        ))}
      </div>

      <div style={{ background: '#fff', padding: 16, borderRadius: 8, border: '1px solid #e2e8f0' }}>
        <h3 style={{ marginTop: 0 }}>Top 5 máy hay hỏng nhất</h3>
        {top_may_hong.length === 0 ? (
          <div style={{ color: '#64748b' }}>Chưa có dữ liệu.</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f1f5f9', textAlign: 'left' }}>
                <th style={{ padding: 10 }}>Số hiệu máy</th>
                <th style={{ padding: 10 }}>Phòng</th>
                <th style={{ padding: 10 }}>Số lần báo hỏng</th>
              </tr>
            </thead>
            <tbody>
              {top_may_hong.map((m, idx) => (
                <tr key={idx} style={{ borderTop: '1px solid #e2e8f0' }}>
                  <td style={{ padding: 10 }}><strong>{m.so_hieu_may}</strong></td>
                  <td style={{ padding: 10 }}>{m.ten_phong}</td>
                  <td style={{ padding: 10 }}>{m.so_lan_hong}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}