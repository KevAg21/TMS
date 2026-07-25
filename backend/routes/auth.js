const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');
const { JWT_SECRET, authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Login
router.post('/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ fehler: 'Benutzername und Passwort erforderlich' });
  }

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user) return res.status(401).json({ fehler: 'Ungültige Anmeldedaten' });

  const valid = bcrypt.compareSync(password, user.password);
  if (!valid) return res.status(401).json({ fehler: 'Ungültige Anmeldedaten' });

  const token = jwt.sign(
    { id: user.id, username: user.username, name: user.name, role: user.role },
    JWT_SECRET,
    { expiresIn: '8h' }
  );

  res.json({ token, benutzer: { id: user.id, username: user.username, name: user.name, role: user.role } });
});

// Profil
router.get('/profil', authMiddleware, (req, res) => {
  const user = db.prepare('SELECT id, username, name, role, created_at FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ fehler: 'Benutzer nicht gefunden' });
  res.json(user);
});

// Passwort ändern
router.put('/passwort', authMiddleware, (req, res) => {
  const { altesPasswort, neuesPasswort } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!bcrypt.compareSync(altesPasswort, user.password)) {
    return res.status(400).json({ fehler: 'Altes Passwort falsch' });
  }
  const hash = bcrypt.hashSync(neuesPasswort, 10);
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hash, req.user.id);
  res.json({ nachricht: 'Passwort erfolgreich geändert' });
});

module.exports = router;
