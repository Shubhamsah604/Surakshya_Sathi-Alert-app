const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const contactRoutes = require('./routes/contacts');
const alertRoutes = require('./routes/alerts');
const authorityRoutes = require('./routes/authorities');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  max: 100,
  message: 'Too many requests from this IP, please try again later.',
});
app.use('/api/', limiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10, 
  message: 'Too many authentication attempts, please try again later.',
});
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/login', authLimiter);

app.use(express.static(path.join(__dirname, '../frontend')));

app.use('/api/auth', authRoutes);
app.use('/api/contacts', contactRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/authorities', authorityRoutes);

app.get('/api/health', (req, res) => {
  const { getEmailStatus } = require('./utils/sendEmail');
  const emailStatus = getEmailStatus();
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    email: emailStatus 
  });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/dashboard.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/login.html'));
});

app.get('/track/:alert_id', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/track.html'));
});

app.get('/authorities', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/authorities.html'));
});

app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

const { getEmailStatus, initializeEmailTransporter } = require('./utils/sendEmail');

app.listen(PORT, async () => {
  console.log('\n🛡️  ...................................');
  console.log('   SurakshyaSathi Server Started');
  console.log('.................................\n');
  console.log(`Server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Frontend: http://localhost:${PORT}`);
  console.log(`API: http://localhost:${PORT}/api`);
  
  console.log('\n Email Configuration Status:');
  let emailStatus = getEmailStatus();
  
  if (!emailStatus.configured && emailStatus.hasCredentials) {
    console.log('verifying email transporter...');
    try {
      const initialized = await initializeEmailTransporter();
      if (initialized) {
        emailStatus = getEmailStatus();
      }
    } catch (error) {
      console.error('Email transporter verification failed:', error.message);
    }
  }
  
  if (emailStatus.configured) {
    console.log('Email is properly configured and ready (Gmail SMTP)');
    console.log(`Using: ${process.env.EMAIL_USER || 'N/A'}`);
  } else if (emailStatus.hasCredentials) {
    console.log('   Email credentials found but transporter not verified');
    console.log('   Check your EMAIL_HOST, EMAIL_USER, and EMAIL_PASS (Gmail SMTP)');
    console.log('   Make sure you are using a Gmail App Password, not your regular password');
    console.log('   Generate App Password at: https://myaccount.google.com/apppasswords');
    console.log('   Run: node utils/testEmail.js to test email configuration');
  } else {
    console.log('   Email not configured (EMAIL_HOST, EMAIL_USER, EMAIL_PASS required for Gmail SMTP)');
    console.log('   Email notifications will be logged only (mock mode)');
    console.log('   For Gmail: EMAIL_HOST=smtp.gmail.com, EMAIL_PORT=587, EMAIL_SECURE=false');
  }
  
  console.log('\n ........................\n');
});

module.exports = app;

