const express = require('express');
const router  = express.Router();
const Vote    = require('../models/Vote');

// ─────────────────────────────────────────────────────────────────
//  POST /api/votes/cast
//  Receive a candidate vote from the EVM device
//  Body: { candidateId, candidateName, deviceId, location }
// ─────────────────────────────────────────────────────────────────
router.post('/cast', async (req, res) => {
  const { candidateId, candidateName, deviceId, location } = req.body;

  if (!candidateId || !candidateName) {
    return res.status(400).json({
      success: false,
      message: 'Missing candidateId or candidateName'
    });
  }

  try {
    const vote = await Vote.recordVote(
      candidateId,
      candidateName,
      deviceId  || 'unknown',
      location  || 'unknown'
    );

    if (global.io) {
      global.io.emit('voteUpdated', {
        candidateId,
        candidateName,
        timestamp: new Date()
      });
    }

    res.status(200).json({ success: true, message: 'Vote recorded successfully', vote });
  } catch (err) {
    console.error('❌ POST /api/votes/cast error:', err);
    res.status(500).json({ success: false, message: 'Error recording vote', error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────
//  GET /api/votes/results
//  Vote counts by candidate
// ─────────────────────────────────────────────────────────────────
router.get('/results', async (req, res) => {
  try {
    const results = await Vote.getVotesByCandidate();
    res.status(200).json({ success: true, data: results });
  } catch (err) {
    console.error('❌ GET /api/votes/results error:', err);
    res.status(500).json({ success: false, message: 'Error fetching results', error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────
//  GET /api/votes/statistics
//  Overall stats (total votes, devices, locations)
// ─────────────────────────────────────────────────────────────────
router.get('/statistics', async (req, res) => {
  try {
    const stats = await Vote.getStatistics();
    res.status(200).json({ success: true, data: stats });
  } catch (err) {
    console.error('❌ GET /api/votes/statistics error:', err);
    res.status(500).json({ success: false, message: 'Error fetching statistics', error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────
//  GET /api/votes/total
//  Quick total vote count
// ─────────────────────────────────────────────────────────────────
router.get('/total', async (req, res) => {
  try {
    const total = await Vote.getTotalVotes();
    res.status(200).json({ success: true, total });
  } catch (err) {
    console.error('❌ GET /api/votes/total error:', err);
    res.status(500).json({ success: false, message: 'Error fetching total', error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────
//  GET /api/votes/recent?limit=50
//  Recent vote entries
// ─────────────────────────────────────────────────────────────────
router.get('/recent', async (req, res) => {
  try {
    const limit = req.query.limit || 50;
    const votes = await Vote.getAllVotes(limit);
    res.status(200).json({ success: true, data: votes });
  } catch (err) {
    console.error('❌ GET /api/votes/recent error:', err);
    res.status(500).json({ success: false, message: 'Error fetching recent votes', error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────
//  DELETE /api/votes/reset
//  Reset all votes (admin-only)
// ─────────────────────────────────────────────────────────────────
router.delete('/reset', async (req, res) => {
  const adminKey = req.headers['x-admin-key'];
  if (adminKey !== process.env.ADMIN_KEY || !process.env.ADMIN_KEY) {
    return res.status(403).json({ success: false, message: 'Unauthorized access' });
  }

  try {
    await Vote.resetVotes();
    if (global.io) global.io.emit('votesReset');
    res.status(200).json({ success: true, message: 'All votes reset successfully' });
  } catch (err) {
    console.error('❌ DELETE /api/votes/reset error:', err);
    res.status(500).json({ success: false, message: 'Error resetting votes', error: err.message });
  }
});

module.exports = router;
