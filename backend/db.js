const sql = require('mssql/msnodesqlv8');

const connectionString = [
  'Driver={ODBC Driver 18 for SQL Server}',
  `Server=${process.env.DB_SERVER}`,
  `Database=${process.env.DB_DATABASE}`,
  'Trusted_Connection=yes',
  'Encrypt=yes',
  'TrustServerCertificate=yes'
].join(';');

const pool = new sql.ConnectionPool({
  connectionString,
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000
  }
});

async function connectDB() {
  if (!pool.connected) {
    await pool.connect();
  }

  return pool;
}

async function closeDB() {
  if (pool.connected) {
    await pool.close();
  }
}

module.exports = {
  sql,
  pool,
  connectDB,
  closeDB
};
