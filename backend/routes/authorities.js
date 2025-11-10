const express = require('express');
const router = express.Router();
const authorityController = require('../controllers/authorityController');
const { authenticateAuthority } = require('../middleware/auth');

router.get('/nearby', authorityController.getNearbyAuthorities);

router.get('/alerts', authenticateAuthority, authorityController.getActiveAlerts);
router.post('/alerts/:alert_id/acknowledge', authenticateAuthority, authorityController.acknowledgeAlert);
router.post('/alerts/:alert_id/resolve', authenticateAuthority, authorityController.resolveAlert);

module.exports = router;

