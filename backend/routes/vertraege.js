const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

router.get('/', (req, res) => {
  const { suche, status, typ } = req.query;
  let query = 'SELECT * FROM vertraege WHERE 1=1';
  const params = [];
  if (suche) { query += ' AND (titel LIKE ? OR vertragsnummer LIKE ? OR partner_name LIKE ?)'; const s = `%${suche}%`; params.push(s, s, s); }
  if (status) { query += ' AND status = ?'; params.push(status); }
  if (typ) { query += ' AND typ = ?'; params.push(typ); }
  query += ' ORDER BY created_at DESC';
  res.json(db.prepare(query).all(...params));
});

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM vertraege WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ fehler: 'Vertrag nicht gefunden' });
  res.json(row);
});

router.post('/', (req, res) => {
  const { titel, typ, partner_name, partner_typ, startdatum, enddatum, wert, waehrung, transport_modus, routen_beschreibung, bedingungen, notizen } = req.body;
  if (!titel || !typ) return res.status(400).json({ fehler: 'Titel und Typ erforderlich' });
  const id = uuidv4();
  const year = new Date().getFullYear();
  const count = db.prepare('SELECT COUNT(*) as c FROM vertraege').get().c + 1;
  const vertragsnummer = `VTG-${year}-${String(count).padStart(3,'0')}`;
  db.prepare(`INSERT INTO vertraege (id,vertragsnummer,titel,typ,partner_name,partner_typ,startdatum,enddatum,wert,waehrung,transport_modus,routen_beschreibung,bedingungen,notizen) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, vertragsnummer, titel, typ, partner_name||null, partner_typ||null, startdatum||null, enddatum||null, wert||null, waehrung||'EUR', transport_modus||null, routen_beschreibung||null, bedingungen||null, notizen||null);
  res.status(201).json(db.prepare('SELECT * FROM vertraege WHERE id = ?').get(id));
});

router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM vertraege WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ fehler: 'Vertrag nicht gefunden' });
  const { titel, typ, partner_name, partner_typ, startdatum, enddatum, wert, waehrung, status, transport_modus, routen_beschreibung, bedingungen, notizen } = req.body;
  db.prepare(`UPDATE vertraege SET titel=?,typ=?,partner_name=?,partner_typ=?,startdatum=?,enddatum=?,wert=?,waehrung=?,status=?,transport_modus=?,routen_beschreibung=?,bedingungen=?,notizen=? WHERE id=?`)
    .run(titel||existing.titel, typ||existing.typ, partner_name, partner_typ, startdatum, enddatum, wert, waehrung||existing.waehrung, status||existing.status, transport_modus, routen_beschreibung, bedingungen, notizen, req.params.id);
  res.json(db.prepare('SELECT * FROM vertraege WHERE id = ?').get(req.params.id));
});

router.delete('/:id', (req, res) => {
  if (!db.prepare('SELECT id FROM vertraege WHERE id = ?').get(req.params.id)) return res.status(404).json({ fehler: 'Vertrag nicht gefunden' });
  db.prepare('DELETE FROM vertraege WHERE id = ?').run(req.params.id);
  res.json({ nachricht: 'Vertrag gelöscht' });
});

module.exports = router;
