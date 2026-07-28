const express = require('express');

const router = express.Router();

const TRAINSTRACKING_URL = 'https://trainstracking.com/api/live/realtime';
const DIGITRAFFIC_URL = 'https://rata.digitraffic.fi/api/v1';

const helsinkiDate = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Helsinki',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const get = (type) => parts.find((part) => part.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
};

const jsonFetch = async (url) => {
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'Accept-Encoding': 'gzip',
      'User-Agent': 'TMS-Live-Zuege/1.0',
    },
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(text || `Request failed with status ${response.status}`);
  }

  return text ? JSON.parse(text) : null;
};

router.get('/europe', async (req, res) => {
  try {
    const source = String(req.query.source || 'germany').trim();
    const stop = String(req.query.stop || '').trim();
    const params = new URLSearchParams({ source });
    if (stop) params.set('stop', stop);

    const data = await jsonFetch(`${TRAINSTRACKING_URL}?${params.toString()}`);
    res.json(data);
  } catch (err) {
    res.status(502).json({ fehler: 'Europäische Live-Zugdaten konnten nicht geladen werden.', details: err.message });
  }
});

router.get('/finland', async (req, res) => {
  try {
    const [locations, stations] = await Promise.all([
      jsonFetch(`${DIGITRAFFIC_URL}/train-locations/latest/`),
      jsonFetch(`${DIGITRAFFIC_URL}/metadata/stations`),
    ]);

    res.json({ locations, stations });
  } catch (err) {
    res.status(502).json({ fehler: 'Finnische Live-Zugdaten konnten nicht geladen werden.', details: err.message });
  }
});

router.get('/finland-cargo', async (req, res) => {
  try {
    const date = String(req.query.date || helsinkiDate()).trim();
    const [trains, locations, stations] = await Promise.all([
      jsonFetch(`${DIGITRAFFIC_URL}/trains/${encodeURIComponent(date)}`),
      jsonFetch(`${DIGITRAFFIC_URL}/train-locations/latest/`),
      jsonFetch(`${DIGITRAFFIC_URL}/metadata/stations`),
    ]);

    const locationsByTrain = new Map(
      locations.map((location) => [`${location.trainNumber}-${location.departureDate}`, location])
    );

    const cargoTrains = trains
      .filter((train) => train.trainCategory === 'Cargo' || train.trainCategory === 'Locomotive')
      .map((train) => ({
        ...train,
        location: locationsByTrain.get(`${train.trainNumber}-${train.departureDate}`) || null,
      }));

    res.json({ date, trains: cargoTrains, stations });
  } catch (err) {
    res.status(502).json({ fehler: 'Cargo-Zugdaten konnten nicht geladen werden.', details: err.message });
  }
});

router.get('/finland/:departureDate/:trainNumber', async (req, res) => {
  try {
    const departureDate = encodeURIComponent(req.params.departureDate);
    const trainNumber = encodeURIComponent(req.params.trainNumber);
    const data = await jsonFetch(`${DIGITRAFFIC_URL}/trains/${departureDate}/${trainNumber}`);
    res.json(data);
  } catch (err) {
    res.status(502).json({ fehler: 'Zugdetails konnten nicht geladen werden.', details: err.message });
  }
});

module.exports = router;
