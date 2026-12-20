# 💻 Lab Management System (Hệ thống Quản lý Phòng Thực Hành)

Hệ thống nội bộ quản lý thiết bị và tiếp nhận/xử lý phiếu báo hỏng máy tính cho quy mô 3 cơ sở (10–50 người dùng), tối ưu hóa thao tác báo hỏng nhanh trên điện thoại cho Giáo viên.

🔗 **Live Demo:** https://lab-management.phungo862006.workers.dev

> **Tài khoản Demo:** Hệ thống tắt đăng ký công khai và phục vụ dữ liệu nội bộ — liên hệ tác giả để cấp tài khoản trải nghiệm (`TEACHER` / `STAFF` giới hạn quyền).

## ✨ Tính năng & Nghiệp vụ chính

- **Phân quyền 5 vai trò (RBAC):** `ADMIN`, `FINANCE`, `ENGINEER` (giới hạn tối đa 3 `STAFF` hoạt động/cơ sở), `STAFF`, `TEACHER`. Tắt đăng ký công khai.
- **State Machine 7 trạng thái phiếu:**
  `OPEN` → `IN_PROGRESS` → `ESCALATED_FINANCE` / `WAITING_PARTS` → `FIXED_PENDING_CONFIRM` → `COMPLETED` / `CLOSED_UNREPAIRABLE`.
  Mọi thay đổi trạng thái đều chạy trong **Database Transaction** và tự động ghi nhật ký (`nhat_ky_phieu`).
- **Tự động hóa SLA (Cron Job):** Tự động quét mỗi 5 phút bằng **Atomic Update** để đẩy phiếu quá hạn 24h hành chính lên Tài vụ và tự đóng phiếu chờ xác nhận sau 48h hành chính (bỏ qua Thứ 7, Chủ nhật).
- **Thông báo bất đồng bộ:** Gửi email tự động qua Resend API theo cơ chế fire-and-forget (không làm chậm response).
- **UI/UX:** Floating Glassy Sidebar (hỗ trợ thu gọn mini-rail trên máy tính, trượt drawer trên điện thoại), Modal & Toast tự xây dựng (0 thư viện UI ngoài).

## 🛡️ Điểm nhấn Bảo mật & Thiết kế Database

- **Thu hồi quyền tức thì:** Middleware xác thực JWT Bearer kết hợp kiểm tra trực tiếp trạng thái `dang_hoat_dong` trong PostgreSQL.
- **Chống IDOR (Insecure Direct Object Reference):** Backend tự động ép `ma_co_so` từ token và `JOIN` qua bảng `phong_thuc_hanh`, chặn truy cập chéo cơ sở.
- **Toàn vẹn dữ liệu ở tầng DB:** Dùng **Partial Unique Index** (`idx_mot_phieu_mo_moi_may`) để chặn tạo trùng phiếu đang mở cho cùng một máy tính, tránh race condition.
- **Trạng thái suy dẫn & Xóa mềm:** Trạng thái máy tính được suy ra trực tiếp từ phiếu đang mở (`LEFT JOIN`), danh mục dùng xóa mềm (`dang_hoat_dong`).

## 🛠️ Tech Stack & Hạ tầng

- **Frontend:** React (Vite), Axios, CSS thuần (Responsive). Deploy trên Cloudflare Workers.
- **Backend:** Node.js, Express, `bcryptjs`, `jsonwebtoken`, `node-cron`. Deploy trên Render.
- **Database:** PostgreSQL (Neon Serverless, SSL).

## 📸 Giao diện

### Desktop (Thống kê & Nhật ký xử lý)

| Glassy Sidebar (Mở rộng) | Sidebar Mini-rail (Thu gọn) |
| :---: | :---: |
| ![Desktop View](./docs/desktop.png) | ![Desktop Mini Sidebar](./docs/desktop-mini.png) |

![Tickets View](./docs/tickets.png)

### Mobile (Thao tác báo hỏng nhanh)

| Phòng & Máy tính | Menu Drawer |
| :---: | :---: |
| ![Mobile View](./docs/mobile.png) | ![Mobile Drawer](./docs/mobile-drawer.png) |

## 🚀 Cài đặt chạy Local

1. Clone repo và cài đặt thư viện cho cả `server/` và `client/`.
2. Copy `.env.example` thành `.env` ở cả 2 thư mục và điền thông số DB/JWT.
3. Chạy `server/db/schema.sql` trên PostgreSQL và chạy `node server/db/seedAdmin.js` để tạo tài khoản Admin gốc.
4. Chạy `npm run dev` ở cả `server/` và `client/`.