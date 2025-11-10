const db = require('./db');

const createAlert = async (userId, alertData) => {
  const { alert_type, message, severity, people_count } = alertData;

  const queryText = `
    INSERT INTO alerts (id, user_id, alert_type, message, severity, people_count, status)
    VALUES (uuid_generate_v4(), $1, $2, $3, $4, $5, 'ACTIVE')
    RETURNING id, user_id, alert_type, message, severity, people_count, status, created_at
  `;

  const values = [
    userId,
    alert_type,
    message || null,
    severity || null,
    people_count || null,
  ];

  const result = await db.query(queryText, values);
  return result.rows[0];
};

const getAlertById = async (alertId) => {
  const queryText = `
    SELECT a.*, u.full_name, u.phone, u.blood_group, u.allergies
    FROM alerts a
    LEFT JOIN users u ON a.user_id = u.id
    WHERE a.id = $1
  `;
  const result = await db.query(queryText, [alertId]);
  return result.rows[0];
};

const getActiveAlertsByUserId = async (userId) => {
  const queryText = `
    SELECT * FROM alerts
    WHERE user_id = $1 AND status = 'ACTIVE'
    ORDER BY created_at DESC
  `;
  const result = await db.query(queryText, [userId]);
  return result.rows;
};

const getAllActiveAlerts = async () => {
  const queryText = `
    SELECT a.*, u.full_name, u.phone, u.blood_group, u.allergies, u.city,
           (SELECT latitude FROM alert_locations WHERE alert_id = a.id ORDER BY recorded_at DESC LIMIT 1) as latitude,
           (SELECT longitude FROM alert_locations WHERE alert_id = a.id ORDER BY recorded_at DESC LIMIT 1) as longitude
    FROM alerts a
    LEFT JOIN users u ON a.user_id = u.id
    WHERE a.status IN ('ACTIVE', 'ACKNOWLEDGED')
    ORDER BY a.created_at DESC
  `;
  const result = await db.query(queryText);
  return result.rows;
};

const addAlertLocation = async (alertId, locationData) => {
  const { lat, lng, accuracy } = locationData;

  const queryText = `
    INSERT INTO alert_locations (alert_id, latitude, longitude, accuracy)
    VALUES ($1, $2, $3, $4)
    RETURNING id, alert_id, latitude, longitude, accuracy, recorded_at
  `;

  const values = [alertId, lat, lng, accuracy || null];
  const result = await db.query(queryText, values);
  return result.rows[0];
};

const getLatestLocation = async (alertId) => {
  const queryText = `
    SELECT latitude, longitude, accuracy, recorded_at
    FROM alert_locations
    WHERE alert_id = $1
    ORDER BY recorded_at DESC
    LIMIT 1
  `;
  const result = await db.query(queryText, [alertId]);
  return result.rows[0];
};

const getLocationHistory = async (alertId, limit = 100) => {
  const queryText = `
    SELECT latitude, longitude, accuracy, recorded_at
    FROM alert_locations
    WHERE alert_id = $1
    ORDER BY recorded_at DESC
    LIMIT $2
  `;
  const result = await db.query(queryText, [alertId, limit]);
  return result.rows;
};

const updateAlertStatus = async (alertId, status, acknowledgedBy = null) => {
  const queryText = `
    UPDATE alerts
    SET status = $1, 
        resolved_at = CASE WHEN $1 = 'RESOLVED' THEN now() ELSE resolved_at END,
        acknowledged_by = CASE WHEN $1 = 'ACKNOWLEDGED' AND $2 IS NOT NULL THEN $2 ELSE acknowledged_by END
    WHERE id = $3
    RETURNING *
  `;
  const result = await db.query(queryText, [status, acknowledgedBy, alertId]);
  return result.rows[0];
};

const cancelAlert = async (alertId, userId) => {
  const queryText = `
    UPDATE alerts
    SET status = 'CANCELLED'
    WHERE id = $1 AND user_id = $2
    RETURNING *
  `;
  const result = await db.query(queryText, [alertId, userId]);
  return result.rows[0];
};

const addAuditLog = async (alertId, action, performedBy = null, details = null) => {
  const queryText = `
    INSERT INTO alert_audit (alert_id, action, performed_by, details)
    VALUES ($1, $2, $3, $4)
    RETURNING id
  `;
  const result = await db.query(queryText, [alertId, action, performedBy, details]);
  return result.rows[0];
};

module.exports = {
  createAlert,
  getAlertById,
  getActiveAlertsByUserId,
  getAllActiveAlerts,
  addAlertLocation,
  getLatestLocation,
  getLocationHistory,
  updateAlertStatus,
  cancelAlert,
  addAuditLog,
};

