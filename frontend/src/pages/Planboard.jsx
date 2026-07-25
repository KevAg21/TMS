import { useState } from 'react';

const operations = [
  {
    id: 'CARGO-042',
    type: 'Zug',
    icon: 'bi-train-front',
    operator: 'DB Cargo',
    route: 'Hamburg Hafen -> Hannover -> Nürnberg',
    cargo: 'Container',
    start: 8,
    duration: 30,
    progress: 58,
    status: 'Unterwegs',
    tone: 'rail',
    stops: [
      { name: 'Hamburg Hafen', time: '06:20', done: true },
      { name: 'Hannover', time: '09:40', done: true },
      { name: 'Nürnberg Rbf', time: '14:10', done: false },
    ],
  },
  {
    id: 'SHUTTLE-007',
    type: 'Zug',
    icon: 'bi-train-front',
    operator: 'EuroShuttle',
    route: 'Köln Eifeltor -> Mannheim -> Basel',
    cargo: 'Wechselbrücken',
    start: 24,
    duration: 34,
    progress: 36,
    status: '+14 Min.',
    tone: 'warning',
    stops: [
      { name: 'Köln Eifeltor', time: '09:05', done: true },
      { name: 'Mannheim', time: '12:25', done: false },
      { name: 'Basel SBB Cargo', time: '17:45', done: false },
    ],
  },
  {
    id: 'SPR-218',
    type: 'Sprinter',
    icon: 'bi-truck',
    operator: 'City Express',
    route: 'Terminal Duisburg -> Essen -> Dortmund',
    cargo: 'Eilgut',
    start: 12,
    duration: 20,
    progress: 72,
    status: 'Zustellung',
    tone: 'road',
    stops: [
      { name: 'Duisburg Terminal', time: '07:30', done: true },
      { name: 'Essen Nord', time: '08:45', done: true },
      { name: 'Dortmund Hub', time: '10:15', done: false },
    ],
  },
  {
    id: 'HGV-904',
    type: 'Schwerlast-LKW',
    icon: 'bi-truck-front',
    operator: 'Kraftlogistik Rhein',
    route: 'Bremen GVZ -> Kassel -> München',
    cargo: 'Maschinenteile',
    start: 34,
    duration: 42,
    progress: 44,
    status: 'Pause geplant',
    tone: 'heavy',
    stops: [
      { name: 'Bremen GVZ', time: '10:10', done: true },
      { name: 'Kassel Autohof', time: '14:30', done: false },
      { name: 'München Nord', time: '19:20', done: false },
    ],
  },
  {
    id: 'PORT-315',
    type: 'Sprinter',
    icon: 'bi-truck',
    operator: 'PortLink',
    route: 'Rotterdam -> Venlo -> Duisburg',
    cargo: 'Dokumente / Kleinteile',
    start: 44,
    duration: 26,
    progress: 18,
    status: 'Beladung',
    tone: 'road',
    stops: [
      { name: 'Rotterdam Maasvlakte', time: '12:40', done: true },
      { name: 'Venlo', time: '15:10', done: false },
      { name: 'Duisburg Logport', time: '18:00', done: false },
    ],
  },
];

function toneLabel(tone) {
  if (tone === 'rail') return 'Schiene';
  if (tone === 'road') return 'Sprinter';
  if (tone === 'heavy') return 'Schwerlast';
  return 'Abweichung';
}

const DAY_NAMES = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const MONTH_NAMES = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
];

const VIEW_MODES = [
  { key: 'day', label: 'Tag' },
  { key: 'week', label: 'Woche' },
  { key: 'month', label: 'Monat' },
];

// Tages-Zeitfenster der Disposition: 06:00–20:00.
const DAY_START_MIN = 6 * 60;
const DAY_END_MIN = 20 * 60;
const DAY_SPAN_MIN = DAY_END_MIN - DAY_START_MIN;

function toMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function dayFraction(minutes) {
  return (minutes - DAY_START_MIN) / DAY_SPAN_MIN;
}

// Position (in %) eines Balkens auf der Zeitachse, abhängig vom Zoom.
function barGeometry(view, startMin, endMin, ctx) {
  const fracStart = dayFraction(startMin);
  const fracWidth = dayFraction(endMin) - fracStart;

  if (view === 'week') {
    return {
      left: ((ctx.todayIndex + fracStart) / 7) * 100,
      width: Math.max((fracWidth / 7) * 100, 1.5),
    };
  }
  if (view === 'month') {
    const withinWeek = (ctx.todayIndex + fracStart) / 7;
    return {
      left: ((ctx.weekIndex + withinWeek) / ctx.weeks) * 100,
      width: Math.max((fracWidth / 7 / ctx.weeks) * 100, 1.2),
    };
  }
  return { left: fracStart * 100, width: fracWidth * 100 };
}

function startOfWeek(input) {
  const date = new Date(input);
  const offset = (date.getDay() + 6) % 7; // Montag = 0
  date.setDate(date.getDate() - offset);
  date.setHours(0, 0, 0, 0);
  return date;
}

// Liefert Spaltenbeschriftungen, Track-Breite und Zeitraum-Label für den gewählten Zoom.
function buildScale(view, offset) {
  const today = new Date();

  if (view === 'week') {
    const start = startOfWeek(today);
    start.setDate(start.getDate() + offset * 7);
    const slots = Array.from({ length: 7 }, (unused, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      return `${DAY_NAMES[day.getDay()]} ${day.getDate()}.`;
    });
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const period = `${start.getDate()}. ${MONTH_NAMES[start.getMonth()]} – ${end.getDate()}. ${MONTH_NAMES[end.getMonth()]} ${end.getFullYear()}`;
    return { slots, period, sub: 'Tagesraster', trackMin: 1280, trackCol: '1280px' };
  }

  if (view === 'month') {
    const month = new Date(today.getFullYear(), today.getMonth() + offset, 1);
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const weeks = Math.ceil(daysInMonth / 7);
    const slots = Array.from({ length: weeks }, (unused, index) => `Woche ${index + 1}`);
    const width = weeks * 360;
    return {
      slots,
      period: `${MONTH_NAMES[month.getMonth()]} ${month.getFullYear()}`,
      sub: 'Wochenraster',
      trackMin: width,
      trackCol: `${width}px`,
    };
  }

  const day = new Date(today);
  day.setDate(today.getDate() + offset);
  const slots = ['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00'];
  const period = `${DAY_NAMES[day.getDay()]}, ${day.getDate()}. ${MONTH_NAMES[day.getMonth()]} ${day.getFullYear()}`;
  return { slots, period, sub: 'Stundenraster · 06:00–20:00', trackMin: 720, trackCol: 'minmax(720px, 1fr)' };
}

export default function Planboard() {
  const [selectedId, setSelectedId] = useState(null);
  const [view, setView] = useState('day');
  const [offset, setOffset] = useState(0);
  const selected = operations.find((item) => item.id === selectedId) || null;

  const scale = buildScale(view, offset);
  const columnStyle = { gridTemplateColumns: `repeat(${scale.slots.length}, minmax(0, 1fr))` };

  const now = new Date();
  const geoContext = {
    todayIndex: (now.getDay() + 6) % 7, // Montag = 0
    weekIndex: Math.floor((now.getDate() - 1) / 7),
    weeks: scale.slots.length,
  };

  const changeView = (next) => {
    setView(next);
    setOffset(0);
  };

  return (
    <div className="planboard-page">
      <div className="page-header">
        <div>
          <h1>Planboard</h1>
          <p>Operative Bewegungen, Stopps und Routen im Tagesverlauf</p>
        </div>
        <div className="planboard-actions">
          <button className="btn btn-secondary btn-sm" type="button">
            <i className="bi bi-funnel" aria-hidden="true" /> Filter
          </button>
          <button className="btn btn-primary btn-sm" type="button">
            <i className="bi bi-plus-lg" aria-hidden="true" /> Auftrag
          </button>
        </div>
      </div>

      <div className="planboard-summary">
        {[
          { label: 'Aktiv', value: operations.length, icon: 'bi-broadcast-pin' },
          { label: 'Züge', value: operations.filter((item) => item.type === 'Zug').length, icon: 'bi-train-front' },
          { label: 'Straße', value: operations.filter((item) => item.type !== 'Zug').length, icon: 'bi-truck-front' },
          { label: 'Abweichungen', value: operations.filter((item) => item.tone === 'warning').length, icon: 'bi-exclamation-triangle' },
        ].map((item) => (
          <div key={item.label} className="planboard-stat">
            <i className={`bi ${item.icon}`} aria-hidden="true" />
            <span>{item.label}</span>
            <strong>{item.value}</strong>
          </div>
        ))}
      </div>

      <div className="planboard-card">
        <div className="planboard-toolbar">
          <div className="planboard-period">
            <div className="planboard-period-nav">
              <button type="button" aria-label="Zurück" onClick={() => setOffset((value) => value - 1)}>
                <i className="bi bi-chevron-left" aria-hidden="true" />
              </button>
              <button type="button" className="period-today" onClick={() => setOffset(0)}>Heute</button>
              <button type="button" aria-label="Weiter" onClick={() => setOffset((value) => value + 1)}>
                <i className="bi bi-chevron-right" aria-hidden="true" />
              </button>
            </div>
            <div className="planboard-period-text">
              <strong>{scale.period}</strong>
              <span>{scale.sub} · kombinierte Schiene und Straße</span>
            </div>
          </div>

          <div className="planboard-tools">
            <div className="planboard-zoom" role="group" aria-label="Zoomstufe">
              {VIEW_MODES.map((mode) => (
                <button
                  key={mode.key}
                  type="button"
                  className={view === mode.key ? 'active' : ''}
                  onClick={() => changeView(mode.key)}
                >
                  {mode.label}
                </button>
              ))}
            </div>
            <div className="planboard-legend">
              {['rail', 'road', 'heavy', 'warning'].map((tone) => (
                <span key={tone}><i className={`legend-dot plan-${tone}`} />{toneLabel(tone)}</span>
              ))}
            </div>
          </div>
        </div>

        <div className="gantt-board" style={{ '--track-min': `${scale.trackMin}px`, '--track-col': scale.trackCol }}>
          <div className="gantt-header">
            <div className="gantt-resource-heading">Ressource</div>
            <div className="gantt-timescale" style={columnStyle}>
              {scale.slots.map((slot) => <span key={slot}>{slot}</span>)}
            </div>
          </div>

          {operations.map((operation) => {
            const startMin = toMinutes(operation.stops[0].time);
            const endMin = toMinutes(operation.stops[operation.stops.length - 1].time);
            const bar = barGeometry(view, startMin, endMin, geoContext);
            const span = endMin - startMin;

            return (
            <div
              key={operation.id}
              className={`gantt-row${selectedId === operation.id ? ' selected' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => setSelectedId((current) => (current === operation.id ? null : operation.id))}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  setSelectedId((current) => (current === operation.id ? null : operation.id));
                }
              }}
            >
              <div className="gantt-resource">
                <span className={`operation-icon plan-${operation.tone}`}>
                  <i className={`bi ${operation.icon}`} aria-hidden="true" />
                </span>
                <div>
                  <div className="resource-title">
                    <strong>{operation.id}</strong>
                    <span>{operation.type}</span>
                  </div>
                  <div className="resource-sub">{operation.operator} · {operation.cargo}</div>
                </div>
              </div>

              <div className="gantt-track">
                <div className="gantt-grid-lines" style={columnStyle}>
                  {scale.slots.map((slot) => <span key={slot} />)}
                </div>
                <div
                  className={`gantt-bar plan-${operation.tone}`}
                  style={{ left: `${bar.left}%`, width: `${bar.width}%` }}
                  title={`${operation.id} · ${operation.stops[0].time}–${operation.stops[operation.stops.length - 1].time}`}
                >
                  <div className="gantt-bar-progress" style={{ width: `${operation.progress}%` }} />
                  <span>{operation.route}</span>
                  <strong>{operation.status}</strong>
                </div>
                {view === 'day' && (
                  <div className="route-stops" style={{ left: `${bar.left}%`, width: `${bar.width}%` }}>
                    {operation.stops.map((stop) => (
                      <div
                        key={`${operation.id}-${stop.name}`}
                        className={`route-stop${stop.done ? ' done' : ''}`}
                        style={{ left: `${span ? ((toMinutes(stop.time) - startMin) / span) * 100 : 0}%` }}
                      >
                        <i />
                        <span>{stop.time}</span>
                        <strong>{stop.name}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            );
          })}
        </div>
      </div>

      {selected ? (
        <div className="train-detail">
          <div className="train-detail-head">
            <span className={`operation-icon plan-${selected.tone}`}>
              <i className={`bi ${selected.icon}`} aria-hidden="true" />
            </span>
            <div className="train-detail-title">
              <div className="train-detail-id">
                <strong>{selected.id}</strong>
                <span className={`train-detail-badge plan-${selected.tone}`}>{toneLabel(selected.tone)}</span>
                <span className="train-detail-status">{selected.status}</span>
              </div>
              <div className="train-detail-route">{selected.route}</div>
            </div>
            <button
              className="train-detail-close"
              type="button"
              aria-label="Schließen"
              onClick={() => setSelectedId(null)}
            >
              <i className="bi bi-x-lg" aria-hidden="true" />
            </button>
          </div>

          <div className="train-detail-meta">
            {[
              { label: 'Betreiber', value: selected.operator },
              { label: 'Typ', value: selected.type },
              { label: 'Ladung', value: selected.cargo },
              { label: 'Fortschritt', value: `${selected.progress} %` },
            ].map((item) => (
              <div key={item.label} className="train-detail-meta-item">
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
          </div>

          <div className="train-detail-stops">
            <div className="train-detail-stops-label">Stopps</div>
            <ol>
              {selected.stops.map((stop) => (
                <li key={stop.name} className={stop.done ? 'done' : ''}>
                  <i />
                  <span className="stop-time">{stop.time}</span>
                  <span className="stop-name">{stop.name}</span>
                  <span className="stop-state">{stop.done ? 'Erreicht' : 'Geplant'}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      ) : (
        <div className="train-detail train-detail-empty">
          <i className="bi bi-hand-index-thumb" aria-hidden="true" />
          <span>Wähle eine Fahrt im Gantt-Diagramm, um Details anzuzeigen.</span>
        </div>
      )}
    </div>
  );
}
