const express = require('express');
const router = express.Router();
const { runAudit, getStats, clearCache } = require('../controllers/audit.controller');
const { auditRules, validate } = require('../middleware/validate');

// Core audit endpoint
router.post('/audit', auditRules, validate, runAudit);

// Monitoring and admin
router.get('/cache/stats', getStats);
router.delete('/cache', clearCache);

module.exports = router;
