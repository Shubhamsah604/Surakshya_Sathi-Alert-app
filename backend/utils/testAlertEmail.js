require('dotenv').config();
const { sendSOSAlertToContact, initializeEmailTransporter, getEmailStatus } = require('./sendEmail');
const contactModel = require('../models/contactModel');
const userModel = require('../models/userModel');
const db = require('../models/db');

async function testAlertEmail() {
  console.log('\n ............');
  console.log('   Alert Email Test (Simulating Alert Creation)');
  console.log('....\n');

  let emailStatus = getEmailStatus();
  console.log('Initial Email Status:');
  console.log(`Configured: ${emailStatus.configured ? '✅ Yes' : '❌ No'}`);
  console.log(`Has Credentials: ${emailStatus.hasCredentials ? '✅ Yes' : '❌ No'}\n`);

  if (!emailStatus.configured && emailStatus.hasCredentials) {
    console.log('Initializing email transporter...');
    try {
      const initialized = await initializeEmailTransporter();
      if (initialized) {
        console.log('Email transporter initialized successfully\n');
        emailStatus = getEmailStatus();
      } else {
        console.error('Failed to initialize email transporter\n');
        process.exit(1);
      }
    } catch (error) {
      console.error('Error initializing email transporter:', error.message);
      process.exit(1);
    }
  }

  const result = await db.query('SELECT * FROM users LIMIT 1');
  if (result.rows.length === 0) {
    console.error('No users found in database');
    process.exit(1);
  }
  const user = result.rows[0];
  console.log(`Using user: ${user.full_name} (ID: ${user.id})\n`);

  const contacts = await contactModel.getContactsByUserId(user.id);
  console.log(`Found ${contacts.length} contact(s)\n`);

  if (contacts.length === 0) {
    console.log('No contacts found. Add contacts first.\n');
    process.exit(0);
  }

  const contactsWithEmails = contacts.filter(contact => {
    if (!contact.email || !contact.email.trim()) return false;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(contact.email.trim());
  });

  console.log(`Contacts with valid emails: ${contactsWithEmails.length}\n`);

  if (contactsWithEmails.length === 0) {
    console.log('No contacts have valid email addresses.\n');
    process.exit(0);
  }

  console.log('Simulating Alert Creation...\n');
  
  const testTrackUrl = `${process.env.FRONTEND_URL || 'http://localhost:4000'}/track/test-alert-123`;
  const testMapsLink = 'https://maps.google.com/maps?q=27.7172,85.3240';
  const testTimestamp = new Date().toLocaleString('en-US', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  console.log('Sending emails to contacts (as if alert was created)...\n');

  const results = [];
  for (const contact of contactsWithEmails) {
    try {
      console.log(`Sending to: ${contact.name} (${contact.email})`);
      const result = await sendSOSAlertToContact(
        contact, 
        user, 
        testTrackUrl, 
        testMapsLink, 
        testTimestamp,
        27.7172,
        85.3240
      );
      
      if (result === null) {
        console.log(`Email not sent (no valid email or mock mode)\n`);
        results.push({ contact: contact.name, email: contact.email, success: false, reason: 'not_sent' });
      } else if (result.mock) {
        console.log(`Email in MOCK MODE (not actually sent)\n`);
        results.push({ contact: contact.name, email: contact.email, success: false, reason: 'mock_mode' });
      } else {
        console.log(`Email sent successfully!\n`);
        results.push({ contact: contact.name, email: contact.email, success: true });
      }
    } catch (error) {
      console.error(`Error: ${error.message}\n`);
      results.push({ contact: contact.name, email: contact.email, success: false, error: error.message });
    }
  }

  console.log('........');
  console.log('   Test Results Summary');
  console.log('.......\n');
  
  const successful = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;

  console.log(` Successfully sent: ${successful}`);
  console.log(` Failed/Not sent: ${failed}\n`);

  if (successful > 0) {
    console.log('Successfully sent emails to:');
    results.filter(r => r.success).forEach(r => {
      console.log(`   - ${r.contact} (${r.email})`);
    });
    console.log('');
  }

  if (failed > 0) {
    console.log(' Failed/Not sent:');
    results.filter(r => !r.success).forEach(r => {
      console.log(`   - ${r.contact} (${r.email}) - ${r.reason || r.error || 'Unknown'}`);
    });
    console.log('');
  }

  if (successful === 0) {
    console.log(' No emails were actually sent!');
    console.log(' This means the email transporter is not properly configured.');
    console.log(' Check your .env file and run: node utils/testEmail.js\n');
  } else {
    console.log('Test completed! Emails were sent successfully.\n');
  }
}

testAlertEmail().catch(error => {
  console.error('\n Test failed:', error);
  process.exit(1);
});

