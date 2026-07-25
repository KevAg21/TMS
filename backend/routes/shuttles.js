const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

router.get('/', (req, res) => {
  const { suche, status } = req.query;
  let query = 'SELECT * FROM shuttles WHERE 1=1';
  const params = [];
  if (suche) { query += ' AND (name LIKE ? OR start_bahnhof LIKE ? OR ziel_bahnhof LIKE ?)'; const s = `%${suche}%`; params.push(s, s, s); }
  if (status) { query += ' AND status = ?'; params.push(status); }
  query += ' ORDER BY created_at DESC';
  const rows = db.prepare(query).all(...params);
  res.json(rows.map(r => ({ ...r, abfahrtszeiten: r.abfahrtszeiten ? JSON.parse(r.abfahrtszeiten) : [] })));
});

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM shuttles WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ fehler: 'Shuttle nicht gefunden' });
  res.json({ ...row, abfahrtszeiten: row.abfahrtszeiten ? JSON.parse(row.abfahrtszeiten) : [] });
});

router.post('/', (req, res) => {
  const { name, zug_id, start_bahnhof, start_lat, start_lng, ziel_bahnhof, ziel_lat, ziel_lng, frequenz, abfahrtszeiten, kapazitaet_teu, auslastung_prozent, preis_pro_teu } = req.body;
  if (!name || !start_bahnhof || !ziel_bahnhof || !frequenz) return res.status(400).json({ fehler: 'Name, Bahnhöfe und Frequenz erforderlich' });
  const id = uuidv4();
  db.prepare(`INSERT INTO shuttles (id,name,zug_id,start_bahnhof,start_lat,start_lng,ziel_bahnhof,ziel_lat,ziel_lng,frequenz,abfahrtszeiten,kapazitaet_teu,auslastung_prozent,preis_pro_teu) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, name, zug_id||null, start_bahnhof, start_lat||null, start_lng||null, ziel_bahnhof, ziel_lat||null, ziel_lng||null, frequenz, JSON.stringify(abfahrtszeiten||[]), kapazitaet_teu||null, auslastung_prozent||0, preis_pro_teu||null);
  const row = db.prepare('SELECT * FROM shuttles WHERE id = ?').get(id);
  res.status(201).json({ ...row, abfahrtszeiten: JSON.parse(row.abfahrtszeiten) });
});

router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM shuttles WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ fehler: 'Shuttle nicht gefunden' });
  const { name, zug_id, start_bahnhof, start_lat, start_lng, ziel_bahnhof, ziel_lat, ziel_lng, frequenz, abfahrtszeiten, kapazitaet_teu, auslastung_prozent, preis_pro_teu, status } = req.body;
  db.prepare(`UPDATE shuttles SET name=?,zug_id=?,start_bahnhof=?,start_lat=?,start_lng=?,ziel_bahnhof=?,ziel_lat=?,ziel_lng=?,frequenz=?,abfahrtszeiten=?,kapazitaet_teu=?,auslastung_prozent=?,preis_pro_teu=?,status=? WHERE id=?`)
    .run(name||existing.name, zug_id, start_bahnhof||existing.start_bahnhof, start_lat, start_lng, ziel_bahnhof||existing.ziel_bahnhof, ziel_lat, ziel_lng, frequenz||existing.frequenz, JSON.stringify(abfahrtszeiten||[]), kapazitaet_teu, auslastung_prozent, preis_pro_teu, status||existing.status, req.params.id);
  const row = db.prepare('SELECT * FROM shuttles WHERE id = ?').get(req.params.id);
  res.json({ ...row, abfahrtszeiten: JSON.parse(row.abfahrtszeiten) });
});

router.delete('/:id', (req, res) => {
  if (!db.prepare('SELECT id FROM shuttles WHERE id = ?').get(req.params.id)) return res.status(404).json({ fehler: 'Shuttle nicht gefunden' });
  db.prepare('DELETE FROM shuttles WHERE id = ?').run(req.params.id);
  res.json({ nachricht: 'Shuttle gelöscht' });
});

module.exports = router;
