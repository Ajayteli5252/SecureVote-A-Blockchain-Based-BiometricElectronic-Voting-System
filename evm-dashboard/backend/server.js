const express    = require('express');
const http       = require('http');
const socketIO   = require('socket.io');
const cors       = require('cors');
const path       = require('path');
const bodyParser = require('body-parser');
const dotenvPath = require('path').resolve(__dirname, '../.env');
require('dotenv').config({ path: dotenvPath });

// ─────────────────────────────────────────
//  Initialize Express + Socket.IO
// ─────────────────────────────────────────
const app    = express();
const server = http.createServer(app);
const io     = socketIO(server, {
  cors: { origin: '*', methods: ['GET', 'POST', 'PUT', 'DELETE'] }
});

// Make io available globally (used in routes)
global.io = io;

// ─────────────────────────────────────────
//  Middleware
// ─────────────────────────────────────────
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Serve static frontend files
app.use(express.static(path.join(__dirname, '../frontend')));

// ─────────────────────────────────────────
//  Initialize MySQL database
//  (creates tables if they don't exist)
// ─────────────────────────────────────────
const pool = require('./config/db');

// ─────────────────────────────────────────
//  Import Routes
// ─────────────────────────────────────────
const votesRouter       = require('./routes/votes');
const fingerprintRouter = require('./routes/fingerprint');
const votersRouter      = require('./routes/voters');
const blockchainRouter  = require('./routes/blockchain');

// ─────────────────────────────────────────
//  Mount API Routes
// ─────────────────────────────────────────

// Existing candidate-vote routes (frontend uses these)
app.use('/api/votes', votesRouter);

// Voter management (admin CRUD)
app.use('/api/voters', votersRouter);

// Fingerprint voting endpoints
// POST /vote        ← ESP32 sends voter_id here
// GET  /stats       ← Dashboard fetches valid/multiple/invalid counts
// GET  /logs        ← Recent scan log
app.use('/', fingerprintRouter);
app.use('/api', blockchainRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status:    'OK',
    message:   'EVM Dashboard Server is running',
    database:  'MySQL',
    timestamp: new Date()
  });
});

// Serve dashboard for any unmatched GET
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// ─────────────────────────────────────────
//  Socket.IO — Real-time Updates
// ─────────────────────────────────────────
io.on('connection', async (socket) => {
  console.log('🔌 Client connected:', socket.id);

  // Send current data to newly connected client
  try {
    const Vote = require('./models/Vote');

    const [candidates, stats, voterStats] = await Promise.all([
      Vote.getVotesByCandidate(),
      Vote.getStatistics(),
      Vote.getVoterStats()
    ]);

    socket.emit('initialData',  { candidates });
    socket.emit('statsUpdate',  stats);
    socket.emit('voterStats',   voterStats);

  } catch (err) {
    console.error('Socket initial data error:', err.message);
  }

  // Client requests a manual refresh
  socket.on('requestUpdate', async () => {
    try {
      const Vote    = require('./models/Vote');
      const results = await Vote.getVotesByCandidate();
      socket.emit('resultsUpdate', results);
    } catch (err) {
      console.error('Socket requestUpdate error:', err.message);
    }
  });

  socket.on('disconnect', () => {
    console.log('🔌 Client disconnected:', socket.id);
  });
});

// ─────────────────────────────────────────
//  Error Handling Middleware
// ─────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    message: 'Internal Server Error',
    error:   process.env.NODE_ENV === 'production' ? {} : err.message
  });
});

app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Endpoint not found' });
});

// ─────────────────────────────────────────
//  Start Server
// ─────────────────────────────────────────
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n========================================`);
  console.log(`EVM Dashboard Server running on port ${PORT}`);
  console.log(`Access dashboard at: http://localhost:${PORT}`);
  console.log(`Database: MySQL @ ${process.env.DB_HOST}:${process.env.DB_PORT || 3306}`);
  console.log(`========================================\n`);

  // Initialize Blockchain
  (async () => {
    try {
      const { Blockchain } = require('./blockchain/Blockchain');
      await Blockchain.ensureTable();
      await Blockchain.ensureGenesis();

      // Backfill old data
      const [votes] = await pool.query('SELECT * FROM votes ORDER BY timestamp ASC');
      const [blocks] = await pool.query('SELECT COUNT(*) as cnt FROM blockchain WHERE data->>"$.type" = "VOTE"');

      if (votes.length > blocks[0].cnt) {
        console.log(`🔗 Backfilling ${votes.length - blocks[0].cnt} existing votes into blockchain...`);
        // Note: Simple backfill, might not be perfectly ordered if multiple votes have same timestamp but good enough for this project
        for (let i = blocks[0].cnt; i < votes.length; i++) {
          await Blockchain.addVoteBlock(votes[i]);
        }
        console.log('✅ Blockchain backfill complete.');
      }
    } catch (err) {
      console.error('❌ Blockchain init error:', err);
    }
  })();
});

// ─────────────────────────────────────────
//  Graceful Shutdown (MySQL pool)
// ─────────────────────────────────────────
process.on('SIGTERM', () => {
  console.log('SIGTERM received: shutting down...');
  server.close(async () => {
    await pool.end();
    console.log('MySQL pool closed. Server shut down.');
    process.exit(0);
  });
});

module.exports = { app, server, io };
