import { Component, Suspense, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Canvas } from '@react-three/fiber';
import { Bounds, Clone, Environment, Grid, Html, Lightformer, OrbitControls, useGLTF } from '@react-three/drei';
import { Box3, Vector3 } from 'three';

const LOCO_URL = '/models/locohaupt.glb';
const WAGON_URL = '/models/wagon.glb';
const CONTAINER_URL = '/models/contanier.glb';
const LOCO_SCALE = 1.35; // Lokomotive etwas größer als die Waggons
const CONTAINER_DECK = -0.15; // Höhe des Containers relativ zur Waggon-Oberkante (negativ = tiefer)

useGLTF.preload(LOCO_URL);
useGLTF.preload(WAGON_URL);
useGLTF.preload(CONTAINER_URL);

// Stammdaten je Waggon-Bauart – Grundlage für die Wagenliste.
const WAGON_TYPES = [
  { type: 'Sgnss', name: 'Containertragwagen', goods: 'Container 40ft', net: 24.5, tara: 19.5, cap: 50.5, axles: 4, length: 19.9, hazard: '–' },
  { type: 'Rils', name: 'Schiebewandwagen', goods: 'Stahlcoils', net: 54.0, tara: 25.6, cap: 64.4, axles: 4, length: 12.0, hazard: '–' },
  { type: 'Eanos', name: 'Hochbordwagen', goods: 'Schnittholz', net: 28.0, tara: 24.2, cap: 55.8, axles: 4, length: 15.7, hazard: '–' },
  { type: 'Zacns', name: 'Kesselwagen', goods: 'Mineralöl', net: 56.0, tara: 24.0, cap: 56.0, axles: 4, length: 15.7, hazard: 'RID 3' },
  { type: 'Habbiins', name: 'Schiebewandwagen', goods: 'Maschinenteile', net: 22.0, tara: 26.0, cap: 54.0, axles: 4, length: 21.7, hazard: '–' },
  { type: 'Laaers', name: 'Autotransportwagen', goods: 'PKW (Neufahrzeuge)', net: 18.0, tara: 28.5, cap: 21.5, axles: 8, length: 31.0, hazard: '–' },
  { type: 'Tadns', name: 'Selbstentladewagen', goods: 'Getreide', net: 60.0, tara: 22.0, cap: 68.0, axles: 4, length: 14.4, hazard: '–' },
  { type: 'Falns', name: 'Schüttgutwagen', goods: 'Steinkohle', net: 63.0, tara: 26.0, cap: 64.0, axles: 4, length: 14.0, hazard: '–' },
];

const DESTINATIONS = [
  'Hamburg Hafen', 'Nürnberg Rbf', 'München Nord', 'Basel SBB Cargo',
  'Duisburg Logport', 'Hannover Lgr', 'Mannheim Rbf', 'Köln Eifeltor',
];
const STATUSES = [
  { label: 'Beladen', tone: 'rail' },
  { label: 'Beladen', tone: 'rail' },
  { label: 'In Beladung', tone: 'warning' },
  { label: 'Leer', tone: 'road' },
];

// Auswahllisten für den Zug-anlegen-Dialog (TMS-Stammdaten).
const TRAIN_TYPES = ['Containerzug', 'Ganzzug', 'Einzelwagenverkehr', 'Intermodal / KV', 'Shuttle-Zug', 'Schwerlastzug'];
const OPERATORS = ['DB Cargo', 'SBB Cargo International', 'EuroShuttle', 'Kraftlogistik Rhein', 'PortLink', 'Rail Cargo Group'];
const LOCO_CLASSES = ['BR 193 (Vectron)', 'BR 187 (TRAXX)', 'BR 152', 'BR 185', 'BR 189', 'EU46 (Dual)'];
const CARGO_KINDS = ['Container', 'Wechselbrücken', 'Stahl / Coils', 'Schüttgut', 'Mineralöl (RID)', 'Automobile', 'Holz / Papier', 'Mischladung'];
const PRIORITIES = ['Niedrig', 'Normal', 'Hoch', 'Express'];
const WEEKDAY_PATTERNS = ['Mo–Fr', 'Mo–Sa', 'Täglich', 'Mo, Mi, Fr', 'Nur Sonntag', 'Einzelfahrt'];
const STATIONS = [
  'Hamburg Hafen', 'Hannover Lgr', 'Nürnberg Rbf', 'München Nord', 'Basel SBB Cargo',
  'Duisburg Logport', 'Köln Eifeltor', 'Mannheim Rbf', 'Bremen GVZ', 'Rotterdam Maasvlakte',
];

// Reedereien / Container-Betreiber für die Beschriftung über dem Container.
const SHIPPING_LINES = ['Maersk', 'MSC', 'Hapag-Lloyd', 'CMA CGM', 'COSCO', 'Evergreen', 'ONE', 'Hamburg Süd', 'DB Cargo'];

// Deterministische Wagendaten anhand der Position in der Komposition.
function wagonInfo(index) {
  const type = WAGON_TYPES[index % WAGON_TYPES.length];
  const status = STATUSES[index % STATUSES.length];
  const net = status.label === 'Leer' ? 0 : type.net;
  const gross = +(net + type.tara).toFixed(1);
  const load = status.label === 'Leer' ? 0 : Math.round((net / type.cap) * 100);
  return {
    number: `WG-${318450 + index * 173}`,
    type: type.type,
    name: type.name,
    goods: status.label === 'Leer' ? '— leer —' : type.goods,
    net,
    tara: type.tara,
    gross,
    cap: type.cap,
    load,
    axles: type.axles,
    length: type.length,
    hazard: type.hazard,
    destination: DESTINATIONS[(index * 3) % DESTINATIONS.length],
    status,
  };
}

// Maße eines Modells inkl. Unterkante (für die Ausrichtung auf den Boden).
function useModelSize(scene) {
  return useMemo(() => {
    const box = new Box3().setFromObject(scene);
    const size = new Vector3();
    box.getSize(size);
    return { length: size.x || 1, height: size.y || 1, depth: size.z || 1, minY: box.min.y };
  }, [scene]);
}

function TrainModel({ wagons }) {
  const loco = useGLTF(LOCO_URL);
  const wagon = useGLTF(WAGON_URL);
  const container = useGLTF(CONTAINER_URL);
  const locoSize = useModelSize(loco.scene);
  const wagonSize = useModelSize(wagon.scene);
  const containerSize = useModelSize(container.scene);

  const locoLength = locoSize.length * LOCO_SCALE;
  // Sehr kleiner Spalt, damit die Fahrzeuge wie gekuppelt wirken.
  const gap = Math.max(locoLength, wagonSize.length) * 0.01;
  const deckY = wagonSize.height + CONTAINER_DECK; // Oberkante des Waggons

  // Container auf ~72 % der Waggonlänge skalieren – passt auf den Waggon, wirkt aber nicht winzig.
  const containerScale = Math.min(1, (wagonSize.length * 0.72) / containerSize.length);
  const containerLen = containerSize.length * containerScale;

  // Fahrzeuge von vorn (x = 0) nach hinten (negatives x) aneinanderreihen,
  // Container auf den jeweiligen Waggon verteilen, dann alles zentrieren.
  const { vehicles, containers } = useMemo(() => {
    const vlist = [];
    const clist = [];
    let cursor = 0;
    vlist.push({ key: 'loco', isLoco: true, x: cursor - locoLength / 2 });
    cursor -= locoLength + gap;

    wagons.forEach((w) => {
      const cx = cursor - wagonSize.length / 2;
      vlist.push({ key: `wagon-${w.id}`, isLoco: false, x: cx });

      const n = w.containers.length;
      const usable = Math.max(wagonSize.length - containerLen, 0);
      w.containers.forEach((c, ci) => {
        const localX = n <= 1 ? 0 : -usable / 2 + (ci / (n - 1)) * usable;
        clist.push({ key: `cont-${w.id}-${c.id}`, x: cx + localX, company: c.company });
      });

      cursor -= wagonSize.length + gap;
    });

    const totalLength = -cursor - gap;
    const offset = totalLength / 2; // Zug mittig um den Ursprung ausrichten
    return {
      vehicles: vlist.map((v) => ({ ...v, x: v.x + offset })),
      containers: clist.map((c) => ({ ...c, x: c.x + offset })),
    };
  }, [wagons, locoLength, wagonSize.length, containerLen, gap]);

  return (
    <group>
      {vehicles.map((item) => {
        const scale = item.isLoco ? LOCO_SCALE : 1;
        const minY = item.isLoco ? locoSize.minY : wagonSize.minY;
        return (
          <Clone
            key={item.key}
            object={item.isLoco ? loco.scene : wagon.scene}
            position={[item.x, -minY * scale, 0]}
            rotation={item.isLoco ? [0, Math.PI, 0] : [0, 0, 0]}
            scale={scale}
          />
        );
      })}
      {containers.map((c) => (
        <Clone
          key={c.key}
          object={container.scene}
          position={[c.x, deckY - containerSize.minY * containerScale, 0]}
          scale={containerScale}
        />
      ))}
    </group>
  );
}

// Verhindert, dass ein Fehler in der 3D-Szene die ganze Seite (inkl. Dialog) lahmlegt.
class CanvasErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    // eslint-disable-next-line no-console
    console.error('3D-Vorschau-Fehler:', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function StageFallback() {
  return (
    <Html center>
      <div className="builder-loading">
        <span className="builder-spinner" aria-hidden="true" />
        3D-Modelle werden geladen…
      </div>
    </Html>
  );
}

const EMPTY_FORM = {
  number: '', name: '', trainType: TRAIN_TYPES[0], priority: 'Normal',
  operator: OPERATORS[0], loco: LOCO_CLASSES[0], serviceDays: 'Mo–Fr',
  origin: '', destination: '', departure: '', arrival: '', path: '',
  wagonCount: '', weight: '', length: '', maxSpeed: '100',
  cargo: CARGO_KINDS[0], hazard: 'Nein', dispatcher: '', notes: '',
};

export default function ZugErstellen() {
  const [wagons, setWagons] = useState([{ id: 0, containers: [] }, { id: 1, containers: [] }]);
  const nextWagonId = useRef(2);
  const nextContainerId = useRef(0);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const field = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const addWagon = () => {
    setWagons((current) => [...current, { id: nextWagonId.current++, containers: [] }]);
  };
  const removeWagon = (id) => {
    setWagons((current) => current.filter((item) => item.id !== id));
  };
  const reset = () => {
    setWagons([]);
  };

  const addContainer = (wagonId) => {
    setWagons((current) => current.map((w) => {
      if (w.id !== wagonId) return w;
      const id = nextContainerId.current++;
      return { ...w, containers: [...w.containers, { id, weight: '', company: SHIPPING_LINES[id % SHIPPING_LINES.length] }] };
    }));
  };
  const removeContainer = (wagonId, containerId) => {
    setWagons((current) => current.map((w) => (
      w.id === wagonId ? { ...w, containers: w.containers.filter((c) => c.id !== containerId) } : w
    )));
  };
  const updateContainer = (wagonId, containerId, patch) => {
    setWagons((current) => current.map((w) => (
      w.id === wagonId
        ? { ...w, containers: w.containers.map((c) => (c.id === containerId ? { ...c, ...patch } : c)) }
        : w
    )));
  };

  const rows = wagons.map((wagon, index) => {
    const base = wagonInfo(index);
    const hasContainers = wagon.containers.length > 0;
    const containerWeight = wagon.containers.reduce((sum, c) => sum + (parseFloat(c.weight) || 0), 0);
    const net = hasContainers ? containerWeight : base.net;
    const gross = +(net + base.tara).toFixed(1);
    const load = base.cap ? Math.round((net / base.cap) * 100) : 0;
    return {
      ...base,
      id: wagon.id,
      containerCount: wagon.containers.length,
      goods: hasContainers ? `${wagon.containers.length}× Container` : base.goods,
      net,
      gross,
      load,
      status: hasContainers ? { label: 'Beladen', tone: 'rail' } : base.status,
    };
  });
  const totals = rows.reduce(
    (acc, row) => ({
      net: acc.net + row.net,
      tara: acc.tara + row.tara,
      gross: acc.gross + row.gross,
      length: acc.length + row.length,
      axles: acc.axles + row.axles,
      containers: acc.containers + row.containerCount,
    }),
    { net: 0, tara: 0, gross: 0, length: 0, axles: 0, containers: 0 },
  );

  const openForm = () => {
    setError(null);
    setForm((current) => ({
      ...current,
      loco: current.loco || LOCO_CLASSES[0],
      wagonCount: String(wagons.length),
      weight: totals.gross ? totals.gross.toFixed(1) : '',
      length: totals.length ? totals.length.toFixed(1) : '',
    }));
    setShowForm(true);
  };

  const submitForm = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const isShuttle = /shuttle/i.test(form.trainType);
    const payload = {
      zugnummer: form.number,
      name: form.name || form.number,
      typ: form.trainType,
      betreiber: form.operator,
      waggon_anzahl: form.wagonCount ? Number(form.wagonCount) : null,
      kapazitaet_kg: form.weight ? Math.round(Number(form.weight) * 1000) : null,
      max_geschwindigkeit: form.maxSpeed ? Number(form.maxSpeed) : null,
      startbahnhof: form.origin,
      zielbahnhof: form.destination,
      is_shuttle: isShuttle,
      shuttle_frequenz: isShuttle ? form.serviceDays : '',
      notizen: [
        form.notes,
        form.loco && `Triebfahrzeug: ${form.loco}`,
        form.cargo && `Ladung: ${form.cargo}`,
        form.hazard === 'Ja' && 'Gefahrgut (RID)',
        form.path && `Trasse: ${form.path}`,
        form.priority && `Priorität: ${form.priority}`,
        form.length && `Zuglänge: ${form.length} m`,
      ].filter(Boolean).join(' · '),
    };

    try {
      await axios.post('/api/zuege', payload);
      setNotice({
        number: form.number || 'Neuer Zug',
        origin: form.origin,
        destination: form.destination,
        wagonCount: form.wagonCount,
      });
      setShowForm(false);
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(err.response?.data?.fehler || 'Speichern fehlgeschlagen – läuft das Backend (Port 3001)?');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="builder-page">
      <div className="page-header">
        <div>
          <h1>Zug erstellen</h1>
          <p>Lokomotive und Waggons zu einer Zugkomposition zusammenstellen</p>
        </div>
        <div className="planboard-actions">
          <button className="btn btn-secondary btn-sm" type="button" onClick={reset}>
            <i className="bi bi-arrow-counterclockwise" aria-hidden="true" /> Zurücksetzen
          </button>
          <button className="btn btn-primary btn-sm" type="button" onClick={openForm}>
            <i className="bi bi-train-front" aria-hidden="true" /> Zug anlegen
          </button>
        </div>
      </div>

      {notice && (
        <div className="alert alert-success builder-notice">
          <i className="bi bi-check-circle-fill" aria-hidden="true" />
          <span>
            Zug <strong>{notice.number}</strong> wurde angelegt
            {notice.origin && notice.destination ? ` · ${notice.origin} → ${notice.destination}` : ''}
            {notice.wagonCount ? ` · ${notice.wagonCount} Waggons` : ''}.{' '}
            <Link to="/zuege">In der Zugliste öffnen</Link>
          </span>
          <button type="button" aria-label="Hinweis schließen" onClick={() => setNotice(null)}>
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="builder-grid">
        <div className="builder-stage">
          <CanvasErrorBoundary
            fallback={(
              <div className="builder-stage-error">
                <i className="bi bi-badge-3d" aria-hidden="true" />
                <span>3D-Vorschau konnte nicht geladen werden.</span>
                <small>Zusammenstellung und „Zug anlegen“ funktionieren weiterhin.</small>
              </div>
            )}
          >
            <Canvas
              shadows
              dpr={[1, 1.75]}
              camera={{ position: [9, 5, 13], fov: 42 }}
              gl={{ toneMappingExposure: 1.35 }}
            >
              <color attach="background" args={['#eef2f6']} />
              <hemisphereLight args={['#ffffff', '#cdd6e0', 1.1]} />
              <ambientLight intensity={0.8} />
              <directionalLight position={[12, 14, 8]} intensity={2.2} castShadow />
              <directionalLight position={[-10, 8, -6]} intensity={1.0} />

              <Suspense fallback={<StageFallback />}>
                {/* Lokale, prozedurale Umgebung (kein CDN-Download) für Reflexionen/Helligkeit. */}
                <Environment resolution={256} frames={1}>
                  <Lightformer intensity={2.4} position={[0, 6, -3]} scale={[12, 12, 1]} color="#ffffff" />
                  <Lightformer intensity={1.4} position={[6, 4, 3]} scale={[8, 8, 1]} color="#eef3f8" />
                  <Lightformer intensity={1.2} position={[-6, 4, 3]} scale={[8, 8, 1]} color="#eef3f8" />
                </Environment>
                <Bounds fit clip observe margin={1.25}>
                  <TrainModel wagons={wagons} />
                </Bounds>
              </Suspense>

              <Grid
                args={[60, 60]}
                cellSize={1}
                cellThickness={0.6}
                cellColor="#cfd8e3"
                sectionSize={5}
                sectionThickness={1}
                sectionColor="#9fb0c2"
                fadeDistance={55}
                fadeStrength={1.2}
                infiniteGrid
                position={[0, -0.01, 0]}
              />
              <OrbitControls makeDefault enableDamping minDistance={3} maxDistance={120} />
            </Canvas>
          </CanvasErrorBoundary>
          <div className="builder-stage-hint">
            <i className="bi bi-mouse" aria-hidden="true" /> Ziehen zum Drehen · Scrollen zum Zoomen
          </div>
        </div>

        <aside className="builder-panel">
          <div className="builder-panel-head">
            <strong>Zusammenstellung</strong>
            <span>{wagons.length + 1} Einheiten · 1 Lok + {wagons.length} Waggons</span>
          </div>

          <ul className="builder-unit-list">
            <li className="builder-unit locked">
              <span className="builder-unit-icon"><i className="bi bi-train-front" aria-hidden="true" /></span>
              <div className="builder-unit-text">
                <strong>Lokomotive</strong>
                <span>Zugkopf · fest</span>
              </div>
              <i className="bi bi-lock" aria-hidden="true" />
            </li>

            {wagons.map((wagon, index) => (
              <li key={wagon.id} className="builder-unit-block">
                <div className="builder-unit">
                  <span className="builder-unit-icon wagon"><i className="bi bi-box-seam" aria-hidden="true" /></span>
                  <div className="builder-unit-text">
                    <strong>Waggon {index + 1}</strong>
                    <span>{wagon.containers.length > 0 ? `${wagon.containers.length} Container` : `Position ${index + 2}`}</span>
                  </div>
                  <button
                    type="button"
                    className="builder-unit-remove"
                    aria-label={`Waggon ${index + 1} entfernen`}
                    onClick={() => removeWagon(wagon.id)}
                  >
                    <i className="bi bi-x-lg" aria-hidden="true" />
                  </button>
                </div>

                <div className="builder-containers">
                  {wagon.containers.map((c, ci) => (
                    <div key={c.id} className="builder-container-row">
                      <span className="builder-container-icon"><i className="bi bi-box" aria-hidden="true" /></span>
                      <select
                        className="builder-container-company"
                        value={c.company}
                        onChange={(event) => updateContainer(wagon.id, c.id, { company: event.target.value })}
                        aria-label={`Reederei Container ${ci + 1}`}
                      >
                        {SHIPPING_LINES.map((line) => <option key={line}>{line}</option>)}
                      </select>
                      <div className="builder-weight">
                        <input
                          type="number"
                          min="0"
                          step="0.1"
                          value={c.weight}
                          onChange={(event) => updateContainer(wagon.id, c.id, { weight: event.target.value })}
                          placeholder="0"
                          aria-label={`Gewicht Container ${ci + 1} (t)`}
                        />
                        <span>t</span>
                      </div>
                      <button
                        type="button"
                        className="builder-unit-remove"
                        aria-label={`Container ${ci + 1} entfernen`}
                        onClick={() => removeContainer(wagon.id, c.id)}
                      >
                        <i className="bi bi-x-lg" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                  <button type="button" className="builder-container-add" onClick={() => addContainer(wagon.id)}>
                    <i className="bi bi-plus-lg" aria-hidden="true" /> Container hinzufügen
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <button className="btn btn-primary builder-add" type="button" onClick={addWagon}>
            <i className="bi bi-plus-lg" aria-hidden="true" /> Waggon hinzufügen
          </button>

          {wagons.length > 0 && (
            <button className="btn btn-secondary builder-add" type="button" onClick={() => removeWagon(wagons[wagons.length - 1].id)}>
              <i className="bi bi-dash-lg" aria-hidden="true" /> Letzten Waggon entfernen
            </button>
          )}
        </aside>
      </div>

      <div className="builder-table-card">
        <div className="builder-table-head">
          <div>
            <strong>Wagenliste</strong>
            <span>
              {wagons.length} Waggons · {totals.containers} Container · Nettolast {totals.net.toFixed(1)} t ·
              Gesamtgewicht {(totals.gross).toFixed(1)} t · Zuglänge {totals.length.toFixed(1)} m · {totals.axles} Achsen
            </span>
          </div>
          <span className="builder-table-hint">
            <i className="bi bi-arrow-left-right" aria-hidden="true" /> horizontal scrollbar
          </span>
        </div>

        <div className="builder-table-scroll">
          <table className="builder-table">
            <thead>
              <tr>
                <th className="col-pos">Pos.</th>
                <th className="col-id">Waggon-Nr.</th>
                <th>Bauart</th>
                <th>Wagentyp</th>
                <th>Güterart</th>
                <th className="num">Container</th>
                <th>Gefahrgut</th>
                <th className="num">Netto (t)</th>
                <th className="num">Tara (t)</th>
                <th className="num">Brutto (t)</th>
                <th className="num">Max. Zuladung (t)</th>
                <th className="num">Auslastung</th>
                <th className="num">Achsen</th>
                <th className="num">Länge (m)</th>
                <th>Zielbahnhof</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td className="builder-table-empty" colSpan={16}>
                    Noch keine Waggons – über „Waggon hinzufügen“ ergänzen.
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr key={row.id}>
                    <td className="col-pos">{index + 1}</td>
                    <td className="col-id">{row.number}</td>
                    <td><span className="builder-tag">{row.type}</span></td>
                    <td>{row.name}</td>
                    <td>{row.goods}</td>
                    <td className="num">{row.containerCount > 0 ? row.containerCount : <span className="muted">–</span>}</td>
                    <td>{row.hazard === '–' ? <span className="muted">–</span> : <span className="builder-hazard">{row.hazard}</span>}</td>
                    <td className="num">{row.net.toFixed(1)}</td>
                    <td className="num">{row.tara.toFixed(1)}</td>
                    <td className="num strong">{row.gross.toFixed(1)}</td>
                    <td className="num">{row.cap.toFixed(1)}</td>
                    <td className="num">
                      <div className="builder-load">
                        <span className="builder-load-bar"><span style={{ width: `${row.load}%` }} /></span>
                        {row.load}%
                      </div>
                    </td>
                    <td className="num">{row.axles}</td>
                    <td className="num">{row.length.toFixed(1)}</td>
                    <td>{row.destination}</td>
                    <td><span className={`builder-status plan-${row.status.tone}`}>{row.status.label}</span></td>
                  </tr>
                ))
              )}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <tr>
                  <td className="col-pos" colSpan={5}>Summe ({wagons.length} Waggons)</td>
                  <td className="num">{totals.containers}</td>
                  <td />
                  <td className="num">{totals.net.toFixed(1)}</td>
                  <td className="num">{totals.tara.toFixed(1)}</td>
                  <td className="num strong">{totals.gross.toFixed(1)}</td>
                  <td className="num" />
                  <td className="num" />
                  <td className="num">{totals.axles}</td>
                  <td className="num">{totals.length.toFixed(1)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <form className="modal modal-lg" onClick={(event) => event.stopPropagation()} onSubmit={submitForm}>
            <div className="modal-header">
              <div className="modal-title">
                <i className="bi bi-train-front" aria-hidden="true" /> Neuen Zug anlegen
              </div>
              <button type="button" className="modal-close" aria-label="Schließen" onClick={() => setShowForm(false)}>
                <i className="bi bi-x-lg" aria-hidden="true" />
              </button>
            </div>

            <div className="modal-body">
              <h4 className="form-section-title">Stammdaten</h4>
              <div className="form-grid form-grid-2">
                <div className="form-group">
                  <label>Zugnummer *</label>
                  <input value={form.number} onChange={field('number')} placeholder="z. B. CARGO-50412" required />
                </div>
                <div className="form-group">
                  <label>Bezeichnung</label>
                  <input value={form.name} onChange={field('name')} placeholder="z. B. Nordhafen-Shuttle" />
                </div>
                <div className="form-group">
                  <label>Zugart</label>
                  <select value={form.trainType} onChange={field('trainType')}>
                    {TRAIN_TYPES.map((option) => <option key={option}>{option}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Priorität</label>
                  <select value={form.priority} onChange={field('priority')}>
                    {PRIORITIES.map((option) => <option key={option}>{option}</option>)}
                  </select>
                </div>
              </div>

              <h4 className="form-section-title">Betrieb & Traktion</h4>
              <div className="form-grid form-grid-3">
                <div className="form-group">
                  <label>EVU / Betreiber</label>
                  <select value={form.operator} onChange={field('operator')}>
                    {OPERATORS.map((option) => <option key={option}>{option}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Triebfahrzeug</label>
                  <select value={form.loco} onChange={field('loco')}>
                    {LOCO_CLASSES.map((option) => <option key={option}>{option}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Verkehrstage</label>
                  <select value={form.serviceDays} onChange={field('serviceDays')}>
                    {WEEKDAY_PATTERNS.map((option) => <option key={option}>{option}</option>)}
                  </select>
                </div>
              </div>

              <h4 className="form-section-title">Relation & Fahrplan</h4>
              <div className="form-grid form-grid-2">
                <div className="form-group">
                  <label>Abfahrtsbahnhof *</label>
                  <input list="tms-stations" value={form.origin} onChange={field('origin')} placeholder="Startbahnhof" required />
                </div>
                <div className="form-group">
                  <label>Zielbahnhof *</label>
                  <input list="tms-stations" value={form.destination} onChange={field('destination')} placeholder="Zielbahnhof" required />
                </div>
                <div className="form-group">
                  <label>Abfahrt</label>
                  <input type="datetime-local" value={form.departure} onChange={field('departure')} />
                </div>
                <div className="form-group">
                  <label>Ankunft</label>
                  <input type="datetime-local" value={form.arrival} onChange={field('arrival')} />
                </div>
                <div className="form-group">
                  <label>Trassennummer</label>
                  <input value={form.path} onChange={field('path')} placeholder="z. B. 60123-2026" />
                </div>
                <div className="form-group">
                  <label>Ladungsart</label>
                  <select value={form.cargo} onChange={field('cargo')}>
                    {CARGO_KINDS.map((option) => <option key={option}>{option}</option>)}
                  </select>
                </div>
              </div>

              <h4 className="form-section-title">Last & Technik</h4>
              <div className="form-grid form-grid-3">
                <div className="form-group">
                  <label>Anzahl Waggons</label>
                  <input type="number" min="0" value={form.wagonCount} onChange={field('wagonCount')} />
                </div>
                <div className="form-group">
                  <label>Gesamtgewicht (t)</label>
                  <input type="number" min="0" step="0.1" value={form.weight} onChange={field('weight')} />
                </div>
                <div className="form-group">
                  <label>Zuglänge (m)</label>
                  <input type="number" min="0" step="0.1" value={form.length} onChange={field('length')} />
                </div>
                <div className="form-group">
                  <label>Höchstgeschwindigkeit (km/h)</label>
                  <input type="number" min="0" value={form.maxSpeed} onChange={field('maxSpeed')} />
                </div>
                <div className="form-group">
                  <label>Gefahrgut (RID)</label>
                  <select value={form.hazard} onChange={field('hazard')}>
                    <option>Nein</option>
                    <option>Ja</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Disponent</label>
                  <input value={form.dispatcher} onChange={field('dispatcher')} placeholder="Verantwortlich" />
                </div>
              </div>

              <h4 className="form-section-title">Hinweise</h4>
              <div className="form-grid">
                <div className="form-group">
                  <label>Notizen</label>
                  <textarea value={form.notes} onChange={field('notes')} placeholder="Besonderheiten, Zollhinweise, Rangierauftrag …" />
                </div>
              </div>

              <datalist id="tms-stations">
                {STATIONS.map((station) => <option key={station} value={station} />)}
              </datalist>
            </div>

            <div className="modal-footer">
              {error && (
                <span className="modal-error">
                  <i className="bi bi-exclamation-triangle-fill" aria-hidden="true" /> {error}
                </span>
              )}
              <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Abbrechen</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <i className={`bi ${saving ? 'bi-arrow-repeat spin' : 'bi-check-lg'}`} aria-hidden="true" />
                {saving ? ' Speichern…' : ' Zug erstellen'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
