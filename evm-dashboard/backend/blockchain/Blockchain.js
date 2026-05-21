const crypto = require('crypto');
const pool   = require('../config/db');

// ═══════════════════════════════════════════════════════════════
//  Block — single unit of the vote blockchain
// ═══════════════════════════════════════════════════════════════
class Block {
  constructor(index, timestamp, data, previousHash = '') {
    this.index        = index;
    this.timestamp    = timestamp;
    this.data         = data;         // vote payload
    this.previousHash = previousHash;
    this.nonce        = 0;
    this.hash         = this.calculateHash();
  }

  // SHA-256 hash of all block fields
  calculateHash() {
    return crypto
      .createHash('sha256')
      .update(
        this.index        +
        this.timestamp    +
        JSON.stringify(this.data) +
        this.previousHash +
        this.nonce
      )
      .digest('hex');
  }

  // Simple proof-of-work: find nonce so hash starts with '00'
  mineBlock(difficulty = 2) {
    const target = '0'.repeat(difficulty);
    while (!this.hash.startsWith(target)) {
      this.nonce++;
      this.hash = this.calculateHash();
    }
  }
}

// ═══════════════════════════════════════════════════════════════
//  Blockchain — manages the chain stored in MySQL
// ═══════════════════════════════════════════════════════════════
class Blockchain {

  // ─────────────────────────────────────────
  //  Create the blockchain table if missing
  // ─────────────────────────────────────────
  static async ensureTable() {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS blockchain (
        id            INT AUTO_INCREMENT PRIMARY KEY,
        block_index   INT          NOT NULL,
        timestamp     VARCHAR(50)  NOT NULL,
        data          JSON         NOT NULL,
        previous_hash VARCHAR(64)  NOT NULL,
        hash          VARCHAR(64)  NOT NULL UNIQUE,
        nonce         INT          DEFAULT 0,
        created_at    DATETIME     DEFAULT CURRENT_TIMESTAMP
      )
    `);
  }

  // ─────────────────────────────────────────
  //  Genesis block (index 0) — created once
  // ─────────────────────────────────────────
  static async ensureGenesis() {
    const [rows] = await pool.query(`SELECT COUNT(*) AS cnt FROM blockchain`);
    if (rows[0].cnt === 0) {
      const genesis = new Block(0, new Date().toISOString(), { type: 'GENESIS', message: 'EVM Blockchain Initialized' }, '0');
      genesis.mineBlock(2);
      await pool.query(
        `INSERT INTO blockchain (block_index, timestamp, data, previous_hash, hash, nonce)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [genesis.index, genesis.timestamp, JSON.stringify(genesis.data), genesis.previousHash, genesis.hash, genesis.nonce]
      );
      console.log('⛓️  Genesis block created:', genesis.hash.substring(0, 16) + '...');
    }
  }

  // ─────────────────────────────────────────
  //  Add a new vote block to the chain
  // ─────────────────────────────────────────
  static async addVoteBlock(voteData) {
    // Get last block
    const [rows] = await pool.query(
      `SELECT block_index, hash FROM blockchain ORDER BY block_index DESC LIMIT 1`
    );
    const lastIndex = rows[0].block_index;
    const lastHash  = rows[0].hash;

    // Build new block
    const block = new Block(
      lastIndex + 1,
      new Date().toISOString(),
      {
        type:          'VOTE',
        voter_hash:    crypto.createHash('sha256').update(String(voteData.voter_id || 'anon')).digest('hex').substring(0, 16),
        candidate_id:  voteData.candidate_id,
        candidate:     voteData.candidate_name,
        party:         voteData.party,
        device:        'ESP32_Scanner',
        location:      'EVM Terminal 1'
      },
      lastHash
    );

    // Mine with difficulty 2 (fast but still proof-of-work)
    block.mineBlock(2);

    // Persist to DB
    await pool.query(
      `INSERT INTO blockchain (block_index, timestamp, data, previous_hash, hash, nonce)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [block.index, block.timestamp, JSON.stringify(block.data), block.previousHash, block.hash, block.nonce]
    );

    console.log(`⛓️  Block #${block.index} mined — hash: ${block.hash.substring(0, 16)}...`);
    return block;
  }

  // ─────────────────────────────────────────
  //  Verify full chain integrity
  //  Recalculates every block's hash and
  //  checks the prev_hash linkage
  // ─────────────────────────────────────────
  static async verifyChain() {
    const [rows] = await pool.query(
      `SELECT * FROM blockchain ORDER BY block_index ASC`
    );

    if (rows.length === 0) return { valid: false, reason: 'Empty chain', blocks: 0 };

    for (let i = 1; i < rows.length; i++) {
      const curr = rows[i];
      const prev = rows[i - 1];

      // Re-calculate expected hash
      const recomputed = crypto
        .createHash('sha256')
        .update(curr.block_index + curr.timestamp + curr.data + curr.previous_hash + curr.nonce)
        .digest('hex');

      if (curr.hash !== recomputed) {
        return {
          valid:  false,
          reason: `Block #${curr.block_index} hash mismatch — TAMPERED!`,
          blocks: rows.length,
          tampered_block: curr.block_index
        };
      }

      if (curr.previous_hash !== prev.hash) {
        return {
          valid:  false,
          reason: `Block #${curr.block_index} broken chain link — TAMPERED!`,
          blocks: rows.length,
          tampered_block: curr.block_index
        };
      }
    }

    return { valid: true, reason: 'Chain intact — no tampering detected', blocks: rows.length };
  }

  // ─────────────────────────────────────────
  //  Get chain status summary for dashboard
  // ─────────────────────────────────────────
  static async getStatus() {
    const [rows] = await pool.query(
      `SELECT block_index, hash, timestamp, data
       FROM blockchain ORDER BY block_index DESC LIMIT 1`
    );
    const [countRow] = await pool.query(`SELECT COUNT(*) AS total FROM blockchain`);

    const last    = rows[0] || null;
    const verify  = await Blockchain.verifyChain();

    return {
      total_blocks:    countRow[0].total,
      chain_valid:     verify.valid,
      integrity_msg:   verify.reason,
      last_block_index: last ? last.block_index : null,
      last_block_hash:  last ? last.hash : null,
      last_block_time:  last ? last.timestamp : null,
      last_block_data:  last ? (typeof last.data === 'string' ? JSON.parse(last.data) : last.data) : null
    };
  }

  // ─────────────────────────────────────────
  //  Get recent blocks for display
  // ─────────────────────────────────────────
  static async getRecentBlocks(limit = 10) {
    const [rows] = await pool.query(
      `SELECT block_index, hash, previous_hash, timestamp, data, nonce
       FROM blockchain ORDER BY block_index DESC LIMIT ?`,
      [parseInt(limit)]
    );
    return rows.map(r => ({
      ...r,
      data: typeof r.data === 'string' ? JSON.parse(r.data) : r.data
    }));
  }
}

module.exports = { Block, Blockchain };
