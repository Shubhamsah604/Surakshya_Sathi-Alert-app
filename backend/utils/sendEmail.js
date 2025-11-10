const nodemailer = require('nodemailer');
require('dotenv').config();

let emailTransporter = null;
let emailConfigured = false;

const initializeEmailTransporter = async () => {
  if (!process.env.EMAIL_HOST || !process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.warn('Gmail email credentials not found in environment variables.');
    console.warn('Required: EMAIL_HOST, EMAIL_USER, EMAIL_PASS');
    console.warn('Email will be logged only (mock mode).');
    emailConfigured = false;
    return false;
  }

  try {
    const transporterConfig = {
      host: process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.EMAIL_PORT) || 587,
      secure: process.env.EMAIL_SECURE === 'true', 
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
      tls: {
        rejectUnauthorized: false, 
      },
    };

    emailTransporter = nodemailer.createTransport(transporterConfig);

    console.log('Verifying Gmail SMTP transporter configuration...');
    await emailTransporter.verify();
    
    emailConfigured = true;
    console.log('Gmail SMTP transporter configured and verified successfully!');
    console.log(` Host: ${transporterConfig.host}:${transporterConfig.port}`);
    console.log(` User: ${process.env.EMAIL_USER}`);
    return true;
  } catch (error) {
    console.error('Gmail SMTP transporter verification failed:', error.message);
    console.error('Email functionality will not work until this is fixed.');
    
    if (error.message && error.message.includes('Invalid login') && process.env.EMAIL_HOST && process.env.EMAIL_HOST.includes('gmail.com')) {
      console.error('\n GMAIL AUTHENTICATION ISSUE DETECTED');
      console.error('   Gmail requires an App Password, not your regular password.');
      
    } else if (error.message && error.message.includes('Invalid login')) {
      console.error('\n AUTHENTICATION FAILED');
   
    } else {
      console.error('   Please check your EMAIL_HOST, EMAIL_USER, and EMAIL_PASS in .env file');
    }
    
    emailConfigured = false;
    emailTransporter = null;
    return false;
  }
};

initializeEmailTransporter().catch(err => {
  console.error('Failed to initialize email transporter:', err);
});


const sendEmail = async (to, subject, html) => {
  if (!to || !to.trim()) {
    throw new Error('Recipient email address is required');
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(to.trim())) {
    throw new Error(`Invalid recipient email address: ${to}`);
  }

  if (!emailConfigured || !emailTransporter) {
    console.log('Email transporter not configured. Attempting to initialize...');
    
    if (process.env.EMAIL_HOST && process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      try {
        const initialized = await initializeEmailTransporter();
        if (!initialized) {
          console.log('... EMAIL MOCK MODE (Initialization failed) ...');
          console.log(`To: ${to}`);
          console.log(`Subject: ${subject}`);
          console.log(`Message:`, html.replace(/<[^>]*>/g, '').substring(0, 200) + '...');
          console.log('....');
          return {
            messageId: `mock_${Date.now()}`,
            accepted: [to],
            rejected: [],
            mock: true,
          };
        }
        console.log('✅ Email transporter initialized successfully in sendEmail');
      } catch (error) {
        console.error('Failed to initialize email transporter in sendEmail:', error.message);
        console.log('... EMAIL MOCK MODE (Initialization error) ...');
        console.log(`To: ${to}`);
        console.log(`Subject: ${subject}`);
        console.log('...........');
        return {
          messageId: `mock_${Date.now()}`,
          accepted: [to],
          rejected: [],
          mock: true,
        };
      }
    } else {
      console.log('... EMAIL MOCK MODE (No credentials) ...');
      console.log(`To: ${to}`);
      console.log(`Subject: ${subject}`);
      console.log(`Message:`, html.replace(/<[^>]*>/g, '').substring(0, 200) + '...');
      console.log('...............');
      return {
        messageId: `mock_${Date.now()}`,
        accepted: [to],
        rejected: [],
        mock: true,
      };
    }
  }

  try {
    const mailOptions = {
      from: `"Surakshya Sathi" <${process.env.EMAIL_USER}>`,
      to: to.trim(),
      subject: subject,
      html: html,
    };

    console.log(`Attempting to send email:`);
    console.log(`FROM: ${process.env.EMAIL_USER}`);
    console.log(`TO: ${to.trim()}`);
    console.log(`SUBJECT: ${subject}`);
    
    const result = await emailTransporter.sendMail(mailOptions);
    
    if (result.accepted && result.accepted.length > 0) {
      console.log(`Email sent successfully!`);
      console.log(`Accepted recipients: ${result.accepted.join(', ')}`);
      console.log(`Message ID: ${result.messageId}`);
    }
    
    if (result.rejected && result.rejected.length > 0) {
      console.warn(`Email was rejected for: ${result.rejected.join(', ')}`);
      console.warn(`Reason: Check if the email address is valid and accessible`);
    }
    
    console.log(`Response: accepted=${result.accepted?.length || 0}, rejected=${result.rejected?.length || 0}`);
    
    return result;
  } catch (error) {
    console.error(`Error sending email to ${to}:`, error.message);
    console.error(`FROM: ${process.env.EMAIL_USER}`);
    console.error(`TO: ${to}`);
    console.error('Full error:', error);
    throw error;
  }
};

const generateGoogleMapsLink = (lat, lng) => {
  if (!lat || !lng) return '';
  return `https://maps.google.com/maps?q=${lat},${lng}&z=15`;
};

const generateEnhancedMapLink = (lat, lng) => {
  if (!lat || !lng) return '';
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}&zoom=15`;
};


const parseCoordinatesFromLink = (mapsLink) => {
  if (!mapsLink) return { lat: '', lng: '' };
  
  const patterns = [
    /[?&]q=([+-]?\d+\.?\d*),([+-]?\d+\.?\d*)/,  
    /[?&]mlat=([+-]?\d+\.?\d*)[&]mlon=([+-]?\d+\.?\d*)/, 
    /#map=\d+\/([+-]?\d+\.?\d*)\/([+-]?\d+\.?\d*)/,  
  ];
  
  for (const pattern of patterns) {
    const match = mapsLink.match(pattern);
    if (match && match[1] && match[2]) {
      return { lat: match[1], lng: match[2] };
    }
  }
  
  return { lat: '', lng: '' };
};


const sendSOSAlertToContact = async (contact, user, trackUrl, mapsLink, timestamp, lat = null, lng = null) => {
  console.log(`\n Processing email for contact: ${contact.name} (${contact.phone})`);
  console.log(`   Email: ${contact.email || 'NOT PROVIDED'}`);

  if (!contact.email || !contact.email.trim()) {
    console.warn(` Contact ${contact.name} (${contact.phone}) has no email address. Skipping email.`);
    return null;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const trimmedEmail = contact.email.trim();
  if (!emailRegex.test(trimmedEmail)) {
    console.warn(` Contact ${contact.name} (${contact.phone}) has invalid email address: ${contact.email}. Skipping email.`);
    return null;
  }

  const subject = `🚨 URGENT:  Alert from ${user.full_name}`;

  let finalLat = lat;
  let finalLng = lng;
  
  if (!finalLat || !finalLng) {
    const coords = parseCoordinatesFromLink(mapsLink);
    finalLat = coords.lat;
    finalLng = coords.lng;
  }
  
  const openStreetMapLink = generateEnhancedMapLink(finalLat, finalLng);
  const googleMapsLink = mapsLink && mapsLink.includes('maps.google.com') ? mapsLink : generateGoogleMapsLink(finalLat, finalLng);

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background-color: #e74c3c; color: white; padding: 20px; border-radius: 8px 8px 0 0; text-align: center;">
        <h1 style="margin: 0; font-size: 24px;"> EMERGENCY ALERT</h1>
      </div>
      
      <div style="background-color: #ffffff; padding: 20px; border: 1px solid #ddd; border-top: none;">
        <p style="font-size: 16px; margin-bottom: 20px;">
          <strong style="color: #e74c3c;">${user.full_name}</strong> has activated an <strong>SOS emergency alert</strong>.
        </p>

        <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #e74c3c;">
          <h3 style="margin-top: 0; color: #e74c3c;">Emergency Details:</h3>
          <ul style="line-height: 1.8;">
            <li><strong>Time:</strong> ${timestamp}</li>
            <li><strong>Phone:</strong> <a href="tel:${user.phone}" style="color: #3498db; text-decoration: none;">${user.phone}</a></li>
            <li><strong>Last Known Location:</strong> <a href="${openStreetMapLink}" target="_blank" style="color: #3498db; text-decoration: none; font-weight: bold;">📍 View Exact Location on Map</a></li>
            <li><strong>Live Location Tracking:</strong> <a href="${trackUrl}" target="_blank" style="color: #3498db; text-decoration: none; font-weight: bold;">🔴 Click Here to Track Live Location</a></li>
          </ul>
        </div>

        <div style="background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <h4 style="margin-top: 0; color: #856404;">Medical Information:</h4>
          <ul style="line-height: 1.8;">
            ${user.blood_group ? `<li><strong>Blood Group:</strong> ${user.blood_group}</li>` : '<li><strong>Blood Group:</strong> Not provided</li>'}
            ${user.allergies ? `<li><strong>Allergies:</strong> ${user.allergies}</li>` : '<li><strong>Allergies:</strong> None reported</li>'}
          </ul>
        </div>

        <div style="background-color: #f8d7da; border: 1px solid #f5c6cb; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="color: #721c24; font-weight: bold; margin: 0; font-size: 16px;">
            ⚠️ URGENT: Please contact them immediately or call emergency services if needed.
          </p>
        </div>

        <div style="text-align: center; margin: 30px 0;">
          <a href="${trackUrl}" target="_blank" style="background-color: #e74c3c; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">
            Track Live Location
          </a>
          <a href="${openStreetMapLink}" target="_blank" style="background-color: #3498db; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold; margin-left: 10px;">
            View on OpenStreetMap
          </a>
        </div>

        <hr style="margin: 30px 0; border: none; border-top: 1px solid #ddd;">
        <p style="color: #666; font-size: 12px; text-align: center; margin: 0;">
          This is an automated emergency alert from SurakshyaSathi Community Safety Platform.<br>
          If you received this in error, please ignore this message.
        </p>
      </div>
    </div>
  `;

  try {
    const result = await sendEmail(trimmedEmail, subject, html);
    
    if (result && result.mock) {
      console.warn(`Email was NOT actually sent to ${contact.name} (${trimmedEmail}) - Mock mode`);
      console.warn(`This means the email transporter is not properly configured.`);
      console.warn(`Please check your EMAIL_HOST, EMAIL_USER, and EMAIL_PASS in .env file`);
      return null;
    }
    
    console.log(`Email sent to contact ${contact.name} at ${trimmedEmail}`);
    return result;
  } catch (error) {
    console.error(`Failed to send email to contact ${contact.name}:`, error.message);
    throw error;
  }
};


const sendSOSAlertToAuthority = async (authority, user, trackUrl, mapsLink, timestamp, lat = null, lng = null) => {
  if (!authority.email || !authority.email.trim()) {
    console.warn(` Authority ${authority.name} has no email address. Skipping email.`);
    return null;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const trimmedEmail = authority.email.trim();
  if (!emailRegex.test(trimmedEmail)) {
    console.warn(` Authority ${authority.name} has invalid email address: ${authority.email}. Skipping email.`);
    return null;
  }

  const subject = ` SYSTEM CHECK: SOS Alert Test - ${user.full_name}`;

  let finalLat = lat;
  let finalLng = lng;

  if (!finalLat || !finalLng) {
    const coords = parseCoordinatesFromLink(mapsLink);
    finalLat = coords.lat;
    finalLng = coords.lng;
  }

  const openStreetMapLink = generateEnhancedMapLink(finalLat, finalLng);
  const googleMapsLink = mapsLink && mapsLink.includes('maps.google.com') ? mapsLink : generateGoogleMapsLink(finalLat, finalLng);

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background-color: #f39c12; color: white; padding: 20px; border-radius: 8px 8px 0 0; text-align: center;">
        <h1 style="margin: 0; font-size: 24px;">🔧 SYSTEM CHECK - POLICE ALERT TEST</h1>
        <p style="margin: 10px 0 0 0; font-size: 14px; opacity: 0.9;">This is a test message from SurakshyaSathi system</p>
      </div>
      
      <div style="background-color: #ffffff; padding: 20px; border: 1px solid #ddd; border-top: none;">
        <p style="font-size: 16px; margin-bottom: 20px;">
          An SOS emergency alert has been received from <strong>${user.full_name}</strong>.
        </p>

        <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #e74c3c;">
          <h3 style="margin-top: 0; color: #e74c3c;">Incident Details:</h3>
          <ul style="line-height: 1.8;">
            <li><strong>Alert Type:</strong> SOS Emergency</li>
            <li><strong>Time:</strong> ${timestamp}</li>
            <li><strong>Victim:</strong> ${user.full_name}</li>
            <li><strong>Phone:</strong> <a href="tel:${user.phone}" style="color: #3498db; text-decoration: none;">${user.phone}</a></li>
            <li><strong>Last Known Location:</strong> <a href="${openStreetMapLink}" target="_blank" style="color: #3498db; text-decoration: none; font-weight: bold;">📍 View Exact Location on Map</a></li>
            <li><strong>Live Location Tracking:</strong> <a href="${trackUrl}" target="_blank" style="color: #3498db; text-decoration: none; font-weight: bold;">🔴 Click Here to Track Live Location</a></li>
          </ul>
        </div>

        <div style="background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <h4 style="margin-top: 0; color: #856404;">Medical Information:</h4>
          <ul style="line-height: 1.8;">
            ${user.blood_group ? `<li><strong>Blood Group:</strong> ${user.blood_group}</li>` : '<li><strong>Blood Group:</strong> Not provided</li>'}
            ${user.allergies ? `<li><strong>Allergies:</strong> ${user.allergies}</li>` : '<li><strong>Allergies:</strong> None reported</li>'}
          </ul>
        </div>

        <div style="background-color: #f8d7da; border: 1px solid #f5c6cb; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="color: #721c24; font-weight: bold; margin: 0; font-size: 16px;">
            ⚠️ Immediate response required. Please dispatch emergency services to the location.
          </p>
        </div>

        <div style="text-align: center; margin: 30px 0;">
          <a href="${trackUrl}" target="_blank" style="background-color: #e74c3c; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">
             Track Live Location
          </a>
          <a href="${openStreetMapLink}" target="_blank" style="background-color: #3498db; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold; margin-left: 10px;">
            🗺️ View on OpenStreetMap
          </a>
        </div>

        <hr style="margin: 30px 0; border: none; border-top: 1px solid #ddd;">
        <p style="color: #666; font-size: 12px; text-align: center; margin: 0;">
          This alert was generated by SurakshyaSathi Community Safety Platform.
        </p>
      </div>
    </div>
  `;

  try {
    return await sendEmail(trimmedEmail, subject, html);
  } catch (error) {
    console.error(` Failed to send email to authority ${authority.name}:`, error.message);
    throw error;
  }
};


const sendAccidentAlertToAuthority = async (authority, user, alert, trackUrl, mapsLink, timestamp, lat = null, lng = null) => {
  if (!authority.email || !authority.email.trim()) {
    console.warn(` Authority ${authority.name} has no email address. Skipping email.`);
    return null;
  }

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const trimmedEmail = authority.email.trim();
  if (!emailRegex.test(trimmedEmail)) {
    console.warn(` Authority ${authority.name} has invalid email address: ${authority.email}. Skipping email.`);
    return null;
  }

  const subject = ` SYSTEM CHECK: Accident Alert Test - ${user.full_name}`;

  let finalLat = lat;
  let finalLng = lng;

  if (!finalLat || !finalLng) {
    const coords = parseCoordinatesFromLink(mapsLink);
    finalLat = coords.lat;
    finalLng = coords.lng;
  }

  const openStreetMapLink = generateEnhancedMapLink(finalLat, finalLng);
  const googleMapsLink = mapsLink && mapsLink.includes('maps.google.com') ? mapsLink : generateGoogleMapsLink(finalLat, finalLng);

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background-color: #f39c12; color: white; padding: 20px; border-radius: 8px 8px 0 0; text-align: center;">
        <h1 style="margin: 0; font-size: 24px;"> SYSTEM CHECK - HOSPITAL ALERT TEST</h1>
        <p style="margin: 10px 0 0 0; font-size: 14px; opacity: 0.9;">This is a test message from SurakshyaSathi system</p>
      </div>
      
      <div style="background-color: #ffffff; padding: 20px; border: 1px solid #ddd; border-top: none;">
        <p style="font-size: 16px; margin-bottom: 20px;">
          An accident emergency alert has been received from <strong>${user.full_name}</strong>.
        </p>

        <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #e74c3c;">
          <h3 style="margin-top: 0; color: #e74c3c;">Incident Details:</h3>
          <ul style="line-height: 1.8;">
            <li><strong>Alert Type:</strong> Accident</li>
            <li><strong>Severity:</strong> ${alert.severity || 'Unknown'}</li>
            <li><strong>People Injured:</strong> ${alert.people_count || 'Unknown'}</li>
            <li><strong>Time:</strong> ${timestamp}</li>
            <li><strong>Victim:</strong> ${user.full_name}</li>
            <li><strong>Phone:</strong> <a href="tel:${user.phone}" style="color: #3498db; text-decoration: none;">${user.phone}</a></li>
            <li><strong>Last Known Location:</strong> <a href="${openStreetMapLink}" target="_blank" style="color: #3498db; text-decoration: none; font-weight: bold;">📍 View Exact Location on Map</a></li>
            <li><strong>Live Location Tracking:</strong> <a href="${trackUrl}" target="_blank" style="color: #3498db; text-decoration: none; font-weight: bold;">🔴 Click Here to Track Live Location</a></li>
          </ul>
        </div>

        <div style="background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <h4 style="margin-top: 0; color: #856404;">Medical Information:</h4>
          <ul style="line-height: 1.8;">
            ${user.blood_group ? `<li><strong>Blood Group:</strong> ${user.blood_group}</li>` : '<li><strong>Blood Group:</strong> Not provided</li>'}
            ${user.allergies ? `<li><strong>Allergies:</strong> ${user.allergies}</li>` : '<li><strong>Allergies:</strong> None reported</li>'}
          </ul>
        </div>
        
        <div style="background-color: #f8d7da; border: 1px solid #f5c6cb; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="color: #721c24; font-weight: bold; margin: 0; font-size: 16px;">
             Medical emergency response required. Please prepare for incoming patients.
          </p>
        </div>

        <div style="text-align: center; margin: 30px 0;">
          <a href="${trackUrl}" target="_blank" style="background-color: #e74c3c; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">
             Track Live Location
          </a>
          <a href="${openStreetMapLink}" target="_blank" style="background-color: #3498db; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold; margin-left: 10px;">
            View on OpenStreetMap
          </a>
        </div>

        <hr style="margin: 30px 0; border: none; border-top: 1px solid #ddd;">
        <p style="color: #666; font-size: 12px; text-align: center; margin: 0;">
          This alert was generated by SurakshyaSathi Community Safety Platform.
        </p>
      </div>
    </div>
  `;

  try {
    return await sendEmail(trimmedEmail, subject, html);
  } catch (error) {
    console.error(` Failed to send email to authority ${authority.name}:`, error.message);
    throw error;
  }
};


const getEmailStatus = () => {
  return {
    configured: emailConfigured,
    hasTransporter: !!emailTransporter,
    hasCredentials: !!(process.env.EMAIL_HOST && process.env.EMAIL_USER && process.env.EMAIL_PASS),
  };
};

module.exports = {
  sendEmail,
  sendSOSAlertToContact,
  sendSOSAlertToAuthority,
  sendAccidentAlertToAuthority,
  getEmailStatus,
  initializeEmailTransporter,
  generateEnhancedMapLink,
  generateGoogleMapsLink,
  parseCoordinatesFromLink,
};
