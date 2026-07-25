import { useEffect, useState } from 'react';
import axios from 'axios';

const MODES = {
  'Straße':  { icon:'bi-truck',       color:'#2f5f8f', soft:'#e8f0f8' },
  'Schiene': { icon:'bi-train-front', color:'#198754', soft:'#e6f4ec' },
  'Schiff':  { icon:'bi-water',       color:'#0e7490', soft:'#e3f2f5' },
  'See':     { icon:'bi-water',       color:'#0e7490', soft:'#e3f2f5' },
  'Luft':    { icon:'bi-airplane',    color:'#b88746', soft:'#f7efe2' },
};
const modeOf = (m) => MODES[m] || { icon:'bi-box', color:'#64748b', soft:'#eef1f5' };

function Kette({ segmente }) {
  if (!segmente?.length) return null;
  return (
    <div className="im-chain">
      {segmente.map((seg, i) => {
        const m = modeOf(seg.modus);
        return (
          <div key={i} className="im-chain-step">
            {i > 0 && <span className="im-chain-link"><i className="bi bi-chevron-right" /></span>}
            <div className="im-chain-node" style={{ borderColor: m.color }}>
              <span className="im-chain-icon" style={{ background: m.soft, color: m.color }}><i className={`bi ${m.icon}`} /></span>
              <div className="im-chain-text">
                <strong>{seg.modus}</strong>
                <span>{seg.von} → {seg.nach}</span>
                {seg.km && <em>{seg.km} km</em>}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function Intermodal() {
  const [routen, setRouten] = useState([]);
  const [shuttles, setShuttles] = useState([]);
  const [transporteure, setTransporteure] = useState([]);

  useEffect(() => {
    axios.get('/api/routen', { params: { is_intermodal: 'true' } }).then(r => setRouten(r.data)).catch(console.error);
    axios.get('/api/shuttles').then(r => setShuttles(r.data)).catch(console.error);
    axios.get('/api/transporteure', { params: { status: 'aktiv' } }).then(r => setTransporteure(r.data)).catch(console.error);
  }, []);

  const legs = [
    { phase: 'Vorlauf', mode: 'Straße', von: 'Versender', nach: 'KV-Terminal', km: '50–150 km', desc: 'LKW-Transport vom Absender zum Verladeterminal.' },
    { phase: 'Hauptlauf', mode: 'Schiene', von: 'KV-Terminal', nach: 'KV-Terminal', km: '200–1500 km', desc: 'Umweltfreundlicher Bahntransport auf der Langstrecke.' },
    { phase: 'Nachlauf', mode: 'Straße', von: 'KV-Terminal', nach: 'Empfänger', km: '50–150 km', desc: 'LKW-Transport vom Terminal zum Empfänger.' },
  ];

  return (
    <div className="im-page">
      <div className="page-header">
        <div>
          <h1>Intermodaler Transport</h1>
          <p>Kombinierte Verkehrsträger – Straße, Schiene, Wasser und Luft in einer Transportkette</p>
        </div>
      </div>

      <div className="svc-stats">
        {[
          { label: 'Intermodale Routen', value: routen.length, icon: 'bi-diagram-3', color: '#6d4aff', soft: '#ece8ff' },
          { label: 'KV-Shuttles', value: shuttles.length, icon: 'bi-arrow-repeat', color: '#198754', soft: '#e6f4ec' },
          { label: 'Aktive Transporteure', value: transporteure.length, icon: 'bi-truck', color: '#2f5f8f', soft: '#e8f0f8' },
          { label: 'Verkehrsträger', value: 4, icon: 'bi-signpost-2', color: '#b88746', soft: '#f7efe2' },
        ].map((s) => (
          <div key={s.label} className="svc-stat">
            <span className="svc-stat-icon" style={{ background: s.soft, color: s.color }}><i className={`bi ${s.icon}`} /></span>
            <div>
              <div className="svc-stat-label">{s.label}</div>
              <div className="svc-stat-value">{s.value}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="card im-concept">
        <div className="card-header"><span className="card-title"><i className="bi bi-diagram-3" /> Typische intermodale Transportkette</span></div>
        <div className="card-body">
          <div className="im-flow">
            {legs.map((leg, i) => {
              const m = modeOf(leg.mode);
              return (
                <div key={leg.phase} className="im-flow-step">
                  {i > 0 && <span className="im-flow-connector"><i className="bi bi-arrow-right" /></span>}
                  <div className="im-flow-card" style={{ borderTopColor: m.color }}>
                    <span className="im-flow-icon" style={{ background: m.soft, color: m.color }}><i className={`bi ${m.icon}`} /></span>
                    <div className="im-flow-phase">{leg.phase}</div>
                    <div className="im-flow-mode">{leg.mode}</div>
                    <div className="im-flow-route">{leg.von} → {leg.nach}</div>
                    <div className="im-flow-km">{leg.km}</div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="im-legs">
            {legs.map((leg) => {
              const m = modeOf(leg.mode);
              return (
                <div key={leg.phase} className="im-leg" style={{ borderLeftColor: m.color }}>
                  <strong style={{ color: m.color }}><i className={`bi ${m.icon}`} /> {leg.phase}</strong>
                  <span>{leg.desc}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="im-grid">
        <div className="card">
          <div className="card-header">
            <span className="card-title"><i className="bi bi-diagram-3" /> Intermodale Routen <span className="badge badge-gray">{routen.length}</span></span>
            <a href="/routen" className="btn btn-secondary btn-sm">Alle Routen <i className="bi bi-arrow-right" /></a>
          </div>
          <div className="im-scroll">
            {routen.length === 0 && <div className="empty-state" style={{ padding: 26 }}><i className="bi bi-diagram-3 empty-icon" /><h3>Keine intermodalen Routen</h3></div>}
            {routen.map(r => (
              <div key={r.id} className="im-route">
                <div className="im-route-head">
                  <div>
                    <div className="im-route-name">{r.name}</div>
                    <div className="im-route-path"><i className="bi bi-geo-alt" /> {r.startpunkt} → {r.zielpunkt}</div>
                  </div>
                  <div className="im-route-meta">
                    {r.distanz_km && <span>{r.distanz_km} km</span>}
                    {r.dauer_std && <span>{r.dauer_std} h Laufzeit</span>}
                  </div>
                </div>
                {r.segmente?.length > 0 && <Kette segmente={r.segmente} />}
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <span className="card-title"><i className="bi bi-arrow-repeat" /> KV-Shuttle Verbindungen <span className="badge badge-gray">{shuttles.length}</span></span>
            <a href="/shuttles" className="btn btn-secondary btn-sm">Alle Shuttles <i className="bi bi-arrow-right" /></a>
          </div>
          <div className="im-scroll">
            {shuttles.length === 0 && <div className="empty-state" style={{ padding: 26 }}><i className="bi bi-arrow-repeat empty-icon" /><h3>Keine Shuttles</h3></div>}
            {shuttles.map(s => {
              const pct = Number(s.auslastung_prozent || 0);
              const barColor = pct >= 90 ? '#dc3545' : pct >= 70 ? '#b7791f' : '#198754';
              return (
                <div key={s.id} className="im-shuttle">
                  <div className="im-shuttle-head">
                    <div>
                      <div className="im-shuttle-name"><i className="bi bi-arrow-repeat" /> {s.name}</div>
                      <div className="im-shuttle-path"><i className="bi bi-train-front" /> {s.start_bahnhof} → {s.ziel_bahnhof}</div>
                    </div>
                    <div className="im-shuttle-price">
                      <span className="route-tag" style={{ color: '#6d4aff', background: '#ece8ff' }}>{s.frequenz}</span>
                      {s.preis_pro_teu && <strong>{s.preis_pro_teu} €/TEU</strong>}
                    </div>
                  </div>
                  <div className="im-shuttle-load">
                    <div className="progress-bar"><div className="progress-fill" style={{ width: `${pct}%`, background: barColor }} /></div>
                    <span style={{ color: barColor }}>{pct}%</span>
                    {s.kapazitaet_teu && <span className="im-shuttle-cap">{s.kapazitaet_teu} TEU</span>}
                  </div>
                  {s.abfahrtszeiten?.length > 0 && (
                    <div className="im-shuttle-times">
                      {s.abfahrtszeiten.map(t => <span key={t} className="chip"><i className="bi bi-clock" /> {t}</span>)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title"><i className="bi bi-truck" /> Transporteure für Vor- &amp; Nachlauf <span className="badge badge-gray">{transporteure.length} aktiv</span></span>
          <a href="/transporteure" className="btn btn-secondary btn-sm">Alle Transporteure <i className="bi bi-arrow-right" /></a>
        </div>
        <div className="table-wrap">
          <table className="pro-table">
            <thead><tr><th>Name</th><th>Fahrzeugtyp</th><th>Kennzeichen</th><th className="num">Kapazität</th><th>Standort</th><th>Fahrer</th></tr></thead>
            <tbody>
              {transporteure.length === 0 && <tr><td colSpan={6}><div className="empty-state" style={{ padding: 24 }}><i className="bi bi-truck empty-icon" /><h3>Keine aktiven Transporteure</h3></div></td></tr>}
              {transporteure.slice(0, 8).map(t => (
                <tr key={t.id}>
                  <td><strong>{t.name}</strong></td>
                  <td>{t.fahrzeug_typ || t.typ}</td>
                  <td>{t.kennzeichen ? <span className="chip">{t.kennzeichen}</span> : '–'}</td>
                  <td className="num">{t.kapazitaet_kg ? `${(t.kapazitaet_kg / 1000).toFixed(1)} t` : '–'}</td>
                  <td>{[t.ort, t.land].filter(Boolean).join(', ') || '–'}</td>
                  <td>{t.fahrer_name || '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
