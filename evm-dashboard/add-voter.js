const pool = require('./backend/config/db');

const names = [
  "Aarav Sharma", "Vivaan Gupta", "Aditya Singh", "Vihaan Patel", "Arjun Reddy",
  "Sai Kumar", "Rohan Das", "Krishna Iyer", "Ishaan Verma", "Shaurya Mishra",
  "Aadhya Reddy", "Diya Patel", "Ananya Sharma", "Myra Gupta", "Pari Singh"
];

async function seedVoters() {
  try {
    const conn = await pool.getConnection();
    console.log('Connected to MySQL');
    
    // Create 20 dummy voters (IDs 1 to 20)
    for (let i = 1; i <= 20; i++) {
      const voterId = String(i);
      const randomName = names[Math.floor(Math.random() * names.length)] + " " + i;
      
      const [rows] = await conn.query('SELECT * FROM voters WHERE voter_id = ?', [voterId]);
      
      if (rows.length === 0) {
        await conn.query(
          'INSERT INTO voters (voter_id, name, isCitizen, hasVoted) VALUES (?, ?, 1, 0)', 
          [voterId, randomName]
        );
        console.log(`✅ Added Voter ID: ${voterId} (${randomName})`);
      } else {
        console.log(`⚠️ Voter ID: ${voterId} already exists!`);
      }
    }
    
    conn.release();
    console.log('\n🎉 All dummy voters added successfully! You can now scan any finger ID from 1 to 20.');
    process.exit(0);
  } catch (err) {
    console.error('Error:', err);
    process.exit(1);
  }
}

seedVoters();
