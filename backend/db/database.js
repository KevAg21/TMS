const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'tms.db');
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function initDB() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT DEFAULT 'user',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS transporteure (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      typ TEXT NOT NULL,
      lizenz_nr TEXT,
      fahrzeug_typ TEXT,
      kapazitaet_kg REAL,
      kapazitaet_m3 REAL,
      kennzeichen TEXT,
      fahrer_name TEXT,
      fahrer_telefon TEXT,
      status TEXT DEFAULT 'aktiv',
      strasse TEXT,
      plz TEXT,
      ort TEXT,
      land TEXT DEFAULT 'Deutschland',
      notizen TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS zuege (
      id TEXT PRIMARY KEY,
      zugnummer TEXT NOT NULL,
      name TEXT NOT NULL,
      typ TEXT NOT NULL,
      betreiber TEXT,
      waggon_anzahl INTEGER,
      kapazitaet_kg REAL,
      kapazitaet_teu INTEGER,
      max_geschwindigkeit INTEGER,
      startbahnhof TEXT,
      zielbahnhof TEXT,
      status TEXT DEFAULT 'aktiv',
      is_shuttle INTEGER DEFAULT 0,
      shuttle_frequenz TEXT,
      notizen TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS vertraege (
      id TEXT PRIMARY KEY,
      vertragsnummer TEXT NOT NULL UNIQUE,
      titel TEXT NOT NULL,
      typ TEXT NOT NULL,
      partner_id TEXT,
      partner_name TEXT,
      partner_typ TEXT,
      startdatum TEXT,
      enddatum TEXT,
      wert REAL,
      waehrung TEXT DEFAULT 'EUR',
      status TEXT DEFAULT 'entwurf',
      transport_modus TEXT,
      routen_beschreibung TEXT,
      bedingungen TEXT,
      notizen TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS servicekatalog (
      id TEXT PRIMARY KEY,
      service_nr TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      kategorie TEXT NOT NULL,
      beschreibung TEXT,
      transport_modus TEXT,
      basispreis REAL,
      einheit TEXT DEFAULT 'pro Sendung',
      waehrung TEXT DEFAULT 'EUR',
      bearbeitungszeit TEXT,
      verfuegbar INTEGER DEFAULT 1,
      features TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS routen (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      typ TEXT NOT NULL,
      startpunkt TEXT NOT NULL,
      start_lat REAL,
      start_lng REAL,
      zielpunkt TEXT NOT NULL,
      ziel_lat REAL,
      ziel_lng REAL,
      zwischenstationen TEXT,
      distanz_km REAL,
      dauer_std REAL,
      transport_modus TEXT,
      is_intermodal INTEGER DEFAULT 0,
      segmente TEXT,
      status TEXT DEFAULT 'aktiv',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS shuttles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      zug_id TEXT,
      start_bahnhof TEXT NOT NULL,
      start_lat REAL,
      start_lng REAL,
      ziel_bahnhof TEXT NOT NULL,
      ziel_lat REAL,
      ziel_lng REAL,
      frequenz TEXT NOT NULL,
      abfahrtszeiten TEXT,
      kapazitaet_teu INTEGER,
      auslastung_prozent REAL DEFAULT 0,
      preis_pro_teu REAL,
      status TEXT DEFAULT 'aktiv',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS intermodale_sendungen (
      id TEXT PRIMARY KEY,
      sendungsnummer TEXT NOT NULL UNIQUE,
      absender TEXT,
      empfaenger TEXT,
      startpunkt TEXT,
      zielpunkt TEXT,
      status TEXT DEFAULT 'geplant',
      segmente TEXT,
      gesamtdistanz_km REAL,
      gesamtdauer_std REAL,
      gewicht_kg REAL,
      volumen_m3 REAL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS active_train_operations (
      id TEXT PRIMARY KEY,
      zugnummer TEXT NOT NULL,
      name TEXT NOT NULL,
      operator TEXT,
      current_location TEXT NOT NULL,
      next_stop TEXT NOT NULL,
      destination TEXT NOT NULL,
      status TEXT DEFAULT 'on_time',
      progress_percent INTEGER DEFAULT 0,
      eta TEXT,
      delay_minutes INTEGER DEFAULT 0,
      cargo TEXT,
      itinerary TEXT,
      updated_at TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Seed admin user
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
  if (!existing) {
    const { v4: uuidv4 } = require('uuid');
    const hash = bcrypt.hashSync('admin123', 10);
    db.prepare(`INSERT INTO users (id, username, password, name, role) VALUES (?, ?, ?, ?, ?)`)
      .run(uuidv4(), 'admin', hash, 'Administrator', 'admin');

    // Seed demo data
    seedDemoData();
  }

  seedActiveTrainOperations();
}

function seedDemoData() {
  const { v4: uuidv4 } = require('uuid');

  // Transporteure
  const transporteure = [
    { id: uuidv4(), name: 'Müller Logistics GmbH', typ: 'LKW', lizenz_nr: 'DE-12345', fahrzeug_typ: 'Sattelzug', kapazitaet_kg: 24000, kapazitaet_m3: 90, kennzeichen: 'MH-ML-100', fahrer_name: 'Hans Müller', fahrer_telefon: '+49 201 12345', status: 'aktiv', ort: 'Essen', land: 'Deutschland' },
    { id: uuidv4(), name: 'Schmidt Transport AG', typ: 'LKW', lizenz_nr: 'DE-67890', fahrzeug_typ: 'Kühlfahrzeug', kapazitaet_kg: 18000, kapazitaet_m3: 60, kennzeichen: 'B-ST-200', fahrer_name: 'Klaus Schmidt', fahrer_telefon: '+49 30 98765', status: 'aktiv', ort: 'Berlin', land: 'Deutschland' },
    { id: uuidv4(), name: 'Alpine Fracht GmbH', typ: 'LKW', lizenz_nr: 'AT-11111', fahrzeug_typ: 'Flatbed', kapazitaet_kg: 28000, kapazitaet_m3: 100, kennzeichen: 'W-AF-300', fahrer_name: 'Franz Huber', fahrer_telefon: '+43 1 55555', status: 'aktiv', ort: 'Wien', land: 'Österreich' },
  ];

  const insertTransporteur = db.prepare(`INSERT INTO transporteure (id,name,typ,lizenz_nr,fahrzeug_typ,kapazitaet_kg,kapazitaet_m3,kennzeichen,fahrer_name,fahrer_telefon,status,ort,land) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  for (const t of transporteure) {
    insertTransporteur.run(t.id, t.name, t.typ, t.lizenz_nr, t.fahrzeug_typ, t.kapazitaet_kg, t.kapazitaet_m3, t.kennzeichen, t.fahrer_name, t.fahrer_telefon, t.status, t.ort, t.land);
  }

  // Züge
  const zuege = [
    { id: uuidv4(), zugnummer: 'ICE-001', name: 'ICE Hamburg-München', typ: 'ICE', betreiber: 'Deutsche Bahn', waggon_anzahl: 14, kapazitaet_kg: 500000, kapazitaet_teu: 0, max_geschwindigkeit: 300, startbahnhof: 'Hamburg Hbf', zielbahnhof: 'München Hbf', status: 'aktiv', is_shuttle: 0 },
    { id: uuidv4(), zugnummer: 'CARGO-042', name: 'Cargo Shuttle Duisburg-Hamburg', typ: 'Güterzug', betreiber: 'DB Cargo', waggon_anzahl: 40, kapazitaet_kg: 2400000, kapazitaet_teu: 120, max_geschwindigkeit: 120, startbahnhof: 'Duisburg Güterbahnhof', zielbahnhof: 'Hamburg Hafen', status: 'aktiv', is_shuttle: 1, shuttle_frequenz: 'täglich' },
    { id: uuidv4(), zugnummer: 'SHUTTLE-007', name: 'KV Shuttle München-Verona', typ: 'KV-Shuttle', betreiber: 'RAlpin AG', waggon_anzahl: 25, kapazitaet_kg: 1200000, kapazitaet_teu: 60, max_geschwindigkeit: 160, startbahnhof: 'München Riem', zielbahnhof: 'Verona QE', status: 'aktiv', is_shuttle: 1, shuttle_frequenz: '3x wöchentlich' },
  ];

  const insertZug = db.prepare(`INSERT INTO zuege (id,zugnummer,name,typ,betreiber,waggon_anzahl,kapazitaet_kg,kapazitaet_teu,max_geschwindigkeit,startbahnhof,zielbahnhof,status,is_shuttle,shuttle_frequenz) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  for (const z of zuege) {
    insertZug.run(z.id, z.zugnummer, z.name, z.typ, z.betreiber, z.waggon_anzahl, z.kapazitaet_kg, z.kapazitaet_teu, z.max_geschwindigkeit, z.startbahnhof, z.zielbahnhof, z.status, z.is_shuttle, z.shuttle_frequenz || null);
  }

  // Verträge
  const vertraege = [
    { id: uuidv4(), vertragsnummer: 'VTG-2024-001', titel: 'Jahresvertrag Stückgut DE', typ: 'Rahmenvertrag', partner_name: 'BMW AG', partner_typ: 'Versender', startdatum: '2024-01-01', enddatum: '2024-12-31', wert: 850000, status: 'aktiv', transport_modus: 'Straße' },
    { id: uuidv4(), vertragsnummer: 'VTG-2024-002', titel: 'KV-Transport DE-IT', typ: 'Einzelvertrag', partner_name: 'Bosch GmbH', partner_typ: 'Versender', startdatum: '2024-03-01', enddatum: '2024-09-30', wert: 320000, status: 'aktiv', transport_modus: 'Intermodal' },
    { id: uuidv4(), vertragsnummer: 'VTG-2024-003', titel: 'Shuttle-Vertrag Hafen Hamburg', typ: 'Rahmenvertrag', partner_name: 'HHLA AG', partner_typ: 'Verlader', startdatum: '2024-01-01', enddatum: '2025-12-31', wert: 1200000, status: 'aktiv', transport_modus: 'Schiene' },
  ];

  const insertVertrag = db.prepare(`INSERT INTO vertraege (id,vertragsnummer,titel,typ,partner_name,partner_typ,startdatum,enddatum,wert,status,transport_modus) VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  for (const v of vertraege) {
    insertVertrag.run(v.id, v.vertragsnummer, v.titel, v.typ, v.partner_name, v.partner_typ, v.startdatum, v.enddatum, v.wert, v.status, v.transport_modus);
  }

  // Servicekatalog
  const services = [
    { id: uuidv4(), service_nr: 'SVC-001', name: 'Standardtransport Straße', kategorie: 'Straßentransport', beschreibung: 'Standardmäßiger LKW-Transport innerhalb Deutschlands', transport_modus: 'Straße', basispreis: 1.20, einheit: 'pro km', verfuegbar: 1 },
    { id: uuidv4(), service_nr: 'SVC-002', name: 'KV Shuttle-Service', kategorie: 'Kombinierto Verkehr', beschreibung: 'Kombinierter Verkehr mit Vor- und Nachlauf per LKW', transport_modus: 'Intermodal', basispreis: 850, einheit: 'pro TEU', verfuegbar: 1 },
    { id: uuidv4(), service_nr: 'SVC-003', name: 'Express-Frachtservice', kategorie: 'Expressleistungen', beschreibung: '24h Liefergarantie innerhalb der EU', transport_modus: 'Straße', basispreis: 2.50, einheit: 'pro km', verfuegbar: 1 },
    { id: uuidv4(), service_nr: 'SVC-004', name: 'Kühlkettentransport', kategorie: 'Sondertransporte', beschreibung: 'Temperaturgeführter Transport 2-8°C', transport_modus: 'Straße', basispreis: 1.80, einheit: 'pro km', verfuegbar: 1 },
    { id: uuidv4(), service_nr: 'SVC-005', name: 'Ganzzug-Charter', kategorie: 'Schienentransport', beschreibung: 'Exklusiver Güterzug auf Anfrage', transport_modus: 'Schiene', basispreis: 15000, einheit: 'pro Zug', verfuegbar: 1 },
  ];

  const insertService = db.prepare(`INSERT INTO servicekatalog (id,service_nr,name,kategorie,beschreibung,transport_modus,basispreis,einheit,verfuegbar) VALUES (?,?,?,?,?,?,?,?,?)`);
  for (const s of services) {
    insertService.run(s.id, s.service_nr, s.name, s.kategorie, s.beschreibung, s.transport_modus, s.basispreis, s.einheit, s.verfuegbar);
  }

  // Routen
  const routen = [
    { id: uuidv4(), name: 'Hamburg – München (Straße)', typ: 'Straße', startpunkt: 'Hamburg', start_lat: 53.5753, start_lng: 10.0153, zielpunkt: 'München', ziel_lat: 48.1351, ziel_lng: 11.5820, distanz_km: 778, dauer_std: 7.5, transport_modus: 'Straße', is_intermodal: 0, segmente: '[]', status: 'aktiv' },
    { id: uuidv4(), name: 'Duisburg – Verona (Intermodal)', typ: 'Intermodal', startpunkt: 'Duisburg', start_lat: 51.4344, start_lng: 6.7623, zielpunkt: 'Verona', ziel_lat: 45.4384, ziel_lng: 10.9916, distanz_km: 1050, dauer_std: 18, transport_modus: 'Intermodal', is_intermodal: 1, segmente: JSON.stringify([{von:'Duisburg',nach:'Basel',modus:'Straße',km:350},{von:'Basel',nach:'Domodossola',modus:'Schiene',km:520},{von:'Domodossola',nach:'Verona',modus:'Schiene',km:180}]), status: 'aktiv' },
    { id: uuidv4(), name: 'München – Verona (KV-Shuttle)', typ: 'Shuttle', startpunkt: 'München', start_lat: 48.1351, start_lng: 11.5820, zielpunkt: 'Verona', ziel_lat: 45.4384, ziel_lng: 10.9916, distanz_km: 480, dauer_std: 8, transport_modus: 'Schiene', is_intermodal: 0, segmente: '[]', status: 'aktiv' },
  ];

  const insertRoute = db.prepare(`INSERT INTO routen (id,name,typ,startpunkt,start_lat,start_lng,zielpunkt,ziel_lat,ziel_lng,distanz_km,dauer_std,transport_modus,is_intermodal,segmente,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  for (const r of routen) {
    insertRoute.run(r.id, r.name, r.typ, r.startpunkt, r.start_lat, r.start_lng, r.zielpunkt, r.ziel_lat, r.ziel_lng, r.distanz_km, r.dauer_std, r.transport_modus, r.is_intermodal, r.segmente, r.status);
  }

  // Shuttles
  const shuttles = [
    { id: uuidv4(), name: 'HUPAC Shuttle DE-IT', zug_id: null, start_bahnhof: 'Duisburg Duwag', start_lat: 51.4344, start_lng: 6.7623, ziel_bahnhof: 'Verona QE', ziel_lat: 45.4384, ziel_lng: 10.9916, frequenz: 'täglich', abfahrtszeiten: JSON.stringify(['08:00','14:00','20:00']), kapazitaet_teu: 82, auslastung_prozent: 78, preis_pro_teu: 920, status: 'aktiv' },
    { id: uuidv4(), name: 'Hafen-Shuttle Hamburg', zug_id: null, start_bahnhof: 'Duisburg Güterbahnhof', start_lat: 51.4344, start_lng: 6.7623, ziel_bahnhof: 'Hamburg Hafen', ziel_lat: 53.5345, ziel_lng: 9.9950, frequenz: 'täglich', abfahrtszeiten: JSON.stringify(['06:00','18:00']), kapazitaet_teu: 120, auslastung_prozent: 91, preis_pro_teu: 450, status: 'aktiv' },
  ];

  const insertShuttle = db.prepare(`INSERT INTO shuttles (id,name,start_bahnhof,start_lat,start_lng,ziel_bahnhof,ziel_lat,ziel_lng,frequenz,abfahrtszeiten,kapazitaet_teu,auslastung_prozent,preis_pro_teu,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  for (const s of shuttles) {
    insertShuttle.run(s.id, s.name, s.start_bahnhof, s.start_lat, s.start_lng, s.ziel_bahnhof, s.ziel_lat, s.ziel_lng, s.frequenz, s.abfahrtszeiten, s.kapazitaet_teu, s.auslastung_prozent, s.preis_pro_teu, s.status);
  }
}

function seedActiveTrainOperations() {
  const existing = db.prepare('SELECT COUNT(*) as count FROM active_train_operations').get();
  if (existing.count > 0) return;

  const { v4: uuidv4 } = require('uuid');
  const operations = [
    {
      id: uuidv4(),
      zugnummer: 'CARGO-042',
      name: 'Cargo Shuttle Duisburg-Hamburg',
      operator: 'DB Cargo',
      current_location: 'Bremen-Grolland',
      next_stop: 'Hamburg Hafen',
      destination: 'Hamburg Hafen',
      status: 'on_time',
      progress_percent: 82,
      eta: '14:40',
      delay_minutes: 0,
      cargo: 'Container, Automotive',
      itinerary: JSON.stringify(['Duisburg Gbf', 'Bremen-Grolland', 'Hamburg Hafen']),
      updated_at: 'vor 3 Min.',
    },
    {
      id: uuidv4(),
      zugnummer: 'SHUTTLE-007',
      name: 'KV Shuttle München-Verona',
      operator: 'RAlpin AG',
      current_location: 'Brenner Pass',
      next_stop: 'Trento Interporto',
      destination: 'Verona QE',
      status: 'delayed',
      progress_percent: 64,
      eta: '18:25',
      delay_minutes: 14,
      cargo: 'Wechselbrücken, Trailer',
      itinerary: JSON.stringify(['München Riem', 'Brenner Pass', 'Trento Interporto', 'Verona QE']),
      updated_at: 'vor 5 Min.',
    },
    {
      id: uuidv4(),
      zugnummer: 'INT-118',
      name: 'Rhine-Alpine Intermodal',
      operator: 'HUPAC',
      current_location: 'Basel Bad Rbf',
      next_stop: 'Chiasso Smistamento',
      destination: 'Milano Smistamento',
      status: 'boarding',
      progress_percent: 46,
      eta: '21:10',
      delay_minutes: 0,
      cargo: 'TEU 64, Gefahrgut geprüft',
      itinerary: JSON.stringify(['Rotterdam Maasvlakte', 'Köln Eifeltor', 'Basel Bad Rbf', 'Chiasso', 'Milano']),
      updated_at: 'vor 2 Min.',
    },
    {
      id: uuidv4(),
      zugnummer: 'PORT-315',
      name: 'Hafen Shuttle Northbound',
      operator: 'HHLA Intermodal',
      current_location: 'Uelzen',
      next_stop: 'Maschen Rbf',
      destination: 'Hamburg Waltershof',
      status: 'on_time',
      progress_percent: 71,
      eta: '16:05',
      delay_minutes: 0,
      cargo: 'Hafencontainer',
      itinerary: JSON.stringify(['Nürnberg Hafen', 'Lehrte', 'Uelzen', 'Maschen Rbf', 'Hamburg Waltershof']),
      updated_at: 'vor 1 Min.',
    },
  ];

  const insertOperation = db.prepare(`
    INSERT INTO active_train_operations (
      id, zugnummer, name, operator, current_location, next_stop, destination,
      status, progress_percent, eta, delay_minutes, cargo, itinerary, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const op of operations) {
    insertOperation.run(
      op.id,
      op.zugnummer,
      op.name,
      op.operator,
      op.current_location,
      op.next_stop,
      op.destination,
      op.status,
      op.progress_percent,
      op.eta,
      op.delay_minutes,
      op.cargo,
      op.itinerary,
      op.updated_at
    );
  }
}

initDB();

module.exports = db;
