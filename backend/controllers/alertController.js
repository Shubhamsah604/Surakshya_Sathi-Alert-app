const alertModel = require('../models/alertModel');
const contactModel = require('../models/contactModel');
const authorityModel = require('../models/authorityModel');
const userModel = require('../models/userModel');
const { sendSOSAlertToContact, sendSOSAlertToAuthority, sendAccidentAlertToAuthority, initializeEmailTransporter, getEmailStatus } = require('../utils/sendEmail');

const generateMapsLink = (lat, lng) => {
  return `https://maps.google.com/maps?q=${lat},${lng}&z=15`;
};

const generateOpenStreetMapLink = (lat, lng) => {
  return `https://www.openstreetmap.org/#map=15/${lat}/${lng}`;
};

const generateTrackUrl = (alertId, baseUrl) => {
  return `${baseUrl}/track/${alertId}`;
};

const createAlert = async (req, res) => {
  try {
    const userId = req.userId;
    const { alert_type, message, severity, people_count, lat, lng } = req.body;

    if (!alert_type || !['SOS', 'ACCIDENT'].includes(alert_type)) {
      return res.status(400).json({
        error: 'Invalid alert_type. Must be SOS or ACCIDENT',
      });
    }

    if (!lat || !lng) {
      return res.status(400).json({
        error: 'Missing required fields: lat, lng',
      });
    }

    const user = await userModel.findUserById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (!user.location_consent) {
      return res.status(403).json({
        error: 'Location sharing consent required. Please update your profile.',
      });
    }

    const alert = await alertModel.createAlert(userId, {
      alert_type,
      message,
      severity,
      people_count,
    });

    await alertModel.addAlertLocation(alert.id, { lat, lng });

    await alertModel.addAuditLog(alert.id, 'CREATED', userId);

    const baseUrl = req.protocol + '://' + req.get('host');
    const trackUrl = generateTrackUrl(alert.id, baseUrl);
    const mapsLink = generateMapsLink(lat, lng);
    const openStreetMapLink = generateOpenStreetMapLink(lat, lng);
    const timestamp = new Date().toLocaleString('en-US', {
      timeZone: 'Asia/Kathmandu',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });

    const emailStatus = getEmailStatus();
    console.log('\n Email Status Check:');
    console.log(`   Configured: ${emailStatus.configured ? '✅ Yes' : '❌ No'}`);
    console.log(`   Has Credentials: ${emailStatus.hasCredentials ? '✅ Yes' : '❌ No'}`);
    
    if (!emailStatus.configured) {
      if (emailStatus.hasCredentials) {
        console.log(' Email transporter not initialized. Initializing now...');
        try {
          const initialized = await initializeEmailTransporter();
          if (initialized) {
            console.log('Email transporter initialized successfully');
          } else {
            console.error(' Email transporter initialization failed');
            console.error(' Emails may not be sent. Please check your email configuration.');
            console.error(' Run: node utils/testEmail.js to verify email setup');
          }
        } catch (error) {
          console.error(' Failed to initialize email transporter:', error.message);
          console.error(' Emails may not be sent. Please check your email configuration.');
        }
      } else {
        console.warn(' Email credentials not found in environment variables');
        console.warn(' EMAIL_HOST, EMAIL_USER, and EMAIL_PASS are required');
        console.warn(' Emails will not be sent. Please configure email in .env file');
      }
    } else {
      console.log('Email transporter is ready');
    }

    const contacts = await contactModel.getContactsByUserId(userId);
    console.log(`\n Found ${contacts.length} contact(s) for user ${user.full_name}`);
    
    contacts.forEach((contact, index) => {
      console.log(`   Contact ${index + 1}: ${contact.name} | Phone: ${contact.phone} | Email: ${contact.email || 'NOT PROVIDED'}`);
    });

    if (alert_type === 'SOS') {

      console.log(`\n Starting email notification process for SOS alert...`);
      console.log(`   Sending emails to ${contacts.length} contact(s)...`);
      
      const contactPromises = contacts.map(async contact => {
        try {
          const result = await sendSOSAlertToContact(contact, user, trackUrl, mapsLink, timestamp, lat, lng);
          if (result === null) {
            return { success: false, reason: 'no_valid_email', contact: contact.name };
          }
          console.log(`Email queued for: ${contact.name} (${contact.email})`);
          return { success: true, contact: contact.name, email: contact.email };
        } catch (err) {
          console.error(`Failed to send email to contact ${contact.name} (${contact.phone}):`, err.message);
          return { success: false, reason: 'error', contact: contact.name, error: err.message };
        }
      });
      const contactResults = await Promise.all(contactPromises);
      const successful = contactResults.filter(r => r && r.success).length;
      const failed = contactResults.filter(r => r && !r.success).length;
      console.log(`\n Email sending summary: ${successful} sent, ${failed} skipped/failed\n`);

      const nearbyPolice = await authorityModel.findNearbyAuthoritiesInRadius(lat, lng, 'POLICE', 3);
      const policePromises = nearbyPolice.map(authority =>
        sendSOSAlertToAuthority(authority, user, trackUrl, mapsLink, timestamp, lat, lng).catch(err => {
          console.error(`Failed to send email to police ${authority.name}:`, err);
        })
      );
      await Promise.all(policePromises);

    } else if (alert_type === 'ACCIDENT') {
      const nearbyHospitals = await authorityModel.findNearbyAuthoritiesInRadius(lat, lng, 'HOSPITAL', 3);
      const hospitalPromises = nearbyHospitals.map(authority =>
        sendAccidentAlertToAuthority(authority, user, alert, trackUrl, mapsLink, timestamp, lat, lng).catch(err => {
          console.error(`Failed to send email to hospital ${authority.name}:`, err);
        })
      );
      await Promise.all(hospitalPromises);

      const nearbyPolice = await authorityModel.findNearbyAuthoritiesInRadius(lat, lng, 'POLICE', 2);
      const policePromises = nearbyPolice.map(authority =>
        sendSOSAlertToAuthority(authority, user, trackUrl, mapsLink, timestamp, lat, lng).catch(err => {
          console.error(`Failed to send email to police ${authority.name}:`, err);
        })
      );
      await Promise.all(policePromises);

      console.log(`\n Starting email notification process for ACCIDENT alert...`);
      console.log(`   Sending emails to ${contacts.length} contact(s)...`);
      
      const contactPromises = contacts.map(async contact => {
        try {
          const result = await sendSOSAlertToContact(contact, user, trackUrl, mapsLink, timestamp, lat, lng);
          if (result === null) {
            return { success: false, reason: 'no_valid_email', contact: contact.name };
          }
          console.log(`Email queued for: ${contact.name} (${contact.email})`);
          return { success: true, contact: contact.name, email: contact.email };
        } catch (err) {
          console.error(`Failed to send email to contact ${contact.name} (${contact.phone}):`, err.message);
          return { success: false, reason: 'error', contact: contact.name, error: err.message };
        }
      });
      const contactResults = await Promise.all(contactPromises);
      const successful = contactResults.filter(r => r && r.success).length;
      const failed = contactResults.filter(r => r && !r.success).length;
      console.log(`\n📊 Email sending summary: ${successful} sent, ${failed} skipped/failed\n`);
    }

    res.status(201).json({
      alert_id: alert.id,
      track_url: trackUrl,
      status: alert.status,
      message: 'Alert created and notifications sent',
    });
  } catch (error) {
    console.error('Create alert error:', error);
    res.status(500).json({ error: 'Failed to create alert', details: error.message });
  }
};

const addLocationUpdate = async (req, res) => {
  try {
    const { alert_id } = req.params;
    const { lat, lng, accuracy } = req.body;

    if (!lat || !lng) {
      return res.status(400).json({
        error: 'Missing required fields: lat, lng',
      });
    }

    const alert = await alertModel.getAlertById(alert_id);
    if (!alert) {
      return res.status(404).json({ error: 'Alert not found' });
    }

    if (alert.status !== 'ACTIVE' && alert.status !== 'ACKNOWLEDGED') {
      return res.status(400).json({
        error: 'Cannot update location for inactive alert',
      });
    }

    const location = await alertModel.addAlertLocation(alert_id, { lat, lng, accuracy });

    res.json({
      message: 'Location updated',
      location,
    });
  } catch (error) {
    console.error('Add location update error:', error);
    res.status(500).json({ error: 'Failed to update location', details: error.message });
  }
};

const cancelAlert = async (req, res) => {
  try {
    const { alert_id } = req.params;
    const userId = req.userId;

    const alert = await alertModel.cancelAlert(alert_id, userId);
    if (!alert) {
      return res.status(404).json({
        error: 'Alert not found or you do not have permission to cancel it',
      });
    }

    await alertModel.addAuditLog(alert_id, 'CANCELLED', userId);

    res.json({
      message: 'Alert cancelled successfully',
      alert,
    });
  } catch (error) {
    console.error('Cancel alert error:', error);
    res.status(500).json({ error: 'Failed to cancel alert', details: error.message });
  }
};

const getAlert = async (req, res) => {
  try {
    const { alert_id } = req.params;

    const alert = await alertModel.getAlertById(alert_id);
    if (!alert) {
      return res.status(404).json({ error: 'Alert not found' });
    }

    const latestLocation = await alertModel.getLatestLocation(alert_id);

    res.json({
      alert: {
        id: alert.id,
        alert_type: alert.alert_type,
        message: alert.message,
        severity: alert.severity,
        people_count: alert.people_count,
        status: alert.status,
        created_at: alert.created_at,
        user: {
          full_name: alert.full_name,
          phone: alert.phone ? alert.phone.replace(/(\d{3})\d+(\d{3})$/, '$1***$2') : null,
          blood_group: alert.blood_group,
          allergies: alert.allergies,
        },
      },
      latest_location: latestLocation,
    });
  } catch (error) {
    console.error('Get alert error:', error);
    res.status(500).json({ error: 'Failed to get alert', details: error.message });
  }
};

const getLocationHistory = async (req, res) => {
  try {
    const { alert_id } = req.params;
    const limit = parseInt(req.query.limit) || 100;

    const locations = await alertModel.getLocationHistory(alert_id, limit);
    res.json({ locations });
  } catch (error) {
    console.error('Get location history error:', error);
    res.status(500).json({ error: 'Failed to get location history', details: error.message });
  }
};

const getMyAlerts = async (req, res) => {
  try {
    const userId = req.userId;
    const alerts = await alertModel.getActiveAlertsByUserId(userId);
    res.json({ alerts });
  } catch (error) {
    console.error('Get my alerts error:', error);
    res.status(500).json({ error: 'Failed to get alerts', details: error.message });
  }
};

module.exports = {
  createAlert,
  addLocationUpdate,
  cancelAlert,
  getAlert,
  getLocationHistory,
  getMyAlerts,
};

