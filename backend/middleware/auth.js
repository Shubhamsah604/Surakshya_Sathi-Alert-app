const jwt = require('jsonwebtoken');
const userModel = require('../models/userModel');


const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; 
    
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    const user = await userModel.findUserById(decoded.userId);
    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    req.user = user;
    req.userId = decoded.userId;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Invalid token' });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired' });
    }
    return res.status(500).json({ error: 'Authentication error' });
  }
};


const authenticateAuthority = (req, res, next) => {
  const authHeader = req.headers['x-api-key'] || req.headers['authorization'];
  const apiKey = authHeader && (authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : authHeader);

  if (!apiKey || apiKey !== process.env.AUTHORITY_API_KEY) {
    return res.status(401).json({ error: 'Invalid authority API key' });
  }

  next();
};

module.exports = {
  authenticateToken,
  authenticateAuthority,
};

