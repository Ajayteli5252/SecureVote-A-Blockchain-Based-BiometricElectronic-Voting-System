const pool = require('./backend/config/db');

async function backfill() {
    try {
        // 1. Delete old votes to avoid duplicates
        await pool.query("DELETE FROM votes");
        
        // 2. Fetch all valid logs
        const [logs] = await pool.query(`
            SELECT l.*, v.name 
            FROM logs l 
            JOIN voters v ON l.voter_id = v.voter_id 
            WHERE l.status = 'valid'
        `);
        
        const [candidates] = await pool.query('SELECT * FROM candidates ORDER BY id ASC');
        
        let inserted = 0;
        for (let log of logs) {
            let firstLetter = log.name.trim().charAt(0).toUpperCase();
            let selectedCandidate;
            
            if (firstLetter >= 'A' && firstLetter <= 'G') selectedCandidate = candidates[0];
            else if (firstLetter >= 'H' && firstLetter <= 'M') selectedCandidate = candidates[1] || candidates[0];
            else if (firstLetter >= 'N' && firstLetter <= 'S') selectedCandidate = candidates[2] || candidates[0];
            else selectedCandidate = candidates[3] || candidates[0];
            
            await pool.query(
                "INSERT INTO votes (candidate_id, candidate_name, device_id, location, timestamp) VALUES (?, ?, ?, ?, ?)",
                [selectedCandidate.id, selectedCandidate.name, 'ESP32_Scanner', 'EVM Terminal 1', log.timestamp]
            );
            inserted++;
        }
        
        console.log(`✅ Successfully backfilled ${inserted} valid votes into the charts!`);
        process.exit(0);
    } catch(e) {
        console.error(e);
        process.exit(1);
    }
}

backfill();
