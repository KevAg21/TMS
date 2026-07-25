import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';

const emptyStats = {
  transporteure: { gesamt: 0, aktiv: 0 },
  zuege: { gesamt: 0, aktiv: 0, shuttles: 0 },
  vertraege: { gesamt: 0, aktiv: 0, gesamtwert: 0 },
  routen: { gesamt: 0, intermodal: 0 },
  services: { gesamt: 0 },
  shuttles: { gesamt: 0, avg_auslastung: 0 },
  activeTrains: [],
};

const numberFormat = new Intl.NumberFormat('de-DE');
const currencyFormat = new Intl.NumberFormat('de-DE', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

function safePercent(value, total) {
  if (!total) return 0;
  return Math.max(0, Math.min(100, Math.round((value / total) * 100)));
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axios.get('/api/dashboard/statistiken');
      setStats({ ...emptyStats, ...res.data });
    } catch (err) {
      const status = err.response?.status;
      if (status === 401 || status === 403) {
        setError('Ihre Sitzung ist abgelaufen. Bitte melden Sie sich erneut an.');
      } else if (status >= 500) {
        setError('Dashboard-Daten konnten wegen eines Backend-Fehlers nicht geladen werden.');
      } else {
        setError('Dashboard-Daten konnten nicht geladen werden. Bitte prüfen Sie, ob das Backend läuft.');
      }
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const data = stats || emptyStats;

  const kpis = useMemo(() => ([
    {
      label: 'Transporteure',
      icon: 'bi-truck',
      value: numberFormat.format(data.transporteure.gesamt || 0),
      detail: `${numberFormat.format(data.transporteure.aktiv || 0)} aktiv`,
      meta: `${safePercent(data.transporteure.aktiv || 0, data.transporteure.gesamt || 0)}% aktiv`,
      tone: 'blue',
    },
    {
      label: 'Züge',
      icon: 'bi-train-front',
      value: numberFormat.format(data.zuege.gesamt || 0),
      detail: `${numberFormat.format(data.zuege.shuttles || 0)} Shuttle-Züge`,
      meta: `${numberFormat.format(data.zuege.aktiv || 0)} einsatzbereit`,
      tone: 'green',
    },
    {
      label: 'Verträge',
      icon: 'bi-file-earmark-text',
      value: numberFormat.format(data.vertraege.gesamt || 0),
      detail: `${numberFormat.format(data.vertraege.aktiv || 0)} aktiv`,
      meta: `${safePercent(data.vertraege.aktiv || 0, data.vertraege.gesamt || 0)}% aktiv`,
      tone: 'amber',
    },
    {
      label: 'Vertragswert',
      icon: 'bi-cash-stack',
      value: currencyFormat.format(data.vertraege.gesamtwert || 0),
      detail: 'Gesamtvolumen',
      meta: 'gebundener Wert',
      tone: 'slate',
    },
    {
      label: 'Routen',
      icon: 'bi-map',
      value: numberFormat.format(data.routen.gesamt || 0),
      detail: `${numberFormat.format(data.routen.intermodal || 0)} intermodal`,
      meta: `${safePercent(data.routen.intermodal || 0, data.routen.gesamt || 0)}% intermodal`,
      tone: 'cyan',
    },
    {
      label: 'Auslastung',
      icon: 'bi-activity',
      value: `${numberFormat.format(data.shuttles.avg_auslastung || 0)}%`,
      detail: `${numberFormat.format(data.shuttles.gesamt || 0)} aktive Shuttles`,
      meta: data.shuttles.avg_auslastung > 85 ? 'hohe Auslastung' : 'im Zielbereich',
      tone: data.shuttles.avg_auslastung > 85 ? 'red' : 'slate',
    },
  ]), [data]);

  const statusRows = [
    {
      label: 'Aktive Transporteure',
      value: data.transporteure.aktiv || 0,
      total: data.transporteure.gesamt || 0,
      percent: safePercent(data.transporteure.aktiv || 0, data.transporteure.gesamt || 0),
      color: 'bg-primary',
    },
    {
      label: 'Aktive Verträge',
      value: data.vertraege.aktiv || 0,
      total: data.vertraege.gesamt || 0,
      percent: safePercent(data.vertraege.aktiv || 0, data.vertraege.gesamt || 0),
      color: 'bg-success',
    },
    {
      label: 'Shuttle-Auslastung',
      value: `${data.shuttles.avg_auslastung || 0}%`,
      total: '100%',
      percent: data.shuttles.avg_auslastung || 0,
      color: data.shuttles.avg_auslastung > 85 ? 'bg-danger' : data.shuttles.avg_auslastung > 60 ? 'bg-warning' : 'bg-success',
    },
    {
      label: 'Intermodale Routen',
      value: data.routen.intermodal || 0,
      total: data.routen.gesamt || 0,
      percent: safePercent(data.routen.intermodal || 0, data.routen.gesamt || 0),
      color: 'bg-info',
    },
  ];

  const activeContractPercent = safePercent(data.vertraege.aktiv || 0, data.vertraege.gesamt || 0);
  const intermodalPercent = safePercent(data.routen.intermodal || 0, data.routen.gesamt || 0);
  const shuttleUtilization = Math.max(0, Math.min(100, data.shuttles.avg_auslastung || 0));
  const shuttleNeedleRotation = Math.round((shuttleUtilization / 100) * 180 - 90);
  const operationalSegments = [
    {
      label: 'Verträge',
      icon: 'bi-file-earmark-check',
      primaryLabel: 'Aktiv',
      secondaryLabel: 'Inaktiv',
      primary: data.vertraege.aktiv || 0,
      secondary: Math.max((data.vertraege.gesamt || 0) - (data.vertraege.aktiv || 0), 0),
      percent: activeContractPercent,
    },
    {
      label: 'Routen',
      icon: 'bi-signpost-split',
      primaryLabel: 'Intermodal',
      secondaryLabel: 'Standard',
      primary: data.routen.intermodal || 0,
      secondary: Math.max((data.routen.gesamt || 0) - (data.routen.intermodal || 0), 0),
      percent: intermodalPercent,
    },
  ];
  const activeTrains = data.activeTrains || [];
  const statusConfig = {
    on_time: { label: 'Pünktlich', className: 'status-on-time' },
    delayed: { label: 'Verspätet', className: 'status-delayed' },
    boarding: { label: 'Abfertigung', className: 'status-boarding' },
  };
  const dashboardMessages = [
    ...activeTrains
      .filter((train) => train.status === 'delayed')
      .map((train) => ({
        tone: 'critical',
        sender: 'Dispo Rail Ops',
        subject: `${train.zugnummer} verspätet`,
        preview: `${train.current_location} → ${train.next_stop}, aktuell +${train.delay_minutes} Min.`,
        time: train.updated_at,
      })),
    ...activeTrains
      .filter((train) => train.status === 'boarding')
      .map((train) => ({
        tone: 'warning',
        sender: 'Terminal Control',
        subject: `${train.zugnummer} in Abfertigung`,
        preview: `${train.current_location}, nächster Halt ${train.next_stop}.`,
        time: train.updated_at,
      })),
    {
      tone: 'info',
      sender: 'TMS Monitor',
      subject: 'Systemprüfung abgeschlossen',
      preview: 'Dashboard-Daten und Betriebskennzahlen wurden synchronisiert.',
      time: 'gerade eben',
    },
  ].slice(0, 4);

  if (loading) {
    return (
      <div className="dashboard-shell">
        <div className="card border-0 shadow-sm">
          <div className="card-body d-flex align-items-center gap-3">
            <div className="spinner-border spinner-border-sm text-primary" role="status" aria-hidden="true" />
            <span className="text-secondary">Dashboard wird geladen...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-shell">
      <div className="page-header">
        <div>
          <h1>Management Dashboard</h1>
          <p>Kennzahlen, Status und operative Zugriffe</p>
        </div>
        <button className="btn btn-outline-secondary btn-sm" type="button" onClick={loadStats}>
          Aktualisieren
        </button>
      </div>

      {error && (
        <div className="alert alert-danger d-flex justify-content-between align-items-center" role="alert">
          <span>{error}</span>
          <button className="btn btn-sm btn-outline-danger" type="button" onClick={loadStats}>Erneut versuchen</button>
        </div>
      )}

      <div className="kpi-grid mb-4">
        {kpis.map((item) => (
          <div key={item.label} className={`dashboard-kpi kpi-${item.tone}`}>
            <div className="kpi-topline">
              <span className="kpi-icon-wrap">
                <i className={`bi ${item.icon}`} aria-hidden="true" />
              </span>
              <span className="kpi-meta-chip">{item.meta}</span>
            </div>
            <div className="kpi-label">{item.label}</div>
            <div className="kpi-value-row">
              <div className="kpi-value">{item.value}</div>
            </div>
            <div className="kpi-detail">{item.detail}</div>
          </div>
        ))}
      </div>

      <div className="dashboard-graphics mb-4">
        <div className="graphic-panel active-trains-panel">
          <div className="graphic-header">
            <span>Aktive Zugbewegungen</span>
            <span>{numberFormat.format(activeTrains.length)} live</span>
          </div>
          <div className="train-board">
            {activeTrains.map((train) => {
              const status = statusConfig[train.status] || { label: train.status, className: 'status-on-time' };
              const itinerary = train.itinerary || [];
              return (
                <div key={train.id} className="train-card">
                  <div className="train-main">
                    <div className="train-signal-wrap">
                      <span className="rail-signal" aria-label={status.label}>
                        <span className={`signal-light signal-red${train.status === 'delayed' ? ' active' : ''}`} />
                        <span className={`signal-light signal-amber${train.status === 'boarding' ? ' active' : ''}`} />
                        <span className={`signal-light signal-green${train.status === 'on_time' ? ' active' : ''}`} />
                      </span>
                    </div>
                    <div className="train-identity">
                      <div className="train-title-row">
                        <span className="train-number">{train.zugnummer}</span>
                        <span className={`train-status ${status.className}`}>{status.label}</span>
                      </div>
                      <div className="train-name">{train.name}</div>
                      <div className="train-meta">{train.operator} · {train.cargo}</div>
                    </div>
                    <div className="train-time">
                      <span>ETA</span>
                      <strong>{train.eta}</strong>
                      <small>{train.delay_minutes > 0 ? `+${train.delay_minutes} Min.` : train.updated_at}</small>
                    </div>
                  </div>
                  <div className="train-route">
                    <div className="train-route-labels">
                      <span>{train.current_location}</span>
                      <span>{train.next_stop}</span>
                      <span>{train.destination}</span>
                    </div>
                    <div className="train-track">
                      <span className="train-track-fill" style={{ width: `${Math.max(4, Math.min(100, train.progress_percent || 0))}%` }} />
                      <span className="train-position" style={{ left: `${Math.max(4, Math.min(96, train.progress_percent || 0))}%` }} />
                    </div>
                    <div className="train-itinerary">
                      {itinerary.map((stop, index) => (
                        <span key={`${train.id}-${stop}-${index}`}>{stop}</span>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="graphic-panel graphic-panel-center">
          <div className="graphic-header">
            <span>Shuttle-Auslastung</span>
            <span>Durchschnitt</span>
          </div>
          <div className="utilization-meter">
            <div className="gauge-arc">
              <div className="gauge-needle" style={{ transform: `rotate(${shuttleNeedleRotation}deg)` }} />
              <div className="gauge-center">
                <strong>{numberFormat.format(shuttleUtilization)}%</strong>
                <span>{numberFormat.format(data.shuttles.gesamt || 0)} Shuttles</span>
              </div>
            </div>
            <div className="gauge-legend">
              <span><i className="legend-low" /> niedrig</span>
              <span><i className="legend-target" /> ziel</span>
              <span><i className="legend-high" /> hoch</span>
            </div>
          </div>
        </div>

        <div className="graphic-panel">
          <div className="graphic-header">
            <span>Operative Verteilung</span>
            <span>Split</span>
          </div>
          <div className="operation-summary">
            {operationalSegments.map((item) => (
              <div key={item.label} className="operation-summary-item">
                <div className="operation-summary-icon">
                  <i className={`bi ${item.icon}`} aria-hidden="true" />
                </div>
                <div className="operation-summary-main">
                  <div className="operation-summary-top">
                    <span>{item.label}</span>
                    <strong>{numberFormat.format(item.percent)}%</strong>
                  </div>
                  <div className="operation-summary-meter">
                    <span style={{ width: `${item.percent}%` }} />
                  </div>
                  <div className="operation-summary-meta">
                    {item.primaryLabel}: {numberFormat.format(item.primary)}{item.suffix || ''} · {item.secondaryLabel}: {numberFormat.format(item.secondary)}{item.suffix || ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="row g-3 dashboard-lower">
        <div className="col-12 col-xl-3">
          <div className="card shadow-sm h-100">
            <div className="card-header bg-white">
              <div className="card-title mb-0">Schnellzugriff</div>
            </div>
            <div className="list-group list-group-flush">
              {[
                { href: '/transporteure', label: 'Transporteur anlegen', meta: 'Stammdaten und Status verwalten' },
                { href: '/zuege', label: 'Zug anlegen', meta: 'Züge, Waggons und Shuttle-Kennzeichen' },
                { href: '/vertraege', label: 'Vertrag erstellen', meta: 'Laufzeiten, Werte und Vertragsstatus' },
                { href: '/routen', label: 'Route prüfen', meta: 'Strecken und intermodale Verbindungen' },
                { href: '/shuttles', label: 'Shuttle verwalten', meta: 'Frequenz, Auslastung und Preise' },
              ].map((item) => (
                <Link key={item.href} to={item.href} className="list-group-item list-group-item-action quick-link">
                  <span>
                    <span className="quick-link-title">{item.label}</span>
                    <span className="quick-link-meta">{item.meta}</span>
                  </span>
                  <span className="quick-link-arrow">›</span>
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div className="col-12 col-xl-4">
          <div className="card shadow-sm h-100 system-status-card">
            <div className="card-header bg-white d-flex justify-content-between align-items-center">
              <div className="card-title mb-0">Systemstatus</div>
              <span className="badge text-bg-success">Normalbetrieb</span>
            </div>
            <div className="card-body">
              <div className="table-responsive">
                <table className="table table-sm align-middle mb-0 dashboard-status-table">
                  <thead>
                    <tr>
                      <th>Bereich</th>
                      <th className="text-end">Wert</th>
                      <th style={{ width: '42%' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {statusRows.map((row) => (
                      <tr key={row.label}>
                        <td className="fw-semibold">{row.label}</td>
                        <td className="text-end text-secondary">{row.value} / {row.total}</td>
                        <td>
                          <div className="progress dashboard-progress" role="progressbar" aria-valuenow={row.percent} aria-valuemin="0" aria-valuemax="100">
                            <div className={`progress-bar ${row.color}`} style={{ width: `${row.percent}%` }} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="dashboard-note mt-4">
                Datenbasis: aktive Transportressourcen, Verträge, Routen und Shuttle-Kennzahlen aus dem TMS Backend.
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-xl-5">
          <div className="card shadow-sm h-100 messages-card">
            <div className="card-header bg-white d-flex justify-content-between align-items-center">
              <div className="card-title mb-0">Meldungen</div>
              <span className="badge text-bg-light">{dashboardMessages.length} aktuell</span>
            </div>
            <div className="message-list">
              {dashboardMessages.map((message, index) => (
                <div key={`${message.subject}-${index}`} className={`message-item message-${message.tone}${message.tone !== 'info' ? ' message-unread' : ''}`}>
                  <div className="message-avatar" aria-hidden="true">
                    {message.sender
                      .split(' ')
                      .map((word) => word[0])
                      .join('')
                      .slice(0, 2)}
                  </div>
                  <div className="message-content">
                    <div className="message-title-row">
                      <strong>{message.sender}</strong>
                    </div>
                    <div className="message-subject">{message.subject}</div>
                    <p>{message.preview}</p>
                  </div>
                  <div className="message-meta">
                    <span>{message.time}</span>
                    {message.tone !== 'info' && <i aria-label="Ungelesen" />}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
