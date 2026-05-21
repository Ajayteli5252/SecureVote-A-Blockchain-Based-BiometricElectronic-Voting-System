const pool = require('../config/db');

class Vote {

  // ─────────────────────────────────────────
  //  Record a new vote (candidate-based)
  // ─────────────────────────────────────────
  static async recordVote(candidateId, candidateName, deviceId, location) {
    const [result] = await pool.query(
      `INSERT INTO votes (candidate_id, candidate_name, device_id, location) VALUES (?, ?, ?, ?)`,
      [candidateId, candidateName, deviceId || 'unknown', location || 'unknown']
    );
    return {
      id: result.insertId,
      candidateId,
      candidateName,
      timestamp: new Date(),
      deviceId,
      location
    };
  }

  // ─────────────────────────────────────────
  //  Get total votes cast
  // ─────────────────────────────────────────
  static async getTotalVotes() {
    const [rows] = await pool.query(`SELECT COUNT(*) AS total FROM votes`);
    return rows[0].total;
  }

  // ─────────────────────────────────────────
  //  Get votes grouped by candidate
  // ─────────────────────────────────────────
  static async getVotesByCandidate() {
    const [rows] = await pool.query(`
      SELECT c.id, c.name, c.party, c.symbol,
             COUNT(v.id) AS vote_count
      FROM candidates c
      LEFT JOIN votes v ON c.id = v.candidate_id
      GROUP BY c.id
      ORDER BY vote_count DESC
    `);
    return rows;
  }

  // ─────────────────────────────────────────
  //  Get overall voting statistics
  // ─────────────────────────────────────────
  static async getStatistics() {
    const [rows] = await pool.query(`
      SELECT
        COUNT(*)                  AS total_votes,
        COUNT(DISTINCT device_id) AS unique_devices,
        COUNT(DISTINCT location)  AS locations
      FROM votes
    `);
    return rows[0];
  }

  // ─────────────────────────────────────────
  //  Get recent votes (for logs table)
  // ─────────────────────────────────────────
  static async getAllVotes(limit = 100) {
    const [rows] = await pool.query(
      `SELECT * FROM votes ORDER BY timestamp DESC LIMIT ?`,
      [parseInt(limit)]
    );
    return rows;
  }

  // ─────────────────────────────────────────
  //  Reset all votes (admin only)
  // ─────────────────────────────────────────
  static async resetVotes() {
    await pool.query(`DELETE FROM votes`);
  }

  // ─────────────────────────────────────────
  //  FINGERPRINT VOTING LOGIC
  //  Called when ESP32 sends a voter_id
  // ─────────────────────────────────────────
  static async processFingerprint(voterId) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // Step 1: Look up voter
      const [voters] = await conn.query(
        `SELECT * FROM voters WHERE voter_id = ?`,
        [voterId]
      );

      let status;
      let voter = voters[0] || null;
      let message;

      if (!voter) {
        // Case 1: voter not in DB → invalid
        status  = 'invalid';
        message = 'Voter ID not found in the system';

      } else if (!voter.isCitizen) {
        // Case 2: not a citizen → invalid
        status  = 'invalid';
        message = 'Voter is not a registered citizen';

      } else if (voter.hasVoted) {
        // Case 3: already voted → multiple
        status  = 'multiple';
        message = 'This voter has already cast a vote';

      } else {
        // Case 4: valid → update hasVoted
        status  = 'valid';
        message = 'Vote recorded successfully — please select your party';
        await conn.query(
          `UPDATE voters SET hasVoted = TRUE WHERE voter_id = ?`,
          [voterId]
        );
        // NOTE: Vote is NOT inserted into the 'votes' table here.
        // The vote will be recorded when the voter selects a party via the dashboard popup.
      }

      // Always insert into logs
      await conn.query(
        `INSERT INTO logs (voter_id, status) VALUES (?, ?)`,
        [voterId, status]
      );

      await conn.commit();
      console.log(`🔍 Fingerprint Processed: ID=${voterId}, Status=${status}, Name=${voter ? voter.name : 'Unknown'}`);

      return { status, message, voter_name: voter ? voter.name : null };

    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  // ─────────────────────────────────────────
  //  Get voter authentication stats from logs
  // ─────────────────────────────────────────
  static async getVoterStats() {
    const [rows] = await pool.query(`
      SELECT
        SUM(status = 'valid')    AS validVotes,
        SUM(status = 'multiple') AS multipleVotes,
        SUM(status = 'invalid')  AS invalidVotes
      FROM logs
    `);
    return {
      validVotes:    parseInt(rows[0].validVotes    || 0),
      multipleVotes: parseInt(rows[0].multipleVotes || 0),
      invalidVotes:  parseInt(rows[0].invalidVotes  || 0)
    };
  }

  // ─────────────────────────────────────────
  //  Get recent log entries (for Voter Logs tab)
  // ─────────────────────────────────────────
  static async getRecentLogs(limit = 50) {
    const [rows] = await pool.query(`
      SELECT l.id, l.voter_id, l.status, l.timestamp,
             v.name AS voter_name
      FROM logs l
      LEFT JOIN voters v ON l.voter_id = v.voter_id
      ORDER BY l.timestamp DESC
      LIMIT ?
    `, [parseInt(limit)]);
    return rows;
  }

  // ─────────────────────────────────────────
  //  Get all candidates/parties (for popup)
  // ─────────────────────────────────────────
  static async getCandidatesList() {
    const [rows] = await pool.query(`SELECT id, name, party, symbol FROM candidates ORDER BY id ASC`);
    return rows;
  }

  // ─────────────────────────────────────────
  //  Record a party vote (called from popup)
  //  Inserts into the votes table for the
  //  selected candidate/party
  // ─────────────────────────────────────────
  static async recordPartyVote(candidateId) {
    // Look up candidate
    const [candidates] = await pool.query(`SELECT * FROM candidates WHERE id = ?`, [candidateId]);
    if (!candidates || candidates.length === 0) {
      throw new Error('Candidate not found');
    }
    const candidate = candidates[0];

    const [result] = await pool.query(
      `INSERT INTO votes (candidate_id, candidate_name, device_id, location) VALUES (?, ?, ?, ?)`,
      [candidate.id, candidate.name, 'ESP32_Scanner', 'EVM Terminal 1']
    );

    return {
      id: result.insertId,
      candidateId: candidate.id,
      candidateName: candidate.name,
      party: candidate.party,
      timestamp: new Date()
    };
  }
}

module.exports = Vote;
