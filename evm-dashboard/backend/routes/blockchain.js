const express        = require('express');
const router         = express.Router();
const { Blockchain } = require('../blockchain/Blockchain');

// ─────────────────────────────────────────────────────────────────
//  GET /blockchain/status
//  Returns chain summary for the dashboard status card
// ─────────────────────────────────────────────────────────────────
router.get('/blockchain/status', async (req, res) => {
  try {
    const status = await Blockchain.getStatus();
    return res.status(200).json({ success: true, data: status });
  } catch (err) {
    console.error('❌ /blockchain/status error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────
//  GET /blockchain/verify
//  Re-validates every block's hash and chain link
// ─────────────────────────────────────────────────────────────────
router.get('/blockchain/verify', async (req, res) => {
  try {
    const result = await Blockchain.verifyChain();
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    console.error('❌ /blockchain/verify error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────
//  GET /blockchain/blocks?limit=10
//  Returns recent blocks for block explorer view
// ─────────────────────────────────────────────────────────────────
router.get('/blockchain/blocks', async (req, res) => {
  try {
    const limit  = parseInt(req.query.limit) || 10;
    const blocks = await Blockchain.getRecentBlocks(limit);
    return res.status(200).json({ success: true, data: blocks });
  } catch (err) {
    console.error('❌ /blockchain/blocks error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
