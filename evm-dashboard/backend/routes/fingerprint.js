const express = require('express');
const router  = express.Router();
const Vote    = require('../models/Vote');
const { Blockchain } = require('../blockchain/Blockchain');

// ─────────────────────────────────────────────────────────────────
//  POST /vote
//  Called by ESP32 when a fingerprint is scanned
//
//  Body: { voter_id: "V001" }
//
//  Flow:
//   1. voter not found        → status = "invalid"
//   2. isCitizen = false      → status = "invalid"
//   3. hasVoted = true        → status = "multiple"
//   4. valid voter            → status = "valid", hasVoted = true
//   (always inserts into logs)
// ─────────────────────────────────────────────────────────────────
router.post('/vote', async (req, res) => {
  const { voter_id } = req.body;

  if (!voter_id || String(voter_id).trim() === '') {
    return res.status(200).json({ // Changed to 200 so ESP32 can read the body
      success: false,
      status:  'invalid',
      message: 'voter_id is required'
    });
  }

  try {
    const result = await Vote.processFingerprint(String(voter_id).trim());

    // Broadcast real-time update to all dashboard clients
    if (global.io) {
      global.io.emit('fingerprintScan', {
        voter_id,
        status:     result.status,
        voter_name: result.voter_name,
        timestamp:  new Date()
      });

      // If valid vote, also trigger a dashboard data refresh
      if (result.status === 'valid') {
        global.io.emit('voteUpdated', { voter_id, timestamp: new Date() });
      }
    }

    return res.status(200).json({
      success:    result.status === 'valid',
      status:     result.status,
      message:    result.message,
      voter_name: result.voter_name
    });

  } catch (err) {
    console.error('❌ /vote error:', err);
    return res.status(200).json({ // Changed to 200 so ESP32 can read the body
      success: false,
      status:  'invalid',
      message: 'Internal server error',
      error:   err.message
    });
  }
});

// ─────────────────────────────────────────────────────────────────
//  GET /stats
//  Returns vote counts from the logs table — NO hardcoded values
//
//  Response: { validVotes: N, multipleVotes: N, invalidVotes: N }
// ─────────────────────────────────────────────────────────────────
router.get('/stats', async (req, res) => {
  try {
    const stats = await Vote.getVoterStats();
    return res.status(200).json(stats);
  } catch (err) {
    console.error('❌ /stats error:', err);
    return res.status(500).json({
      success: false,
      message: 'Error fetching voter stats',
      error:   err.message
    });
  }
});

// ─────────────────────────────────────────────────────────────────
//  GET /logs?limit=50
//  Returns recent fingerprint scan log entries
// ─────────────────────────────────────────────────────────────────
router.get('/logs', async (req, res) => {
  try {
    const limit = req.query.limit || 50;
    const logs  = await Vote.getRecentLogs(limit);
    return res.status(200).json({ success: true, data: logs });
  } catch (err) {
    console.error('❌ /logs error:', err);
    return res.status(500).json({
      success: false,
      message: 'Error fetching logs',
      error:   err.message
    });
  }
});

// ─────────────────────────────────────────────────────────────────
//  GET /candidates
//  Returns list of all parties/candidates for the popup selector
// ─────────────────────────────────────────────────────────────────
router.get('/candidates', async (req, res) => {
  try {
    const candidates = await Vote.getCandidatesList();
    return res.status(200).json({ success: true, data: candidates });
  } catch (err) {
    console.error('❌ /candidates error:', err);
    return res.status(500).json({ success: false, message: 'Error fetching candidates', error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────
//  POST /vote-party
//  Called by the dashboard popup when a voter selects a party
//
//  Body: { candidate_id: 2 }
//
//  Inserts the vote into the votes table for the chosen candidate
//  and broadcasts a real-time dashboard update via Socket.IO
// ─────────────────────────────────────────────────────────────────
router.post('/vote-party', async (req, res) => {
  const { candidate_id } = req.body;

  if (!candidate_id) {
    return res.status(400).json({ success: false, message: 'candidate_id is required' });
  }

  try {
    const result = await Vote.recordPartyVote(parseInt(candidate_id));

    // Broadcast real-time update so dashboard charts refresh instantly
    if (global.io) {
      global.io.emit('voteUpdated', {
        candidateId:   result.candidateId,
        candidateName: result.candidateName,
        party:         result.party,
        timestamp:     new Date()
      });
    }

    // ⛓️ ADD TO BLOCKCHAIN (Securing the vote)
    try {
      await Blockchain.addVoteBlock({
        voter_id:       'anon', 
        candidate_id:   result.candidateId,
        candidate_name: result.candidateName,
        party:          result.party
      });
    } catch (bcErr) {
      console.error('⛓️ Blockchain write error:', bcErr);
    }

    return res.status(200).json({
      success:       true,
      message:       `Vote cast for ${result.candidateName} (${result.party})`,
      candidateId:   result.candidateId,
      candidateName: result.candidateName,
      party:         result.party
    });

  } catch (err) {
    console.error('❌ /vote-party error:', err);
    return res.status(500).json({ success: false, message: 'Error recording party vote', error: err.message });
  }
});

module.exports = router;
