const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

router.get('/', (req, res) => {
  const { suche, kategorie, transport_modus, verfuegbar } = req.query;
  let query = 'SELECT * FROM servicekatalog WHERE 1=1';
  const params = [];
  if (suche) { query += ' AND (name LIKE ? OR beschreibung LIKE ?)'; const s = `%${suche}%`; params.push(s, s); }
  if (kategorie) { query += ' AND kategorie = ?'; params.push(kategorie); }
  if (transport_modus) { query += ' AND transport_modus = ?'; params.push(transport_modus); }
  if (verfuegbar !== undefined) { query += ' AND verfuegbar = ?'; params.push(verfuegbar === 'true' ? 1 : 0); }
  query += ' ORDER BY kategorie, name';
  res.json(db.prepare(query).all(...params));
});

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM servicekatalog WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ fehler: 'Service nicht gefunden' });
  res.json(row);
});

router.post('/', (req, res) => {
  const { name, kategorie, beschreibung, transport_modus, basispreis, einheit, waehrung, bearbeitungszeit, features } = req.body;
  if (!name || !kategorie) return res.status(400).json({ fehler: 'Name und Kategorie erforderlich' });
  const id = uuidv4();
  const count = db.prepare('SELECT COUNT(*) as c FROM servicekatalog').get().c + 1;
  const service_nr = `SVC-${String(count).padStart(3,'0')}`;
  db.prepare(`INSERT INTO servicekatalog (id,service_nr,name,kategorie,beschreibung,transport_modus,basispreis,einheit,waehrung,bearbeitungszeit,features) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, service_nr, name, kategorie, beschreibung||null, transport_modus||null, basispreis||null, einheit||'pro Sendung', waehrung||'EUR', bearbeitungszeit||null, features||null);
  res.status(201).json(db.prepare('SELECT * FROM servicekatalog WHERE id = ?').get(id));
});

router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM servicekatalog WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ fehler: 'Service nicht gefunden' });
  const { name, kategorie, beschreibung, transport_modus, basispreis, einheit, waehrung, bearbeitungszeit, verfuegbar, features } = req.body;
  db.prepare(`UPDATE servicekatalog SET name=?,kategorie=?,beschreibung=?,transport_modus=?,basispreis=?,einheit=?,waehrung=?,bearbeitungszeit=?,verfuegbar=?,features=? WHERE id=?`)
    .run(name||existing.name, kategorie||existing.kategorie, beschreibung, transport_modus, basispreis, einheit||existing.einheit, waehrung||existing.waehrung, bearbeitungszeit, verfuegbar!==undefined?verfuegbar?1:0:existing.verfuegbar, features, req.params.id);
  res.json(db.prepare('SELECT * FROM servicekatalog WHERE id = ?').get(req.params.id));
});

router.delete('/:id', (req, res) => {
  if (!db.prepare('SELECT id FROM servicekatalog WHERE id = ?').get(req.params.id)) return res.status(404).json({ fehler: 'Service nicht gefunden' });
  db.prepare('DELETE FROM servicekatalog WHERE id = ?').run(req.params.id);
  res.json({ nachricht: 'Service gelöscht' });
});

module.exports = router;
