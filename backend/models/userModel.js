const db = require('./db');
const bcrypt = require('bcrypt');

const createUser = async (userData) => {
  const {
    full_name,
    phone,
    email,
    password,
    blood_group,
    allergies,
    gender,
    city,
    location_consent = false,
  } = userData;

  const password_hash = await bcrypt.hash(password, 10);

  const queryText = `
    INSERT INTO users (full_name, phone, email, password_hash, blood_group, allergies, gender, city, location_consent)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING id, full_name, phone, email, blood_group, allergies, gender, city, created_at
  `;

  const values = [
    full_name,
    phone,
    email || null,
    password_hash,
    blood_group || null,
    allergies || null,
    gender || null,
    city || null,
    location_consent,
  ];

  const result = await db.query(queryText, values);
  return result.rows[0];
};

const findUserByPhoneOrEmail = async (phoneOrEmail) => {
  const queryText = `
    SELECT * FROM users
    WHERE phone = $1 OR email = $1
  `;
  const result = await db.query(queryText, [phoneOrEmail]);
  return result.rows[0];
};

const findUserById = async (userId) => {
  const queryText = `
    SELECT id, full_name, phone, email, blood_group, allergies, gender, city, location_consent, created_at
    FROM users
    WHERE id = $1
  `;
  const result = await db.query(queryText, [userId]);
  return result.rows[0];
};

const verifyPassword = async (password, passwordHash) => {
  return await bcrypt.compare(password, passwordHash);
};

const updateLocationConsent = async (userId, consent) => {
  const queryText = `
    UPDATE users
    SET location_consent = $1
    WHERE id = $2
    RETURNING id, location_consent
  `;
  const result = await db.query(queryText, [consent, userId]);
  return result.rows[0];
};

module.exports = {
  createUser,
  findUserByPhoneOrEmail,
  findUserById,
  verifyPassword,
  updateLocationConsent,
};

