-- 1. Bảng Cơ sở
CREATE TABLE co_so (
    ma_co_so SERIAL PRIMARY KEY,
    ten_co_so VARCHAR(100) NOT NULL UNIQUE,
    dia_chi TEXT,
    dang_hoat_dong BOOLEAN NOT NULL DEFAULT TRUE,
    ngay_tao TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ngay_cap_nhat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Bảng Phòng thực hành
CREATE TABLE phong_thuc_hanh (
    ma_phong SERIAL PRIMARY KEY,
    ma_co_so INT NOT NULL REFERENCES co_so(ma_co_so),
    ten_phong VARCHAR(100) NOT NULL,
    dang_hoat_dong BOOLEAN NOT NULL DEFAULT TRUE,
    ngay_tao TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ngay_cap_nhat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (ma_co_so, ten_phong)
);

-- 3. Bảng Máy tính
CREATE TABLE may_tinh (
    ma_may SERIAL PRIMARY KEY,
    ma_phong INT NOT NULL REFERENCES phong_thuc_hanh(ma_phong),
    so_hieu_may VARCHAR(50) NOT NULL,
    dang_hoat_dong BOOLEAN NOT NULL DEFAULT TRUE,
    ngay_tao TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ngay_cap_nhat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (ma_phong, so_hieu_may)
);

-- 4. Bảng Người dùng
CREATE TABLE nguoi_dung (
    ma_nguoi_dung SERIAL PRIMARY KEY,
    ma_co_so INT REFERENCES co_so(ma_co_so),           -- NULL cho ADMIN và FINANCE
    nguoi_tao_id INT REFERENCES nguoi_dung(ma_nguoi_dung), -- NULL cho Admin gốc
    ho_ten VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    vai_tro VARCHAR(20) NOT NULL CHECK (
        vai_tro IN ('ADMIN', 'FINANCE', 'ENGINEER', 'STAFF', 'TEACHER')
    ),
    mat_khau_ma_hoa TEXT NOT NULL,
    dang_hoat_dong BOOLEAN NOT NULL DEFAULT TRUE,
    ngay_tao TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ngay_cap_nhat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Bảng Phiếu báo hỏng
CREATE TABLE phieu_bao_hong (
    ma_phieu SERIAL PRIMARY KEY,
    ma_may INT NOT NULL REFERENCES may_tinh(ma_may),
    nguoi_bao_id INT NOT NULL REFERENCES nguoi_dung(ma_nguoi_dung),
    nguoi_sua_id INT REFERENCES nguoi_dung(ma_nguoi_dung),
    nguoi_xac_nhan_id INT REFERENCES nguoi_dung(ma_nguoi_dung),
    mo_ta_loi TEXT NOT NULL,
    trang_thai VARCHAR(30) NOT NULL DEFAULT 'OPEN' CHECK (
        trang_thai IN (
            'OPEN',
            'IN_PROGRESS',
            'ESCALATED_FINANCE',
            'WAITING_PARTS',
            'FIXED_PENDING_CONFIRM',
            'COMPLETED',
            'CLOSED_UNREPAIRABLE'
        )
    ),
    han_xu_ly TIMESTAMPTZ NOT NULL,
    bi_qua_han BOOLEAN NOT NULL DEFAULT FALSE,
    so_lan_tu_choi INT NOT NULL DEFAULT 0,
    ngay_tao TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ngay_cap_nhat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ngay_sua_xong TIMESTAMPTZ,
    ngay_xac_nhan TIMESTAMPTZ
);

-- 6. Bảng Nhật ký phiếu
CREATE TABLE nhat_ky_phieu (
    ma_nhat_ky SERIAL PRIMARY KEY,
    ma_phieu INT NOT NULL REFERENCES phieu_bao_hong(ma_phieu),
    ma_nguoi_dung INT REFERENCES nguoi_dung(ma_nguoi_dung), -- NULL nếu do Cron Job
    hanh_dong VARCHAR(50) NOT NULL,
    ghi_chu TEXT,
    ngay_tao TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- BẢO VỆ TẦNG DB: Chặn tạo trùng phiếu đang mở cho cùng 1 máy
CREATE UNIQUE INDEX idx_mot_phieu_mo_moi_may
ON phieu_bao_hong (ma_may)
WHERE trang_thai NOT IN ('COMPLETED', 'CLOSED_UNREPAIRABLE');

-- 1. Tăng tốc lọc phiếu theo trạng thái và quét SLA trong Cron Job (chạy mỗi 5 phút)
CREATE INDEX IF NOT EXISTS idx_phieu_trang_thai
ON phieu_bao_hong (trang_thai);

-- 2. Tăng tốc LEFT JOIN suy ra trạng thái máy ở ComputersPage và Top 5 máy hỏng ở StatsPage
CREATE INDEX IF NOT EXISTS idx_phieu_ma_may
ON phieu_bao_hong (ma_may);

-- 3. Tăng tốc tải nhật ký khi mở chi tiết phiếu (GET /api/tickets/:id)
CREATE INDEX IF NOT EXISTS idx_nhat_ky_ma_phieu
ON nhat_ky_phieu (ma_phieu);

-- 4. Tăng tốc JOIN chống IDOR (may_tinh -> phong_thuc_hanh) và lọc máy theo phòng
CREATE INDEX IF NOT EXISTS idx_may_tinh_ma_phong
ON may_tinh (ma_phong);

-- 5. Tăng tốc getEmailsByRole (gửi Gmail) và kiểm tra giới hạn 3 STAFF hoạt động/cơ sở
CREATE INDEX IF NOT EXISTS idx_nguoi_dung_role_coso_active
ON nguoi_dung (vai_tro, ma_co_so)
WHERE dang_hoat_dong = TRUE;