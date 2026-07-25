const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

router.get('/', (req, res) => {
  const { suche, status, typ, is_shuttle } = req.query;
  let query = 'SELECT * FROM zuege WHERE 1=1';
  const params = [];
  if (suche) { query += ' AND (name LIKE ? OR zugnummer LIKE ? OR betreiber LIKE ?)'; const s = `%${suche}%`; params.push(s, s, s); }
  if (status) { query += ' AND status = ?'; params.push(status); }
  if (typ) { query += ' AND typ = ?'; params.push(typ); }
  if (is_shuttle !== undefined) { query += ' AND is_shuttle = ?'; params.push(is_shuttle === 'true' ? 1 : 0); }
  query += ' ORDER BY created_at DESC';
  res.json(db.prepare(query).all(...params));
});

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM zuege WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ fehler: 'Zug nicht gefunden' });
  res.json(row);
});

router.post('/', (req, res) => {
  const { zugnummer, name, typ, betreiber, waggon_anzahl, kapazitaet_kg, kapazitaet_teu, max_geschwindigkeit, startbahnhof, zielbahnhof, is_shuttle, shuttle_frequenz, notizen } = req.body;
  if (!zugnummer || !name || !typ) return res.status(400).json({ fehler: 'Zugnummer, Name und Typ erforderlich' });
  const id = uuidv4();
  db.prepare(`INSERT INTO zuege (id,zugnummer,name,typ,betreiber,waggon_anzahl,kapazitaet_kg,kapazitaet_teu,max_geschwindigkeit,startbahnhof,zielbahnhof,is_shuttle,shuttle_frequenz,notizen) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, zugnummer, name, typ, betreiber||null, waggon_anzahl||null, kapazitaet_kg||null, kapazitaet_teu||null, max_geschwindigkeit||null, startbahnhof||null, zielbahnhof||null, is_shuttle?1:0, shuttle_frequenz||null, notizen||null);
  res.status(201).json(db.prepare('SELECT * FROM zuege WHERE id = ?').get(id));
});

router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM zuege WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ fehler: 'Zug nicht gefunden' });
  const { zugnummer, name, typ, betreiber, waggon_anzahl, kapazitaet_kg, kapazitaet_teu, max_geschwindigkeit, startbahnhof, zielbahnhof, status, is_shuttle, shuttle_frequenz, notizen } = req.body;
  db.prepare(`UPDATE zuege SET zugnummer=?,name=?,typ=?,betreiber=?,waggon_anzahl=?,kapazitaet_kg=?,kapazitaet_teu=?,max_geschwindigkeit=?,startbahnhof=?,zielbahnhof=?,status=?,is_shuttle=?,shuttle_frequenz=?,notizen=? WHERE id=?`)
    .run(zugnummer||existing.zugnummer, name||existing.name, typ||existing.typ, betreiber, waggon_anzahl, kapazitaet_kg, kapazitaet_teu, max_geschwindigkeit, startbahnhof, zielbahnhof, status||existing.status, is_shuttle?1:0, shuttle_frequenz, notizen, req.params.id);
  res.json(db.prepare('SELECT * FROM zuege WHERE id = ?').get(req.params.id));
});

router.delete('/:id', (req, res) => {
  if (!db.prepare('SELECT id FROM zuege WHERE id = ?').get(req.params.id)) return res.status(404).json({ fehler: 'Zug nicht gefunden' });
  db.prepare('DELETE FROM zuege WHERE id = ?').run(req.params.id);
  res.json({ nachricht: 'Zug gelöscht' });
});

module.exports = router;
