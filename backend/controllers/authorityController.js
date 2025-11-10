const authorityModel = require('../models/authorityModel');
const alertModel = require('../models/alertModel');

const getNearbyAuthorities = async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    const type = req.query.type;
    const limit = parseInt(req.query.limit) || 5;

    if (isNaN(lat) || isNaN(lng)) {
      return res.status(400).json({
        error: 'Invalid lat/lng parameters',
      });
    }

    if (!type || !['POLICE', 'HOSPITAL'].includes(type)) {
      return res.status(400).json({
        error: 'Invalid type. Must be POLICE or HOSPITAL',
      });
    }

    const authorities = await authorityModel.findNearbyAuthorities(lat, lng, type, limit);
    res.json({ authorities });
  } catch (error) {
    console.error('Get nearby authorities error:', error);
    res.status(500).json({ error: 'Failed to get nearby authorities', details: error.message });
  }
};

const getActiveAlerts = async (req, res) => {
  try {
    const alerts = await alertModel.getAllActiveAlerts();
    res.json({ alerts });
  } catch (error) {
    console.error('Get active alerts error:', error);
    res.status(500).json({ error: 'Failed to get active alerts', details: error.message });
  }
};

const acknowledgeAlert = async (req, res) => {
  try {
    const { alert_id } = req.params;
    const { authority_id } = req.body;

    if (!authority_id) {
      return res.status(400).json({
        error: 'Missing required field: authority_id',
      });
    }

    const authority = await authorityModel.getAuthorityById(authority_id);
    if (!authority) {
      return res.status(404).json({ error: 'Authority not found' });
    }

    const alert = await alertModel.updateAlertStatus(alert_id, 'ACKNOWLEDGED', authority_id);
    if (!alert) {
      return res.status(404).json({ error: 'Alert not found' });
    }

    await alertModel.addAuditLog(alert_id, 'ACKNOWLEDGED', authority_id, `Acknowledged by ${authority.name}`);

    res.json({
      message: 'Alert acknowledged',
      alert,
    });
  } catch (error) {
    console.error('Acknowledge alert error:', error);
    res.status(500).json({ error: 'Failed to acknowledge alert', details: error.message });
  }
};

const resolveAlert = async (req, res) => {
  try {
    const { alert_id } = req.params;
    const { authority_id } = req.body;

    if (!authority_id) {
      return res.status(400).json({
        error: 'Missing required field: authority_id',
      });
    }

    const authority = await authorityModel.getAuthorityById(authority_id);
    if (!authority) {
      return res.status(404).json({ error: 'Authority not found' });
    }

    const alert = await alertModel.updateAlertStatus(alert_id, 'RESOLVED', authority_id);
    if (!alert) {
      return res.status(404).json({ error: 'Alert not found' });
    }

    await alertModel.addAuditLog(alert_id, 'RESOLVED', authority_id, `Resolved by ${authority.name}`);

    res.json({
      message: 'Alert resolved',
      alert,
    });
  } catch (error) {
    console.error('Resolve alert error:', error);
    res.status(500).json({ error: 'Failed to resolve alert', details: error.message });
  }
};

module.exports = {
  getNearbyAuthorities,
  getActiveAlerts,
  acknowledgeAlert,
  resolveAlert,
};

