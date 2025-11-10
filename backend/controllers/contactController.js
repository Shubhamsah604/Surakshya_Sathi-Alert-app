const contactModel = require('../models/contactModel');

const validatePhone = (phone) => {
  return /^\+?[1-9]\d{1,14}$/.test(phone);
};

const validateEmail = (email) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

const addContact = async (req, res) => {
  try {
    const { name, phone, email, relation } = req.body;
    const userId = req.userId;

    if (!name || !phone) {
      return res.status(400).json({
        error: 'Missing required fields: name, phone',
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

    const existingContacts = await contactModel.getContactsByUserId(userId);
    const duplicate = existingContacts.find(c => c.phone === phone);
    if (duplicate) {
      console.log(`Duplicate contact attempt: Phone ${phone} already exists for user ${userId}`);
      return res.status(409).json({
        error: 'Contact with this phone number already exists',
      });
    }

    console.log(`✅ Creating new contact for user ${userId}: ${name} (${phone})`);
    const contact = await contactModel.createContact(userId, {
      name,
      phone,
      email,
      relation,
    });

    console.log(`✅ Contact created successfully: ID ${contact.id}`);
    res.status(201).json(contact);
  } catch (error) {
    console.error('Add contact error:', error);

    if (error.code === '23505') {
      return res.status(409).json({
        error: 'Contact with this phone number already exists',
      });
    }

    res.status(500).json({ error: 'Failed to add contact', details: error.message });
  }
};

const getContacts = async (req, res) => {
  try {
    const userId = req.userId;
    const contacts = await contactModel.getContactsByUserId(userId);
    res.json(contacts);
  } catch (error) {
    console.error('Get contacts error:', error);
    res.status(500).json({ error: 'Failed to get contacts', details: error.message });
  }
};

const updateContact = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, phone, email, relation } = req.body;
    const userId = req.userId;

    if (!name || !phone) {
      return res.status(400).json({
        error: 'Missing required fields: name, phone',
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

    const existingContact = await contactModel.getContactById(id, userId);
    if (!existingContact) {
      return res.status(404).json({
        error: 'Contact not found',
      });
    }

    if (phone !== existingContact.phone) {
      const allContacts = await contactModel.getContactsByUserId(userId);
      const duplicate = allContacts.find(c => c.phone === phone && c.id !== parseInt(id));
      if (duplicate) {
        return res.status(409).json({
          error: 'Contact with this phone number already exists',
        });
      }
    }

    const contact = await contactModel.updateContact(id, userId, {
      name,
      phone,
      email,
      relation,
    });

    res.json(contact);
  } catch (error) {
    console.error('Update contact error:', error);
    res.status(500).json({ error: 'Failed to update contact', details: error.message });
  }
};

const deleteContact = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const existingContact = await contactModel.getContactById(id, userId);
    if (!existingContact) {
      return res.status(404).json({
        error: 'Contact not found',
      });
    }

    await contactModel.deleteContact(id, userId);

    res.json({ message: 'Contact deleted successfully' });
  } catch (error) {
    console.error('Delete contact error:', error);
    res.status(500).json({ error: 'Failed to delete contact', details: error.message });
  }
};

module.exports = {
  addContact,
  getContacts,
  updateContact,
  deleteContact,
};

