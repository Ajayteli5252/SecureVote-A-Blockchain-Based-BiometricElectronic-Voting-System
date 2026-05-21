require('dotenv').config();
const mysql = require('mysql2/promise');

async function test() {
  console.log('\n🔍 Testing MySQL connection with .env credentials...');
  console.log(`   Host: ${process.env.DB_HOST}`);
  console.log(`   Port: ${process.env.DB_PORT}`);
  console.log(`   User: ${process.env.DB_USER}`);
  console.log(`   Pass: ${process.env.DB_PASSWORD}`);
  console.log(`   DB  : ${process.env.DB_NAME}\n`);

  try {
    // Connect WITHOUT specifying a database first
    const conn = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    });

    console.log('✅ Connected to MySQL successfully!\n');

    // Show existing databases
    const [dbs] = await conn.query('SHOW DATABASES');
    console.log('📂 Existing databases:');
    dbs.forEach(db => console.log('   -', Object.values(db)[0]));

    // Create evm_db if not exists
    await conn.query(`CREATE DATABASE IF NOT EXISTS evm_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    console.log('\n✅ Database "evm_db" created/confirmed!');

    await conn.end();

    // Now connect to evm_db to confirm it works
    const conn2 = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: 'evm_db',
    });
    const [rows] = await conn2.query('SELECT DATABASE() as db');
    console.log('✅ Connected to database:', rows[0].db);
    await conn2.end();

    console.log('\n🎉 All good! You can now run: npm start\n');

  } catch (err) {
    console.error('\n❌ Connection FAILED:', err.message);
    console.error('\n💡 Common fixes:');
    console.error('   1. Make sure MySQL Server is running (check Services)');
    console.error('   2. Verify username/password in .env');
    console.error('   3. Run MySQL Workbench → connect → run: SELECT user, host FROM mysql.user;');
  }
}

test();
