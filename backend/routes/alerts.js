const express = require('express');
const router = express.Router();
const alertController = require('../controllers/alertController');
const { authenticateToken } = require('../middleware/auth');

router.get('/my', authenticateToken, alertController.getMyAlerts);

router.get('/:alert_id', alertController.getAlert);
router.get('/:alert_id/locations', alertController.getLocationHistory);

router.use(authenticateToken);
router.post('/', alertController.createAlert);
router.post('/:alert_id/location', alertController.addLocationUpdate);
router.post('/:alert_id/cancel', alertController.cancelAlert);

module.exports = router;

