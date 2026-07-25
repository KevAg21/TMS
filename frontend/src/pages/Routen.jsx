import { useEffect, useState, useRef } from 'react';
import axios from 'axios';

const EMPTY = { name:'', typ:'Straße', startpunkt:'', start_lat:'', start_lng:'', zielpunkt:'', ziel_lat:'', ziel_lng:'', distanz_km:'', dauer_std:'', transport_modus:'Straße', is_intermodal:false, segmente:[] };

const MODES = {
  'Straße':     { color:'#2f5f8f', icon:'bi-truck',       label:'Straße' },
  'Schiene':    { color:'#198754', icon:'bi-train-front', label:'Schiene' },
  'Schiff':     { color:'#0e7490', icon:'bi-water',       label:'Schiff' },
  'See':        { color:'#0e7490', icon:'bi-water',       label:'See' },
  'Luft':       { color:'#b88746', icon:'bi-airplane',    label:'Luft' },
  'Intermodal': { color:'#6d4aff', icon:'bi-diagram-3',   label:'Intermodal' },
};
const modeOf = (m) => MODES[m] || { color:'#64748b', icon:'bi-geo', label: m || '–' };

function RouteKarte({ routen, selected }) {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const layersRef = useRef([]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.L) return;
    const L = window.L;
    if (!mapInstance.current) {
      mapInstance.current = L.map(mapRef.current, { zoomControl: true, attributionControl: false }).setView([51.0, 10.0], 5);
      // Helle, "weiße" Basiskarte (CartoDB Positron)
      L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        subdomains: 'abcd', maxZoom: 19,
      }).addTo(mapInstance.current);
    }
    layersRef.current.forEach(l => l.remove());
    layersRef.current = [];
    const map = mapInstance.current;
    const bounds = [];

    const drawLine = (pts, color, weight, opacity, dash) => {
      // weiße Ummantelung für einen sauberen, modernen Look
      layersRef.current.push(L.polyline(pts, { color: '#ffffff', weight: weight + 3.5, opacity: opacity * 0.9, lineCap: 'round', lineJoin: 'round' }).addTo(map));
      layersRef.current.push(L.polyline(pts, { color, weight, opacity, dashArray: dash, lineCap: 'round', lineJoin: 'round' }).addTo(map));
      pts.forEach(p => bounds.push(p));
    };

    routen.forEach(route => {
      if (!route.start_lat || !route.ziel_lat) return;
      const isSelected = selected === route.id;
      const mode = modeOf(route.transport_modus);
      const color = mode.color;
      const weight = isSelected ? 5 : 3;
      const opacity = isSelected ? 1 : 0.75;
      const start = [route.start_lat, route.start_lng];
      const end = [route.ziel_lat, route.ziel_lng];

      if (route.is_intermodal && route.segmente?.length > 0) {
        const points = [start];
        route.segmente.forEach((seg, i) => {
          const segEnd = i < route.segmente.length - 1
            ? [start[0] + (end[0] - start[0]) * (i + 1) / route.segmente.length, start[1] + (end[1] - start[1]) * (i + 1) / route.segmente.length]
            : end;
          points.push(segEnd);
        });
        for (let i = 1; i < points.length; i += 1) {
          const segMode = modeOf(route.segmente[i - 1]?.modus);
          const dash = segMode.label === 'Schiene' ? '2,9' : null;
          drawLine([points[i - 1], points[i]], segMode.color, weight, opacity, dash);
        }
      } else {
        const dash = route.transport_modus === 'Schiene' ? '2,9' : null;
        drawLine([start, end], color, weight, opacity, dash);
      }

      const dot = (size, fill) => L.divIcon({ html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:50%;background:${fill};border:2.5px solid #fff;box-shadow:0 1px 4px rgba(16,24,32,.35)"></span>`, className: '', iconSize: [size, size] });
      layersRef.current.push(L.marker(start, { icon: dot(11, '#94a3b8') }).bindTooltip(route.startpunkt, { direction: 'top' }).addTo(map));
      layersRef.current.push(L.marker(end, { icon: dot(13, color) }).bindTooltip(`${route.zielpunkt} · ${route.name}`, { direction: 'top' }).addTo(map));
    });

    if (bounds.length > 1) {
      try { map.fitBounds(bounds, { padding: [40, 40] }); } catch (e) { /* noop */ }
    }
  }, [routen, selected]);

  return <div ref={mapRef} className="route-map" />;
}

export default function Routen() {
  const [data, setData] = useState([]);
  const [suche, setSuche] = useState('');
  const [selected, setSelected] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [newSeg, setNewSeg] = useState({ von:'', nach:'', modus:'Straße', km:'' });
  const [leafletLoaded, setLeafletLoaded] = useState(false);

  useEffect(() => {
    if (window.L) { setLeafletLoaded(true); return; }
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = () => setLeafletLoaded(true);
    document.head.appendChild(script);
  }, []);

  const load = () => {
    const params = {};
    if (suche) params.suche = suche;
    axios.get('/api/routen', { params }).then(r => setData(r.data)).catch(console.error);
  };

  useEffect(() => { load(); }, [suche]);

  const openNew = () => { setForm(EMPTY); setEditId(null); setShowModal(true); };
  const openEdit = (row) => { setForm({ ...row, is_intermodal: !!row.is_intermodal, segmente: row.segmente || [] }); setEditId(row.id); setShowModal(true); };
  const close = () => { setShowModal(false); setForm(EMPTY); setEditId(null); };

  const addSegment = () => {
    if (!newSeg.von || !newSeg.nach) return;
    setForm({ ...form, segmente: [...form.segmente, { ...newSeg }] });
    setNewSeg({ von:'', nach:'', modus:'Straße', km:'' });
  };
  const removeSegment = (i) => setForm({ ...form, segmente: form.segmente.filter((_, idx) => idx !== i) });

  const save = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      const payload = { ...form, is_intermodal: form.segmente.length > 0 || form.is_intermodal };
      if (editId) await axios.put(`/api/routen/${editId}`, payload);
      else await axios.post('/api/routen', payload);
      close(); load();
    } catch (err) { alert(err.response?.data?.fehler || 'Fehler'); }
    finally { setLoading(false); }
  };

  const del = async (id, name) => {
    if (!confirm(`Route "${name}" löschen?`)) return;
    await axios.delete(`/api/routen/${id}`); load();
  };

  const f = (k) => e => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const selectedRoute = data.find(r => r.id === selected);

  const totalKm = data.reduce((s, r) => s + (Number(r.distanz_km) || 0), 0);
  const intermodalCount = data.filter(r => r.is_intermodal).length;
  const dauern = data.filter(r => r.dauer_std).map(r => Number(r.dauer_std));
  const avgDauer = dauern.length ? dauern.reduce((a, b) => a + b, 0) / dauern.length : 0;

  return (
    <div className="route-page">
      <div className="page-header">
        <div><h1>Routenvisualisierung</h1><p>Transport-Routen auf der Karte darstellen, vergleichen und verwalten</p></div>
        <button className="btn btn-primary" onClick={openNew}><i className="bi bi-plus-lg" /> Neue Route</button>
      </div>

      <div className="svc-stats">
        {[
          { label: 'Routen', value: data.length, icon: 'bi-signpost-split', color: '#2f5f8f', soft: '#e8f0f8' },
          { label: 'Gesamtdistanz', value: `${totalKm.toLocaleString('de-DE')} km`, icon: 'bi-rulers', color: '#198754', soft: '#e6f4ec' },
          { label: 'Intermodal', value: intermodalCount, icon: 'bi-diagram-3', color: '#6d4aff', soft: '#ece8ff' },
          { label: 'Ø Laufzeit', value: avgDauer ? `${avgDauer.toFixed(1)} h` : '–', icon: 'bi-clock-history', color: '#b88746', soft: '#f7efe2' },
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

      <div className="route-layout">
        <div className="route-side">
          <div className="svc-search route-search">
            <i className="bi bi-search" />
            <input placeholder="Route suchen…" value={suche} onChange={e => setSuche(e.target.value)} />
          </div>

          <div className="card route-list-card">
            <div className="card-header"><span className="card-title">Routen</span><span className="badge badge-gray">{data.length}</span></div>
            <div className="route-list">
              {data.length === 0 && <div className="empty-state" style={{ padding: 28 }}><i className="bi bi-signpost empty-icon" /><h3>Keine Routen</h3></div>}
              {data.map(r => {
                const mode = modeOf(r.transport_modus);
                return (
                  <div key={r.id} className={`route-item${selected === r.id ? ' active' : ''}`} onClick={() => setSelected(selected === r.id ? null : r.id)}>
                    <span className="route-item-bar" style={{ background: mode.color }} />
                    <div className="route-item-body">
                      <div className="route-item-name">{r.name}</div>
                      <div className="route-item-path"><i className="bi bi-geo-alt" /> {r.startpunkt} <i className="bi bi-arrow-right" /> {r.zielpunkt}</div>
                      <div className="route-item-meta">
                        {r.distanz_km ? <span><i className="bi bi-rulers" /> {r.distanz_km} km</span> : null}
                        {r.dauer_std ? <span><i className="bi bi-clock" /> {r.dauer_std} h</span> : null}
                      </div>
                    </div>
                    <div className="route-item-tags">
                      {r.is_intermodal && <span className="route-tag" style={{ color: '#6d4aff', background: '#ece8ff' }}>Intermodal</span>}
                      <span className="route-tag" style={{ color: mode.color, background: `${mode.color}1a` }}><i className={`bi ${mode.icon}`} /> {mode.label}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {selectedRoute && (
            <div className="card route-detail">
              <div className="card-header">
                <span className="card-title"><i className="bi bi-info-circle" /> {selectedRoute.name}</span>
                <div className="row-actions">
                  <button className="icon-btn" onClick={() => openEdit(selectedRoute)}><i className="bi bi-pencil" /></button>
                  <button className="icon-btn danger" onClick={() => del(selectedRoute.id, selectedRoute.name)}><i className="bi bi-trash3" /></button>
                </div>
              </div>
              <div className="route-detail-body">
                <div className="route-detail-grid">
                  <div><span>Von</span><strong>{selectedRoute.startpunkt}</strong></div>
                  <div><span>Nach</span><strong>{selectedRoute.zielpunkt}</strong></div>
                  <div><span>Distanz</span><strong>{selectedRoute.distanz_km ? `${selectedRoute.distanz_km} km` : '–'}</strong></div>
                  <div><span>Laufzeit</span><strong>{selectedRoute.dauer_std ? `${selectedRoute.dauer_std} h` : '–'}</strong></div>
                </div>
                {selectedRoute.is_intermodal && selectedRoute.segmente?.length > 0 && (
                  <div className="route-segments">
                    <div className="route-segments-label">Transportkette</div>
                    {selectedRoute.segmente.map((s, i) => {
                      const m = modeOf(s.modus);
                      return (
                        <div key={i} className="segment">
                          <span className="segment-num">{i + 1}</span>
                          <span className="segment-text">{s.von} <i className="bi bi-arrow-right" /> {s.nach}</span>
                          <span className="route-tag" style={{ color: m.color, background: `${m.color}1a`, marginLeft: 'auto' }}><i className={`bi ${m.icon}`} /> {s.modus}</span>
                          {s.km && <span className="segment-km">{s.km} km</span>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="card route-map-card">
          <div className="card-header">
            <span className="card-title"><i className="bi bi-map" /> Kartenansicht</span>
            <div className="route-legend">
              {Object.values(MODES).filter((m, i, a) => a.findIndex(x => x.label === m.label) === i).map((m) => (
                <span key={m.label}><i className="route-legend-dot" style={{ background: m.color }} /> {m.label}</span>
              ))}
            </div>
          </div>
          <div className="route-map-wrap">
            {leafletLoaded ? <RouteKarte routen={data} selected={selected} /> : (
              <div className="route-map-loading"><span className="builder-spinner" /> Karte wird geladen…</div>
            )}
          </div>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && close()}>
          <div className="modal" style={{ maxWidth: 760 }}>
            <div className="modal-header">
              <span className="modal-title"><i className={`bi ${editId ? 'bi-pencil' : 'bi-plus-lg'}`} /> {editId ? 'Route bearbeiten' : 'Neue Route'}</span>
              <button className="modal-close" onClick={close}><i className="bi bi-x-lg" /></button>
            </div>
            <div className="modal-body">
              <form onSubmit={save}>
                <div className="form-grid form-grid-2" style={{ marginBottom: 16 }}>
                  <div className="form-group" style={{ gridColumn: 'span 2' }}><label>Routenname *</label><input value={form.name} onChange={f('name')} required /></div>
                  <div className="form-group"><label>Startpunkt *</label><input value={form.startpunkt} onChange={f('startpunkt')} placeholder="z.B. Hamburg" required /></div>
                  <div className="form-group"><label>Zielpunkt *</label><input value={form.zielpunkt} onChange={f('zielpunkt')} placeholder="z.B. München" required /></div>
                  <div className="form-group"><label>Start Breitengrad</label><input type="number" step="0.0001" value={form.start_lat} onChange={f('start_lat')} placeholder="z.B. 53.5753" /></div>
                  <div className="form-group"><label>Start Längengrad</label><input type="number" step="0.0001" value={form.start_lng} onChange={f('start_lng')} placeholder="z.B. 10.0153" /></div>
                  <div className="form-group"><label>Ziel Breitengrad</label><input type="number" step="0.0001" value={form.ziel_lat} onChange={f('ziel_lat')} placeholder="z.B. 48.1351" /></div>
                  <div className="form-group"><label>Ziel Längengrad</label><input type="number" step="0.0001" value={form.ziel_lng} onChange={f('ziel_lng')} placeholder="z.B. 11.5820" /></div>
                  <div className="form-group"><label>Distanz (km)</label><input type="number" value={form.distanz_km} onChange={f('distanz_km')} /></div>
                  <div className="form-group"><label>Dauer (Stunden)</label><input type="number" step="0.5" value={form.dauer_std} onChange={f('dauer_std')} /></div>
                  <div className="form-group"><label>Transportmodus</label><select value={form.transport_modus} onChange={f('transport_modus')}>{['Straße','Schiene','Intermodal','Luft','See'].map(m => <option key={m}>{m}</option>)}</select></div>
                  <div className="form-group"><label>Typ</label><select value={form.typ} onChange={f('typ')}>{['Straße','Schiene','Intermodal','Shuttle','Hafen'].map(t => <option key={t}>{t}</option>)}</select></div>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <div className="form-section-title"><i className="bi bi-diagram-3" /> Intermodale Segmente</div>
                  {form.segmente.map((seg, i) => (
                    <div key={i} className="segment">
                      <span className="segment-num">{i + 1}</span>
                      <span className="segment-text">{seg.von} <i className="bi bi-arrow-right" /> {seg.nach}</span>
                      <span className="chip">{seg.modus}</span>
                      {seg.km && <span className="segment-km">{seg.km} km</span>}
                      <button type="button" className="icon-btn danger" onClick={() => removeSegment(i)}><i className="bi bi-x-lg" /></button>
                    </div>
                  ))}
                  <div className="route-seg-add">
                    <input placeholder="Von" value={newSeg.von} onChange={e => setNewSeg({ ...newSeg, von: e.target.value })} />
                    <input placeholder="Nach" value={newSeg.nach} onChange={e => setNewSeg({ ...newSeg, nach: e.target.value })} />
                    <select value={newSeg.modus} onChange={e => setNewSeg({ ...newSeg, modus: e.target.value })}>{['Straße','Schiene','Schiff','Luft'].map(m => <option key={m}>{m}</option>)}</select>
                    <input placeholder="km" type="number" value={newSeg.km} onChange={e => setNewSeg({ ...newSeg, km: e.target.value })} />
                    <button type="button" className="btn btn-secondary btn-sm" onClick={addSegment}><i className="bi bi-plus-lg" /> Segment</button>
                  </div>
                </div>

                <div className="form-actions">
                  <button type="button" className="btn btn-secondary" onClick={close}>Abbrechen</button>
                  <button type="submit" className="btn btn-primary" disabled={loading}><i className="bi bi-check-lg" /> {loading ? 'Speichern…' : 'Speichern'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
