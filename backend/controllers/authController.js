const User = require('../models/User');
const jwt = require('jsonwebtoken');

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

exports.signup = async (req, res) => {
  try {
    const { username, email, password, role } = req.body;

    const emailNorm = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const userTrim = typeof username === 'string' ? username.trim() : '';

    if (!userTrim || !emailNorm || !password) {
      return res.status(400).json({ message: 'Username, email and password are required' });
    }

    // Check if user already exists (case-insensitive username)
    const existingUser = await User.findOne({
      $or: [{ email: emailNorm }, { username: new RegExp(`^${escapeRegex(userTrim)}$`, 'i') }],
    });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const user = new User({ username: userTrim, email: emailNorm, password, role });
    await user.save();

    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '30d' });
    
    res.status(201).json({ token, user: { id: user._id, username: user.username, role: user.role } });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const identifier = typeof email === 'string' ? email.trim() : '';
    if (!identifier || password == null || password === '') {
      return res.status(400).json({ message: 'Email/username and password are required' });
    }

    // Search by email (lowercased) OR username (case-insensitive)
    const user = await User.findOne({
      $or: [
        { email: identifier.toLowerCase() },
        { username: new RegExp(`^${escapeRegex(identifier)}$`, 'i') },
      ],
    });

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '30d' });
    
    res.json({ token, user: { id: user._id, username: user.username, role: user.role } });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
