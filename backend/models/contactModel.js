 const db = require('./db');

const createContact = async (userId, contactData) => {
  const { name, phone, email, relation } = contactData;

  const queryText = `
    INSERT INTO contacts (user_id, name, phone, email, relation)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id, user_id, name, phone, email, relation, created_at
  `;

  const values = [userId, name, phone, email || null, relation || null];
  const result = await db.query(queryText, values);
  return result.rows[0];
};

const getContactsByUserId = async (userId) => {
  const queryText = `
    SELECT id, name, phone, email, relation, created_at
    FROM contacts
    WHERE user_id = $1
    ORDER BY created_at DESC
  `;
  const result = await db.query(queryText, [userId]);
  return result.rows;
};

const getContactById = async (contactId, userId) => {
  const queryText = `
    SELECT * FROM contacts
    WHERE id = $1 AND user_id = $2
  `;
  const result = await db.query(queryText, [contactId, userId]);
  return result.rows[0];
};

const updateContact = async (contactId, userId, contactData) => {
  const { name, phone, email, relation } = contactData;

  const queryText = `
    UPDATE contacts
    SET name = $1, phone = $2, email = $3, relation = $4
    WHERE id = $5 AND user_id = $6
    RETURNING id, name, phone, email, relation, created_at
  `;

  const values = [name, phone, email || null, relation || null, contactId, userId];
  const result = await db.query(queryText, values);
  return result.rows[0];
};

const deleteContact = async (contactId, userId) => {
  const queryText = `
    DELETE FROM contacts
    WHERE id = $1 AND user_id = $2
    RETURNING id
  `;
  const result = await db.query(queryText, [contactId, userId]);
  return result.rows[0];
};

module.exports = {
  createContact,
  getContactsByUserId,
  getContactById,
  updateContact,
  deleteContact,
};

