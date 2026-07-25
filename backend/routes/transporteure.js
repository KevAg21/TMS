const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

router.get('/', (req, res) => {
  const { suche, status, typ } = req.query;
  let query = 'SELECT * FROM transporteure WHERE 1=1';
  const params = [];
  if (suche) { query += ' AND (name LIKE ? OR fahrer_name LIKE ? OR kennzeichen LIKE ?)'; const s = `%${suche}%`; params.push(s, s, s); }
  if (status) { query += ' AND status = ?'; params.push(status); }
  if (typ) { query += ' AND typ = ?'; params.push(typ); }
  query += ' ORDER BY created_at DESC';
  res.json(db.prepare(query).all(...params));
});

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM transporteure WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ fehler: 'Transporteur nicht gefunden' });
  res.json(row);
});

router.post('/', (req, res) => {
  const { name, typ, lizenz_nr, fahrzeug_typ, kapazitaet_kg, kapazitaet_m3, kennzeichen, fahrer_name, fahrer_telefon, strasse, plz, ort, land, notizen } = req.body;
  if (!name || !typ) return res.status(400).json({ fehler: 'Name und Typ erforderlich' });
  const id = uuidv4();
  db.prepare(`INSERT INTO transporteure (id,name,typ,lizenz_nr,fahrzeug_typ,kapazitaet_kg,kapazitaet_m3,kennzeichen,fahrer_name,fahrer_telefon,strasse,plz,ort,land,notizen) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, name, typ, lizenz_nr||null, fahrzeug_typ||null, kapazitaet_kg||null, kapazitaet_m3||null, kennzeichen||null, fahrer_name||null, fahrer_telefon||null, strasse||null, plz||null, ort||null, land||'Deutschland', notizen||null);
  res.status(201).json(db.prepare('SELECT * FROM transporteure WHERE id = ?').get(id));
});

router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM transporteure WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ fehler: 'Transporteur nicht gefunden' });
  const { name, typ, lizenz_nr, fahrzeug_typ, kapazitaet_kg, kapazitaet_m3, kennzeichen, fahrer_name, fahrer_telefon, status, strasse, plz, ort, land, notizen } = req.body;
  db.prepare(`UPDATE transporteure SET name=?,typ=?,lizenz_nr=?,fahrzeug_typ=?,kapazitaet_kg=?,kapazitaet_m3=?,kennzeichen=?,fahrer_name=?,fahrer_telefon=?,status=?,strasse=?,plz=?,ort=?,land=?,notizen=? WHERE id=?`)
    .run(name||existing.name, typ||existing.typ, lizenz_nr, fahrzeug_typ, kapazitaet_kg, kapazitaet_m3, kennzeichen, fahrer_name, fahrer_telefon, status||existing.status, strasse, plz, ort, land||existing.land, notizen, req.params.id);
  res.json(db.prepare('SELECT * FROM transporteure WHERE id = ?').get(req.params.id));
});

router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM transporteure WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ fehler: 'Transporteur nicht gefunden' });
  db.prepare('DELETE FROM transporteure WHERE id = ?').run(req.params.id);
  res.json({ nachricht: 'Transporteur gelöscht' });
});

module.exports = router;
