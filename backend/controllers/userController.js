const jwt = require('jsonwebtoken');
const userModel = require('../models/userModel');

const validatePhone = (phone) => {
  return /^\+?[1-9]\d{1,14}$/.test(phone);
};

const validateEmail = (email) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

const register = async (req, res) => {
  try {
    const {
      full_name,
      phone,
      email,
      password,
      blood_group,
      allergies,
      gender,
      city,
      location_consent,
    } = req.body;

    if (!full_name || !phone || !password) {
      return res.status(400).json({
        error: 'Missing required fields: full_name, phone, password',
      });
    }

    if (!validatePhone(phone)) {
      return res.status(400).json({
        error: 'Invalid phone number format',
      });
    }

    if (email && !validateEmail(email)) {
      return res.status(400).json({
        error: 'Invalid email format',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        error: 'Password must be at least 6 characters',
      });
    }

    const existingUser = await userModel.findUserByPhoneOrEmail(phone);
    if (existingUser) {
      return res.status(409).json({
        error: 'User with this phone number already exists',
      });
    }

    if (email) {
      const existingEmail = await userModel.findUserByPhoneOrEmail(email);
      if (existingEmail) {
        return res.status(409).json({
          error: 'User with this email already exists',
        });
      }
    }

    const user = await userModel.createUser({
      full_name,
      phone,
      email,
      password,
      blood_group,
      allergies,
      gender,
      city,
      location_consent: location_consent || false,
    });

    const token = generateToken(user.id);

    res.status(201).json({
      user_id: user.id,
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        phone: user.phone,
        email: user.email,
        blood_group: user.blood_group,
        allergies: user.allergies,
        gender: user.gender,
        city: user.city,
      },
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed', details: error.message });
  }
};

const login = async (req, res) => {
  try {
    const { phone_or_email, password } = req.body;

    if (!phone_or_email || !password) {
      return res.status(400).json({
        error: 'Missing required fields: phone_or_email, password',
      });
    }

    const user = await userModel.findUserByPhoneOrEmail(phone_or_email);
    if (!user) {
      return res.status(401).json({
        error: 'Invalid credentials',
      });
    }

    const isValidPassword = await userModel.verifyPassword(password, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({
        error: 'Invalid credentials',
      });
    }

    const token = generateToken(user.id);

    res.json({
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        phone: user.phone,
        email: user.email,
        blood_group: user.blood_group,
        allergies: user.allergies,
        gender: user.gender,
        city: user.city,
        location_consent: user.location_consent,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed', details: error.message });
  }
};

const getProfile = async (req, res) => {
  try {
    const user = await userModel.findUserById(req.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      id: user.id,
      full_name: user.full_name,
      phone: user.phone,
      email: user.email,
      blood_group: user.blood_group,
      allergies: user.allergies,
      gender: user.gender,
      city: user.city,
      location_consent: user.location_consent,
      created_at: user.created_at,
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Failed to get profile', details: error.message });
  }
};

const updateLocationConsent = async (req, res) => {
  try {
    const { consent } = req.body;
    
    if (typeof consent !== 'boolean') {
      return res.status(400).json({ error: 'consent must be a boolean' });
    }

    const user = await userModel.updateLocationConsent(req.userId, consent);
    res.json({
      message: 'Location consent updated',
      location_consent: user.location_consent,
    });
  } catch (error) {
    console.error('Update location consent error:', error);
    res.status(500).json({ error: 'Failed to update location consent', details: error.message });
  }
};

module.exports = {
  register,
  login,
  getProfile,
  updateLocationConsent,
};

