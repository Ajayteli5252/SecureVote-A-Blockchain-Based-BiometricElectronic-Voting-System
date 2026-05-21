const express = require('express');
const router  = express.Router();
const pool    = require('../config/db');

// ─────────────────────────────────────────────────────────────────
//  GET /api/voters
//  List all registered voters
// ─────────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, voter_id, name, isCitizen, hasVoted FROM voters ORDER BY id`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('❌ GET /api/voters error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────
//  POST /api/voters
//  Register a new voter
//  Body: { voter_id, name, isCitizen }
// ─────────────────────────────────────────────────────────────────
router.post('/', async (req, res) => {
  const { voter_id, name, isCitizen = true } = req.body;

  if (!voter_id || !name) {
    return res.status(400).json({
      success: false,
      message: 'voter_id and name are required'
    });
  }

  try {
    const [result] = await pool.query(
      `INSERT INTO voters (voter_id, name, isCitizen, hasVoted) VALUES (?, ?, ?, FALSE)`,
      [voter_id, name, isCitizen ? 1 : 0]
    );
    res.status(201).json({
      success: true,
      message: 'Voter registered successfully',
      id: result.insertId
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        success: false,
        message: `Voter ID "${voter_id}" already exists`
      });
    }
    console.error('❌ POST /api/voters error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────
//  PUT /api/voters/:id
//  Update voter info
//  Body: { name, isCitizen, hasVoted }
// ─────────────────────────────────────────────────────────────────
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { name, isCitizen, hasVoted } = req.body;

  try {
    const [result] = await pool.query(
      `UPDATE voters SET
         name      = COALESCE(?, name),
         isCitizen = COALESCE(?, isCitizen),
         hasVoted  = COALESCE(?, hasVoted)
       WHERE id = ?`,
      [name, isCitizen != null ? (isCitizen ? 1 : 0) : null,
       hasVoted != null ? (hasVoted ? 1 : 0) : null, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Voter not found' });
    }
    res.json({ success: true, message: 'Voter updated successfully' });
  } catch (err) {
    console.error('❌ PUT /api/voters/:id error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────
//  DELETE /api/voters/:id
//  Remove a voter from the system
// ─────────────────────────────────────────────────────────────────
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const [result] = await pool.query(`DELETE FROM voters WHERE id = ?`, [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Voter not found' });
    }
    res.json({ success: true, message: 'Voter deleted successfully' });
  } catch (err) {
    console.error('❌ DELETE /api/voters/:id error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────
//  POST /api/voters/reset-votes
//  Reset hasVoted for ALL voters (admin - start fresh election)
// ─────────────────────────────────────────────────────────────────
router.post('/reset-votes', async (req, res) => {
  const adminKey = req.headers['x-admin-key'];
  if (adminKey !== process.env.ADMIN_KEY) {
    return res.status(403).json({ success: false, message: 'Unauthorized' });
  }
  try {
    await pool.query(`UPDATE voters SET hasVoted = FALSE`);
    await pool.query(`DELETE FROM logs`);
    if (global.io) global.io.emit('votesReset');
    res.json({ success: true, message: 'All voter statuses reset' });
  } catch (err) {
    console.error('❌ POST /api/voters/reset-votes error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
