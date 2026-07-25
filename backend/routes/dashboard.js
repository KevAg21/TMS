const express = require('express');
const db = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

router.get('/statistiken', (req, res) => {
  const transporteure = db.prepare("SELECT COUNT(*) as gesamt, SUM(CASE WHEN status = 'aktiv' THEN 1 ELSE 0 END) as aktiv FROM transporteure").get();
  const zuege = db.prepare("SELECT COUNT(*) as gesamt, SUM(CASE WHEN status = 'aktiv' THEN 1 ELSE 0 END) as aktiv, SUM(CASE WHEN is_shuttle = 1 THEN 1 ELSE 0 END) as shuttles FROM zuege").get();
  const vertraege = db.prepare("SELECT COUNT(*) as gesamt, SUM(CASE WHEN status = 'aktiv' THEN 1 ELSE 0 END) as aktiv, SUM(wert) as gesamtwert FROM vertraege").get();
  const routen = db.prepare('SELECT COUNT(*) as gesamt, SUM(CASE WHEN is_intermodal = 1 THEN 1 ELSE 0 END) as intermodal FROM routen').get();
  const services = db.prepare('SELECT COUNT(*) as gesamt FROM servicekatalog WHERE verfuegbar = 1').get();
  const shuttles = db.prepare("SELECT COUNT(*) as gesamt, AVG(auslastung_prozent) as avg_auslastung FROM shuttles WHERE status = 'aktiv'").get();
  const activeTrains = db.prepare(`
    SELECT id, zugnummer, name, operator, current_location, next_stop, destination,
           status, progress_percent, eta, delay_minutes, cargo, itinerary, updated_at
    FROM active_train_operations
    ORDER BY
      CASE status
        WHEN 'delayed' THEN 1
        WHEN 'boarding' THEN 2
        WHEN 'on_time' THEN 3
        ELSE 4
      END,
      eta ASC
  `).all().map((train) => ({
    ...train,
    itinerary: JSON.parse(train.itinerary || '[]')
  }));

  res.json({
    transporteure: { gesamt: transporteure.gesamt, aktiv: transporteure.aktiv || 0 },
    zuege: { gesamt: zuege.gesamt, aktiv: zuege.aktiv || 0, shuttles: zuege.shuttles || 0 },
    vertraege: { gesamt: vertraege.gesamt, aktiv: vertraege.aktiv || 0, gesamtwert: vertraege.gesamtwert || 0 },
    routen: { gesamt: routen.gesamt, intermodal: routen.intermodal || 0 },
    services: { gesamt: services.gesamt },
    shuttles: { gesamt: shuttles.gesamt, avg_auslastung: Math.round(shuttles.avg_auslastung || 0) },
    activeTrains
  });
});

module.exports = router;
