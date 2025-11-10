require('dotenv').config();
const { sendSOSAlertToContact, getEmailStatus, initializeEmailTransporter } = require('./sendEmail');
const contactModel = require('../models/contactModel');
const userModel = require('../models/userModel');
const db = require('../models/db');

async function testContactEmails() {
  console.log('\n .....................');
  console.log('   Contact Email Test');
  console.log('.................\n');

  let emailStatus = getEmailStatus();
  
  if (!emailStatus.configured) {
    console.log('Email transporter not configured. Attempting to initialize...\n');
    try {
      const initialized = await initializeEmailTransporter();
      if (!initialized) {
        console.log('Email is not configured. Please configure email first.');
        console.log('Run: node utils/testEmail.js');
        console.log('Make sure EMAIL_HOST, EMAIL_USER, and EMAIL_PASS are set in .env file\n');
        process.exit(1);
      }
      emailStatus = getEmailStatus();
    } catch (error) {
      console.error('Failed to initialize email transporter:', error.message);
      console.log('\n   Please check your .env file:');
      console.log('- EMAIL_HOST=smtp.gmail.com');
      console.log('- EMAIL_USER=your-email@gmail.com');
      console.log('- EMAIL_PASS=your-gmail-app-password\n');
      process.exit(1);
    }
  }
  
  if (!emailStatus.configured) {
    console.log('Email is still not configured after initialization attempt.');
    console.log('Run: node utils/testEmail.js\n');
    process.exit(1);
  }
  
  console.log(' Email transporter is configured and ready!\n');

  const userId = process.argv[2] ? parseInt(process.argv[2]) : null;

  try {
    let user;
    
    if (userId) {
      user = await userModel.findUserById(userId);
      if (!user) {
        console.error(` User with ID ${userId} not found`);
        process.exit(1);
      }
    } else {
      const result = await db.query('SELECT * FROM users LIMIT 1');
      if (result.rows.length === 0) {
        console.error(' No users found in database');
        process.exit(1);
      }
      user = result.rows[0];
      console.log(` Using user: ${user.full_name} (ID: ${user.id})`);
    }

    const contacts = await contactModel.getContactsByUserId(user.id);
    console.log(`\n Found ${contacts.length} contact(s) for user ${user.full_name}\n`);

    if (contacts.length === 0) {
      console.log('No contacts found for this user.');
      console.log('Add contacts with email addresses first.\n');
      process.exit(0);
    }

    console.log('Contacts:');
    contacts.forEach((contact, index) => {
      const hasEmail = contact.email && contact.email.trim();
      const emailStatus = hasEmail ? `✅ ${contact.email}` : 'NO EMAIL';
      console.log(`   ${index + 1}. ${contact.name} (${contact.phone}) - ${emailStatus}`);
    });
    console.log('');

    const contactsWithEmails = contacts.filter(contact => {
      if (!contact.email || !contact.email.trim()) return false;
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return emailRegex.test(contact.email.trim());
    });

    console.log(`Summary: ${contactsWithEmails.length} contact(s) with valid email addresses\n`);

    if (contactsWithEmails.length === 0) {
      console.log('No contacts have valid email addresses.');
      console.log('Please add email addresses to your contacts.\n');
      process.exit(0);
    }

    console.log('Testing email sending to contacts...\n');

    const testTrackUrl = `${process.env.FRONTEND_URL || 'http://localhost:4000'}/track/test-id`;
    const testMapsLink = 'https://maps.google.com/maps?q=27.7172,85.3240'; // Kathmandu coordinates for testing
    const testTimestamp = new Date().toLocaleString('en-US', {
      timeZone: 'Asia/Kathmandu',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });

    const results = [];
    for (const contact of contactsWithEmails) {
      try {
        console.log(`Sending test email to: ${contact.name} (${contact.email})`);
     
        const result = await sendSOSAlertToContact(contact, user, testTrackUrl, testMapsLink, testTimestamp, 27.7172, 85.3240);
        
        if (result && !result.mock) {
          console.log(`Email sent successfully!`);
          results.push({ contact: contact.name, email: contact.email, success: true });
        } else if (result && result.mock) {
          console.log(`Email sent in MOCK MODE (not actually sent)`);
          results.push({ contact: contact.name, email: contact.email, success: false, reason: 'mock_mode' });
        } else {
          console.log(`Failed to send email`);
          results.push({ contact: contact.name, email: contact.email, success: false, reason: 'unknown' });
        }
      } catch (error) {
        console.error(`Error: ${error.message}`);
        results.push({ contact: contact.name, email: contact.email, success: false, error: error.message });
      }
      console.log('');
    }

    console.log('....................');
    console.log('   Test Results Summary');
    console.log('...........\n');
    
    const successful = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;

    console.log(`Successfully sent: ${successful}`);
    console.log(`Failed: ${failed}\n`);

    if (successful > 0) {
      console.log('Successfully sent emails to:');
      results.filter(r => r.success).forEach(r => {
        console.log(`   - ${r.contact} (${r.email})`);
      });
      console.log('');
    }

    if (failed > 0) {
      console.log('Failed to send emails to:');
      results.filter(r => !r.success).forEach(r => {
        console.log(`   - ${r.contact} (${r.email}) - ${r.reason || r.error || 'Unknown error'}`);
      });
      console.log('');
    }

    console.log('Check the email inboxes of the contacts above to verify they received the emails.');
    console.log('Note: Emails might go to spam folder.\n');

  } catch (error) {
    console.error('\n Test failed:', error);
    console.error('   Error details:', error.message);
    process.exit(1);
  }
}

testContactEmails().catch(error => {
  console.error('\n Test failed:', error);
  process.exit(1);
});

