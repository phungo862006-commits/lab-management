import { useEffect, useState } from 'react';
import api from '../api/axios';

export default function CatalogPage() {
  const [coSoList, setCoSoList] = useState([]);
  const [phongList, setPhongList] = useState([]);
  const [mayList, setMayList] = useState([]);
  const [error, setError] = useState('');

  // Form states
  const [tenCoSo, setTenCoSo] = useState('');
  const [diaChi, setDiaChi] = useState('');
  const [maCoSoChon, setMaCoSoChon] = useState('');
  const [tenPhong, setTenPhong] = useState('');
  const [maPhongChon, setMaPhongChon] = useState('');
  const [soHieuMay, setSoHieuMay] = useState('');

  const loadAll = async () => {
    try {
      const [cs, ph, mt] = await Promise.all([
        api.get('/catalog/co-so'),
        api.get('/catalog/phong'),
        api.get('/catalog/may-tinh'),
      ]);
      setCoSoList(cs.data);
      setPhongList(ph.data);
      setMayList(mt.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Lỗi tải dữ liệu danh mục.');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAction = async (fn) => {
    setError('');
    try {
      await fn();
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Thao tác thất bại.');
    }
  };

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Quản lý Cơ sở, Phòng & Máy tính</h2>
      {error && <div style={{ color: '#c62828', marginBottom: 12 }}>{error}</div>}

      {/* 1. CƠ SỞ */}
      <section style={boxStyle}>
        <h3>1. Cơ sở</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAction(async () => {
              await api.post('/catalog/co-so', { ten_co_so: tenCoSo, dia_chi: diaChi });
              setTenCoSo('');
              setDiaChi('');
            });
          }}
          style={rowStyle}
        >
          <input placeholder="Tên cơ sở" value={tenCoSo} onChange={(e) => setTenCoSo(e.target.value)} required />
          <input placeholder="Địa chỉ" value={diaChi} onChange={(e) => setDiaChi(e.target.value)} />
          <button type="submit">Thêm cơ sở</button>
        </form>
        <ul>
          {coSoList.map((cs) => (
            <li key={cs.ma_co_so} style={itemStyle}>
              <span>
                #{cs.ma_co_so} - <strong>{cs.ten_co_so}</strong> ({cs.dia_chi || 'Chưa có địa chỉ'}) —{' '}
                {cs.dang_hoat_dong ? 'Hoạt động' : 'Đã khóa'}
              </span>
              <button
                onClick={() =>
                  handleAction(() =>
                    api.patch(`/catalog/co-so/${cs.ma_co_so}`, { dang_hoat_dong: !cs.dang_hoat_dong })
                  )
                }
              >
                {cs.dang_hoat_dong ? 'Khóa' : 'Mở khóa'}
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* 2. PHÒNG THỰC HÀNH */}
      <section style={boxStyle}>
        <h3>2. Phòng thực hành</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAction(async () => {
              await api.post('/catalog/phong', { ma_co_so: Number(maCoSoChon), ten_phong: tenPhong });
              setTenPhong('');
            });
          }}
          style={rowStyle}
        >
          <select value={maCoSoChon} onChange={(e) => setMaCoSoChon(e.target.value)} required>
            <option value="">-- Chọn cơ sở --</option>
            {coSoList.filter((c) => c.dang_hoat_dong).map((cs) => (
              <option key={cs.ma_co_so} value={cs.ma_co_so}>{cs.ten_co_so}</option>
            ))}
          </select>
          <input placeholder="Tên phòng (VD: Lab 101)" value={tenPhong} onChange={(e) => setTenPhong(e.target.value)} required />
          <button type="submit">Thêm phòng</button>
        </form>
        <ul>
          {phongList.map((p) => (
            <li key={p.ma_phong} style={itemStyle}>
              <span>
                #{p.ma_phong} - <strong>{p.ten_phong}</strong> (Cơ sở #{p.ma_co_so}) —{' '}
                {p.dang_hoat_dong ? 'Hoạt động' : 'Đã khóa'}
              </span>
              <button
                onClick={() =>
                  handleAction(() =>
                    api.patch(`/catalog/phong/${p.ma_phong}`, { dang_hoat_dong: !p.dang_hoat_dong })
                  )
                }
              >
                {p.dang_hoat_dong ? 'Khóa' : 'Mở khóa'}
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* 3. MÁY TÍNH */}
      <section style={boxStyle}>
        <h3>3. Máy tính</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAction(async () => {
              await api.post('/catalog/may-tinh', { ma_phong: Number(maPhongChon), so_hieu_may: soHieuMay });
              setSoHieuMay('');
            });
          }}
          style={rowStyle}
        >
          <select value={maPhongChon} onChange={(e) => setMaPhongChon(e.target.value)} required>
            <option value="">-- Chọn phòng --</option>
            {phongList.filter((p) => p.dang_hoat_dong).map((p) => (
              <option key={p.ma_phong} value={p.ma_phong}>{p.ten_phong} (CS #{p.ma_co_so})</option>
            ))}
          </select>
          <input placeholder="Số hiệu máy (VD: PC-01)" value={soHieuMay} onChange={(e) => setSoHieuMay(e.target.value)} required />
          <button type="submit">Thêm máy</button>
        </form>
        <ul>
          {mayList.map((m) => (
            <li key={m.ma_may} style={itemStyle}>
              <span>
                <strong>{m.so_hieu_may}</strong> ({m.ten_phong}) — Trạng thái: <strong>{m.trang_thai_hien_tai}</strong> —{' '}
                {m.dang_hoat_dong ? 'Hoạt động' : 'Đã thanh lý/khóa'}
              </span>
              <button
                onClick={() =>
                  handleAction(() =>
                    api.patch(`/catalog/may-tinh/${m.ma_may}`, { dang_hoat_dong: !m.dang_hoat_dong })
                  )
                }
              >
                {m.dang_hoat_dong ? 'Khóa' : 'Mở khóa'}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

const boxStyle = { background: '#fff', padding: 16, borderRadius: 8, marginBottom: 16, border: '1px solid #e2e8f0' };
const rowStyle = { display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 };
const itemStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid #f1f5f9' };