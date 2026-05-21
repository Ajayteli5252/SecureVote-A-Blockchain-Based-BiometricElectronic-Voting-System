const mysql = require('mysql2/promise');
const path  = require('path');

// ─────────────────────────────────────────
//  Load .env from project root (2 levels up from backend/config/)
// ─────────────────────────────────────────
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

// ─────────────────────────────────────────
//  Step 1: Create the database if it doesn't exist
//  (connects WITHOUT specifying a database)
// ─────────────────────────────────────────
async function ensureDatabase() {
  const dbName = process.env.DB_NAME || 'evm_db';
  let conn;
  try {
    conn = await mysql.createConnection({
      host:     process.env.DB_HOST     || '127.0.0.1',
      user:     process.env.DB_USER     || 'root',
      password: process.env.DB_PASSWORD || '',
      port:     parseInt(process.env.DB_PORT) || 3306,
    });
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    console.log(`✅ Database "${dbName}" confirmed / created`);
  } catch (err) {
    console.error('\n❌ MySQL CONNECTION FAILED');
    console.error('━'.repeat(50));
    console.error(`   Host     : ${process.env.DB_HOST || '127.0.0.1'}`);
    console.error(`   Port     : ${process.env.DB_PORT || 3306}`);
    console.error(`   User     : ${process.env.DB_USER || 'root'}`);
    console.error(`   Database : ${dbName}`);
    console.error(`   Error    : ${err.message}`);
    console.error('━'.repeat(50));
    console.error('\n💡 Common fixes:');
    console.error('   1. Make sure MySQL Server is running (check Windows Services)');
    console.error('   2. Verify username/password in .env');
    console.error('   3. Run: node test-db.js  to diagnose\n');
    process.exit(1);
  } finally {
    if (conn) await conn.end();
  }
}

// ─────────────────────────────────────────
//  Step 2: MySQL Connection Pool
//  (connects TO the database)
// ─────────────────────────────────────────
const pool = mysql.createPool({
  host:               process.env.DB_HOST     || '127.0.0.1',
  user:               process.env.DB_USER     || 'root',
  password:           process.env.DB_PASSWORD || '',
  database:           process.env.DB_NAME     || 'evm_db',
  port:               parseInt(process.env.DB_PORT) || 3306,
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:         0
});

// ─────────────────────────────────────────
//  Step 3: Auto-create tables on startup
// ─────────────────────────────────────────
async function initializeDatabase() {
  // First ensure the DB itself exists
  await ensureDatabase();

  let conn;
  try {
    conn = await pool.getConnection();
    console.log('✅ MySQL pool connected successfully');

    // 1. voters — registered fingerprint users
    await conn.query(`
      CREATE TABLE IF NOT EXISTS voters (
        id        INT AUTO_INCREMENT PRIMARY KEY,
        voter_id  VARCHAR(50) UNIQUE NOT NULL,
        name      VARCHAR(100) NOT NULL,
        isCitizen BOOLEAN DEFAULT TRUE,
        hasVoted  BOOLEAN DEFAULT FALSE
      )
    `);
    console.log('✅ voters table ready');

    // 2. logs — every scan attempt
    await conn.query(`
      CREATE TABLE IF NOT EXISTS logs (
        id        INT AUTO_INCREMENT PRIMARY KEY,
        voter_id  VARCHAR(50) NOT NULL,
        status    ENUM('valid','multiple','invalid') NOT NULL,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ logs table ready');

    // 3. candidates — election candidates
    await conn.query(`
      CREATE TABLE IF NOT EXISTS candidates (
        id     INT AUTO_INCREMENT PRIMARY KEY,
        name   VARCHAR(100) NOT NULL UNIQUE,
        party  VARCHAR(100),
        symbol VARCHAR(10)
      )
    `);
    console.log('✅ candidates table ready');

    // 4. votes — actual valid cast votes (linked to candidates)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS votes (
        id             INT AUTO_INCREMENT PRIMARY KEY,
        candidate_id   INT NOT NULL,
        candidate_name VARCHAR(100) NOT NULL,
        device_id      VARCHAR(100),
        location       VARCHAR(100),
        timestamp      DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ votes table ready');

    // Seed default candidates (Indian Political Parties)
    const defaultCandidates = [
      { name: 'Political Party A', party: 'A', symbol: '🅰️' },
      { name: 'Political Party B', party: 'B', symbol: '🅱️' },
      { name: 'Political Party C', party: 'C', symbol: '©️' },
      { name: 'Political Party D', party: 'D', symbol: '🆔' }
    ];
    for (const c of defaultCandidates) {
      await conn.query(
        `INSERT IGNORE INTO candidates (name, party, symbol) VALUES (?, ?, ?)`,
        [c.name, c.party, c.symbol]
      );
    }
    console.log('✅ Political parties seeded');
    console.log('━'.repeat(50));
    console.log('🎉 MySQL database fully initialized!\n');

  } catch (err) {
    console.error('❌ Database initialization error:', err.message);
    console.error('   → Make sure MySQL is running and credentials in .env are correct');
    process.exit(1);
  } finally {
    if (conn) conn.release();
  }
}

// Run initialization
initializeDatabase();

module.exports = pool;
