const twilio = require('twilio');
require('dotenv').config();

let twilioClient = null;

if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
  twilioClient = twilio(
    process.env.TWILIO_ACCOUNT_SID,
    process.env.TWILIO_AUTH_TOKEN
  );
} else {
  console.warn('⚠️ Twilio credentials not found. SMS will be logged only (mock mode).');
}


const sendSMS = async (to, message) => {
  if (!twilioClient || process.env.NODE_ENV === 'test') {
    console.log(' ..SMS MOCK MODE...');
    console.log(`To: ${to}`);
    console.log(`Message: ${message}`);
    console.log('...........');
    return {
      sid: `mock_${Date.now()}`,
      status: 'queued',
      to,
      body: message,
    };
  }

  try {
    const result = await twilioClient.messages.create({
      body: message,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: to,
    });

    console.log(`SMS sent successfully to ${to}. SID: ${result.sid}`);
    return result;
  } catch (error) {
    console.error(` Error sending SMS to ${to}:`, error.message);
    throw error;
  }
};


const sendSOSAlertToContact = async (contact, user, trackUrl, mapsLink, timestamp) => {
  const message = ` URGENT: ${user.full_name} pressed SOS at ${timestamp}.\n Location: ${mapsLink}\n📞 Call: tel:${user.phone}\n🔗 Live tracking: ${trackUrl}`;
  return await sendSMS(contact.phone, message);
};


const sendSOSAlertToAuthority = async (authority, user, trackUrl, mapsLink, timestamp) => {
  const details = [];
  if (user.blood_group) details.push(`Blood Group: ${user.blood_group}`);
  if (user.allergies) details.push(`Allergies: ${user.allergies}`);
  
  const detailsText = details.length > 0 ? `\n Details: ${details.join(', ')}` : '';
  
  const message = ` EMERGENCY: SOS from ${user.full_name} (Phone: ${user.phone}).\n Location: ${mapsLink}\n Live: ${trackUrl}${detailsText}`;
  
  if (authority.phone) {
    return await sendSMS(authority.phone, message);
  } else {
    console.warn(` Authority ${authority.name} has no phone number. Skipping SMS.`);
    return null;
  }
};


const sendAccidentAlertToAuthority = async (authority, user, alert, trackUrl, mapsLink, timestamp) => {
  const details = [];
  if (alert.severity) details.push(`Severity: ${alert.severity}`);
  if (alert.people_count) details.push(`Injured: ${alert.people_count}`);
  if (user.blood_group) details.push(`Blood Group: ${user.blood_group}`);
  if (user.allergies) details.push(`Allergies: ${user.allergies}`);
  
  const detailsText = details.length > 0 ? `\n Details: ${details.join(', ')}` : '';
  
  const message = ` EMERGENCY: Accident from ${user.full_name} (Phone: ${user.phone}).\n Location: ${mapsLink}\n  Live: ${trackUrl}${detailsText}`;
  
  if (authority.phone) {
    return await sendSMS(authority.phone, message);
  } else {
    console.warn(` Authority ${authority.name} has no phone number. Skipping SMS.`);
    return null;
  }
};

module.exports = {
  sendSMS,
  sendSOSAlertToContact,
  sendSOSAlertToAuthority,
  sendAccidentAlertToAuthority,
};

