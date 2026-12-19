const express = require('express');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const catalogRoutes = require('./routes/catalog');
const userRoutes = require('./routes/users');
const ticketRoutes = require('./routes/tickets');
const statsRoutes = require('./routes/stats');
const { startTicketCronJobs } = require('./jobs/ticketCron');

const app = express();

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      // Cho phép gọi từ Postman/PowerShell (không có origin) hoặc domain trong danh sách
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      callback(new Error('Bị chặn bởi chính sách CORS.'));
    },
  })
);
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/users', userRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/stats', statsRoutes);

const PORT = process.env.PORT || 5000;
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.listen(PORT, () => {
  console.log(`Server đang chạy tại http://localhost:${PORT}`);
  startTicketCronJobs();
});