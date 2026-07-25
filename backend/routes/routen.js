const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

router.get('/', (req, res) => {
  const { suche, typ, transport_modus, is_intermodal } = req.query;
  let query = 'SELECT * FROM routen WHERE 1=1';
  const params = [];
  if (suche) { query += ' AND (name LIKE ? OR startpunkt LIKE ? OR zielpunkt LIKE ?)'; const s = `%${suche}%`; params.push(s, s, s); }
  if (typ) { query += ' AND typ = ?'; params.push(typ); }
  if (transport_modus) { query += ' AND transport_modus = ?'; params.push(transport_modus); }
  if (is_intermodal !== undefined) { query += ' AND is_intermodal = ?'; params.push(is_intermodal === 'true' ? 1 : 0); }
  query += ' ORDER BY created_at DESC';
  const rows = db.prepare(query).all(...params);
  res.json(rows.map(r => ({ ...r, segmente: r.segmente ? JSON.parse(r.segmente) : [], zwischenstationen: r.zwischenstationen ? JSON.parse(r.zwischenstationen) : [] })));
});

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM routen WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ fehler: 'Route nicht gefunden' });
  res.json({ ...row, segmente: row.segmente ? JSON.parse(row.segmente) : [], zwischenstationen: row.zwischenstationen ? JSON.parse(row.zwischenstationen) : [] });
});

router.post('/', (req, res) => {
  const { name, typ, startpunkt, start_lat, start_lng, zielpunkt, ziel_lat, ziel_lng, zwischenstationen, distanz_km, dauer_std, transport_modus, is_intermodal, segmente } = req.body;
  if (!name || !startpunkt || !zielpunkt) return res.status(400).json({ fehler: 'Name, Start und Ziel erforderlich' });
  const id = uuidv4();
  db.prepare(`INSERT INTO routen (id,name,typ,startpunkt,start_lat,start_lng,zielpunkt,ziel_lat,ziel_lng,zwischenstationen,distanz_km,dauer_std,transport_modus,is_intermodal,segmente) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, name, typ||'Straße', startpunkt, start_lat||null, start_lng||null, zielpunkt, ziel_lat||null, ziel_lng||null, JSON.stringify(zwischenstationen||[]), distanz_km||null, dauer_std||null, transport_modus||null, is_intermodal?1:0, JSON.stringify(segmente||[]));
  const row = db.prepare('SELECT * FROM routen WHERE id = ?').get(id);
  res.status(201).json({ ...row, segmente: JSON.parse(row.segmente), zwischenstationen: JSON.parse(row.zwischenstationen) });
});

router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM routen WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ fehler: 'Route nicht gefunden' });
  const { name, typ, startpunkt, start_lat, start_lng, zielpunkt, ziel_lat, ziel_lng, zwischenstationen, distanz_km, dauer_std, transport_modus, is_intermodal, segmente, status } = req.body;
  db.prepare(`UPDATE routen SET name=?,typ=?,startpunkt=?,start_lat=?,start_lng=?,zielpunkt=?,ziel_lat=?,ziel_lng=?,zwischenstationen=?,distanz_km=?,dauer_std=?,transport_modus=?,is_intermodal=?,segmente=?,status=? WHERE id=?`)
    .run(name||existing.name, typ||existing.typ, startpunkt||existing.startpunkt, start_lat, start_lng, zielpunkt||existing.zielpunkt, ziel_lat, ziel_lng, JSON.stringify(zwischenstationen||[]), distanz_km, dauer_std, transport_modus, is_intermodal?1:0, JSON.stringify(segmente||[]), status||existing.status, req.params.id);
  const row = db.prepare('SELECT * FROM routen WHERE id = ?').get(req.params.id);
  res.json({ ...row, segmente: JSON.parse(row.segmente), zwischenstationen: JSON.parse(row.zwischenstationen) });
});

router.delete('/:id', (req, res) => {
  if (!db.prepare('SELECT id FROM routen WHERE id = ?').get(req.params.id)) return res.status(404).json({ fehler: 'Route nicht gefunden' });
  db.prepare('DELETE FROM routen WHERE id = ?').run(req.params.id);
  res.json({ nachricht: 'Route gelöscht' });
});

module.exports = router;
