const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

async function updateCandidates() {
    const pool = mysql.createPool({
        host: process.env.DB_HOST || '127.0.0.1',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'evm_db',
        port: parseInt(process.env.DB_PORT) || 3306,
    });

    try {
        console.log('🔄 Updating candidates to A, B, C, D...');
        
        // Clear existing candidates to avoid name conflicts
        await pool.query('DELETE FROM candidates');
        await pool.query('ALTER TABLE candidates AUTO_INCREMENT = 1');

        const newCandidates = [
            { name: 'Political Party A', party: 'A', symbol: '🅰️' },
            { name: 'Political Party B', party: 'B', symbol: '🅱️' },
            { name: 'Political Party C', party: 'C', symbol: '©️' },
            { name: 'Political Party D', party: 'D', symbol: '🆔' }
        ];

        for (const c of newCandidates) {
            await pool.query(
                'INSERT INTO candidates (name, party, symbol) VALUES (?, ?, ?)',
                [c.name, c.party, c.symbol]
            );
        }

        console.log('✅ Candidates updated successfully!');
    } catch (err) {
        console.error('❌ Error updating candidates:', err.message);
    } finally {
        await pool.end();
    }
}

updateCandidates();
