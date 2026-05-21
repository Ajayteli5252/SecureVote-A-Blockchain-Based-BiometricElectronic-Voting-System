/**
 * Dummy Data File for EVM Dashboard Testing
 * This file is completely optional and can be deleted without affecting the application
 * Usage: node backend/dummyData.js --seed (to add dummy data)
 *        node backend/dummyData.js --clean (to remove dummy data)
 */

const db = require('./config/db');

// Dummy data configuration
const DUMMY_CANDIDATES = [
    { id: 1, name: 'Candidate A', party: 'Party A', symbol: '☆' },
    { id: 2, name: 'Candidate B', party: 'Party B', symbol: '◆' },
    { id: 3, name: 'Candidate C', party: 'Party C', symbol: '●' },
    { id: 4, name: 'Candidate D', party: 'Party D', symbol: '■' }
];

const DUMMY_DEVICES = [
    'ESP8266_001',
    'ESP8266_002',
    'STM32_001',
    'STM32_002'
];

const DUMMY_LOCATIONS = [
    'Polling Station A',
    'Polling Station B',
    'Polling Station C',
    'Polling Station D',
    'Community Center A',
    'Community Center B'
];

/**
 * Generate random dummy votes
 * @param {number} count - Number of dummy votes to generate
 * @returns {Array} Array of dummy vote objects
 */
function generateDummyVotes(count = 100) {
    const votes = [];
    const now = new Date();

    for (let i = 0; i < count; i++) {
        // Random candidate ID (1-4)
        const candidateId = Math.floor(Math.random() * DUMMY_CANDIDATES.length) + 1;
        const candidate = DUMMY_CANDIDATES.find(c => c.id === candidateId);

        // Random time within last 8 hours
        const randomMinutesAgo = Math.floor(Math.random() * 480); // 480 minutes = 8 hours
        const timestamp = new Date(now.getTime() - randomMinutesAgo * 60000);

        // Random device and location
        const deviceId = DUMMY_DEVICES[Math.floor(Math.random() * DUMMY_DEVICES.length)];
        const location = DUMMY_LOCATIONS[Math.floor(Math.random() * DUMMY_LOCATIONS.length)];

        votes.push({
            candidate_id: candidateId,
            candidate_name: candidate.name,
            device_id: deviceId,
            location: location,
            timestamp: timestamp.toISOString()
        });
    }

    return votes;
}

/**
 * Seed the database with dummy data
 */
function seedDatabase() {
    console.log('🌱 Seeding database with dummy votes...');

    // First, check if votes already exist
    db.get('SELECT COUNT(*) as count FROM votes', (err, row) => {
        if (err) {
            console.error('❌ Error checking existing votes:', err);
            process.exit(1);
        }

        if (row.count > 0) {
            console.log(`⚠️  Database already contains ${row.count} votes. Skipping seed.`);
            console.log('💡 Tip: Run "npm run dummy:clean" to remove existing data first.');
            process.exit(0);
        }

        // Generate 150 dummy votes
        const dummyVotes = generateDummyVotes(150);

        // Insert votes into database
        let completed = 0;
        let errors = 0;

        dummyVotes.forEach((vote, index) => {
            db.run(
                `INSERT INTO votes (candidate_id, candidate_name, device_id, location, timestamp)
                 VALUES (?, ?, ?, ?, ?)`,
                [vote.candidate_id, vote.candidate_name, vote.device_id, vote.location, vote.timestamp],
                (err) => {
                    if (err) {
                        console.error(`❌ Error inserting vote ${index}:`, err);
                        errors++;
                    } else {
                        completed++;
                    }

                    // Check if all inserts are complete
                    if (completed + errors === dummyVotes.length) {
                        if (errors === 0) {
                            console.log(`✅ Successfully seeded ${completed} dummy votes!`);
                            console.log('📊 Check dashboard to see the dummy data');
                            console.log('🗑️  To clean up: npm run dummy:clean');
                        } else {
                            console.log(`⚠️  Seeded ${completed} votes with ${errors} errors`);
                        }
                        process.exit(0);
                    }
                }
            );
        });
    });
}

/**
 * Clean database by removing all votes (but keeping candidates)
 */
function cleanDatabase() {
    console.log('🗑️  Cleaning all dummy votes from database...');

    db.run('DELETE FROM votes', (err) => {
        if (err) {
            console.error('❌ Error deleting votes:', err);
            process.exit(1);
        }

        console.log('✅ Successfully removed all votes!');
        console.log('📊 Dashboard will now show empty results');
        process.exit(0);
    });
}

/**
 * Show statistics about current data
 */
function showStatistics() {
    console.log('📈 Database Statistics:');
    
    db.get('SELECT COUNT(*) as total FROM votes', (err, row) => {
        if (err) {
            console.error('❌ Error:', err);
        } else {
            console.log(`   Total Votes: ${row.total}`);
        }
    });

    db.get(
        `SELECT COUNT(DISTINCT device_id) as devices FROM votes`,
        (err, row) => {
            if (err) {
                console.error('❌ Error:', err);
            } else {
                console.log(`   Connected Devices: ${row.devices}`);
            }
        }
    );

    db.get(
        `SELECT COUNT(DISTINCT location) as locations FROM votes`,
        (err, row) => {
            if (err) {
                console.error('❌ Error:', err);
            } else {
                console.log(`   Voting Locations: ${row.locations}`);
            }
        }
    );

    db.all(
        `SELECT c.name, COUNT(v.id) as votes FROM candidates c 
         LEFT JOIN votes v ON c.id = v.candidate_id 
         GROUP BY c.id ORDER BY votes DESC`,
        (err, rows) => {
            if (err) {
                console.error('❌ Error:', err);
            } else {
                console.log('\n   Votes by Candidate:');
                rows.forEach(row => {
                    console.log(`      ${row.name}: ${row.votes} votes`);
                });
            }
            process.exit(0);
        }
    );
}

// Parse command line arguments
const command = process.argv[2];

if (!command || command === '--help') {
    console.log('\n========================================');
    console.log('EVM Dashboard - Dummy Data Manager');
    console.log('========================================\n');
    console.log('Usage: node backend/dummyData.js [command]\n');
    console.log('Commands:');
    console.log('  --seed       Add 150 dummy votes to database');
    console.log('  --clean      Remove all votes from database');
    console.log('  --stats      Show database statistics');
    console.log('  --help       Show this help message\n');
    console.log('Examples:');
    console.log('  node backend/dummyData.js --seed');
    console.log('  node backend/dummyData.js --clean');
    console.log('  node backend/dummyData.js --stats\n');
    process.exit(0);
}

if (command === '--seed') {
    seedDatabase();
} else if (command === '--clean') {
    cleanDatabase();
} else if (command === '--stats') {
    showStatistics();
} else {
    console.log(`❌ Unknown command: ${command}`);
    console.log('Use --help for usage information');
    process.exit(1);
}
