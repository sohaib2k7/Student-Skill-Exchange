require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { connectDB, closeDB } = require('./db');
const studentRoutes = require('./src/routes/studentRoutes');
const skillRoutes = require('./src/routes/skillRoutes');
const requestRoutes = require('./src/routes/requestRoutes');
const sessionFeedbackRoutes = require('./src/routes/sessionFeedbackRoutes');
const dashboardRoutes = require('./src/routes/dashboardRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: process.env.CORS_ORIGIN || '*'
}));
app.use(express.json());

app.use('/api/students', studentRoutes);
app.use('/api/skills', skillRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api', sessionFeedbackRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.get('/api/health', async (req, res, next) => {
  try {
    const pool = await connectDB();

    await pool.request().query('SELECT 1 AS ok');

    res.status(200).json({
      status: 'ok',
      database: 'connected'
    });
  } catch (error) {
    next(error);
  }
});

app.use((req, res) => {
  res.status(404).json({
    error: 'Route not found'
  });
});

app.use((error, req, res, next) => {
  console.error('Server error:', error);

  res.status(error.status || 500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development'
      ? error.message
      : undefined
  });
});

async function startServer() {
  try {
    await connectDB();
    console.log('Connected to SQL Server database: SkillExchangeDB');

    app.listen(PORT, () => {
      console.log(`Server is running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Could not connect to SQL Server:', error.message);
    process.exit(1);
  }
}

async function stopServer() {
  await closeDB();
  process.exit(0);
}

process.on('SIGINT', stopServer);
process.on('SIGTERM', stopServer);

if (require.main === module) {
  startServer();
}

module.exports = app;
