require('dotenv').config();
const { sendEmail, getEmailStatus, initializeEmailTransporter } = require('./sendEmail');

async function testEmailConfiguration() {
  console.log('\n ................');
  console.log('   Email Configuration Test');
  console.log('.................\n');

  console.log('Current Email Status:');
  const status = getEmailStatus();
  console.log(`Configured: ${status.configured ? ' Yes' : ' No'}`);
  console.log(`Has Transporter: ${status.hasTransporter ? ' Yes' : ' No'}`);
  console.log(`Has Credentials: ${status.hasCredentials ? ' Yes' : ' No'}`);
  console.log('');

  console.log('Environment Variables:');
  console.log(`EMAIL_HOST: ${process.env.EMAIL_HOST || ' NOT SET (should be smtp.gmail.com)'}`);
  console.log(`EMAIL_PORT: ${process.env.EMAIL_PORT || '587 (default)'}`);
  console.log(`EMAIL_USER: ${process.env.EMAIL_USER || ' NOT SET'}`);
  console.log(`EMAIL_PASS: ${process.env.EMAIL_PASS ? ' SET (hidden)' : ' NOT SET'}`);
  console.log(`EMAIL_SECURE: ${process.env.EMAIL_SECURE || 'false (default)'}`);
  console.log('');
  
  if (!process.env.EMAIL_HOST || !process.env.EMAIL_HOST.includes('gmail.com')) {
    console.log('EMAIL_HOST is not set to Gmail. For Gmail, use: EMAIL_HOST=smtp.gmail.com');
    console.log('');
  }

  if (!status.configured) {
    console.log(' Attempting to initialize email transporter...');
    try {
      const initialized = await initializeEmailTransporter();
      if (!initialized) {
        console.log('\n Email transporter initialization failed.');
        if (process.env.EMAIL_HOST && process.env.EMAIL_HOST.includes('gmail.com')) {
          console.log('\n GMAIL AUTHENTICATION REQUIRED');
  
        } else {
          console.log('Please check your .env file and ensure:');
        }
        process.exit(1);
      }
    } catch (error) {
      console.error('\n Error during initialization:', error.message);
      process.exit(1);
    }
  }

  const testEmail = process.env.TEST_EMAIL || process.env.EMAIL_USER;
  if (!testEmail) {
    console.log('No test email address found.');
    console.log('Set TEST_EMAIL in .env file or emails will be sent to EMAIL_USER');
    return;
  }

  console.log(`\n Testing email send to: ${testEmail}`);
  console.log('Sending test email...\n');

  try {
    const testSubject = 'SurakshyaSathi Email Test';
    const testHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #27ae60;">✅ Email Test Successful!</h2>
        <p>This is a test email from SurakshyaSathi.</p>
        <p>If you received this email, your email configuration is working correctly.</p>
        <hr>
        <p style="color: #666; font-size: 12px;">
          Test sent at: ${new Date().toLocaleString()}
        </p>
      </div>
    `;

    const result = await sendEmail(testEmail, testSubject, testHtml);
    
    if (result.mock) {
      console.log('Email was sent in MOCK MODE (not actually sent)');
      console.log('This means email configuration is not properly set up.');
    } else {
      console.log('Test email sent successfully!');
      console.log(`Message ID: ${result.messageId}`);
      console.log(`Accepted: ${result.accepted.join(', ')}`);
      if (result.rejected && result.rejected.length > 0) {
        console.log(`Rejected: ${result.rejected.join(', ')}`);
      }
    }
  } catch (error) {
    console.error('Failed to send test email:');
    console.error(`Error: ${error.message}`);
    if (error.responseCode) {
      console.error(`   Response Code: ${error.responseCode}`);
    }
    if (error.response) {
      console.error(`   Response: ${error.response}`);
    }
    console.error('\n   Common issues:');
    process.exit(1);
  }

  console.log('\n Email test completed!\n');
}

testEmailConfiguration().catch(error => {
  console.error('\n Test failed:', error);
  process.exit(1);
});

