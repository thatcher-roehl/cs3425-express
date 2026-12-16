import mysql from 'mysql2/promise';

// Credentials come from .env (never hardcoded). DB_USER / DB_PASSWORD are preferred;
// USERNAME / PASSWORD still work (the names used by the course template).
// Note: on Windows the OS already defines USERNAME, and `--env-file` does not
// override variables that already exist, so prefer DB_USER there.
const user = process.env.DB_USER || process.env.USERNAME;
const password = process.env.DB_PASSWORD || process.env.PASSWORD;
const database = process.env.DB_NAME || user;
const host = process.env.DB_HOST || 'classdb.it.mtu.edu';
const port = Number(process.env.DB_PORT || 3306);

if (!user || !password) {
  throw new Error(
    'Missing database configuration (DB_USER/DB_PASSWORD or USERNAME/PASSWORD). ' +
    'Copy .env.example to .env and provide your classdb credentials.'
  );
}

export const connectionConfig = {
  host,
  port,
  database,
  user,
  password,
  ssl: process.env.DB_SSL === 'false' ? undefined : { rejectUnauthorized: false },
  dateStrings: true, // return DATETIME as 'YYYY-MM-DD HH:MM:SS' strings (no timezone surprises)
};

const pool = mysql.createPool({
  ...connectionConfig,
  connectionLimit: 5,
  waitForConnections: true,
});

pool.on('connection', (conn) => {
  conn.on('error', (err) => {
    console.error('Database connection error:', err);
  });
});

export default pool;
