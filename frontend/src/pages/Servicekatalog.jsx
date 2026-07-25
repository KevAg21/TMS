import { useEffect, useState } from 'react';
import axios from 'axios';

const EMPTY = { name:'', kategorie:'Straßentransport', beschreibung:'', transport_modus:'Straße', basispreis:'', einheit:'pro Sendung', waehrung:'EUR', bearbeitungszeit:'', verfuegbar:true, features:'' };
const KATEGORIEN = ['Straßentransport','Schienentransport','Kombinierter Verkehr','Expressleistungen','Sondertransporte','Lagerleistungen','Beratung','Sonstige'];

const MODES = {
  'Straße':     { icon:'bi-truck',        color:'#2f5f8f', soft:'#e8f0f8' },
  'Schiene':    { icon:'bi-train-front',  color:'#198754', soft:'#e6f4ec' },
  'Intermodal': { icon:'bi-diagram-3',    color:'#6d4aff', soft:'#ece8ff' },
  'Luft':       { icon:'bi-airplane',     color:'#b88746', soft:'#f7efe2' },
  'See':        { icon:'bi-water',        color:'#0e7490', soft:'#e3f2f5' },
  'Multimodal': { icon:'bi-arrow-repeat', color:'#6d4aff', soft:'#ece8ff' },
};
const mode = (m) => MODES[m] || { icon:'bi-box', color:'#667085', soft:'#eef1f5' };

export default function Servicekatalog() {
  const [data, setData] = useState([]);
  const [suche, setSuche] = useState('');
  const [katFilter, setKatFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState('karten');

  const load = () => {
    const params = {};
    if (suche) params.suche = suche;
    if (katFilter) params.kategorie = katFilter;
    axios.get('/api/services', { params }).then(r => setData(r.data)).catch(console.error);
  };

  useEffect(() => { load(); }, [suche, katFilter]);

  const openNew = () => { setForm(EMPTY); setEditId(null); setShowModal(true); };
  const openEdit = (row) => { setForm({ ...row, verfuegbar: !!row.verfuegbar }); setEditId(row.id); setShowModal(true); };
  const close = () => { setShowModal(false); setForm(EMPTY); setEditId(null); };

  const save = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      if (editId) await axios.put(`/api/services/${editId}`, form);
      else await axios.post('/api/services', form);
      close(); load();
    } catch (err) { alert(err.response?.data?.fehler || 'Fehler'); }
    finally { setLoading(false); }
  };

  const del = async (id, name) => {
    if (!confirm(`Service "${name}" wirklich löschen?`)) return;
    await axios.delete(`/api/services/${id}`); load();
  };

  const f = (k) => e => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const grouped = data.reduce((acc, s) => { (acc[s.kategorie] = acc[s.kategorie] || []).push(s); return acc; }, {});

  const verfuegbar = data.filter(s => s.verfuegbar).length;
  const kategorien = new Set(data.map(s => s.kategorie)).size;
  const preise = data.filter(s => s.basispreis).map(s => Number(s.basispreis));
  const avgPreis = preise.length ? preise.reduce((a, b) => a + b, 0) / preise.length : 0;

  const features = (s) => (s.features ? String(s.features).split(/[,;]/).map(x => x.trim()).filter(Boolean) : []);

  return (
    <div className="svc-page">
      <div className="page-header">
        <div><h1>Servicekatalog</h1><p>Alle angebotenen Transport- und Logistikleistungen im Überblick</p></div>
        <div className="page-actions">
          <div className="seg-toggle">
            <button className={viewMode === 'karten' ? 'active' : ''} onClick={() => setViewMode('karten')}><i className="bi bi-grid-3x3-gap" /> Karten</button>
            <button className={viewMode === 'tabelle' ? 'active' : ''} onClick={() => setViewMode('tabelle')}><i className="bi bi-list-ul" /> Tabelle</button>
          </div>
          <button className="btn btn-primary" onClick={openNew}><i className="bi bi-plus-lg" /> Neuer Service</button>
        </div>
      </div>

      <div className="svc-stats">
        {[
          { label: 'Leistungen gesamt', value: data.length, icon: 'bi-card-list', color: '#2f5f8f', soft: '#e8f0f8' },
          { label: 'Verfügbar', value: verfuegbar, icon: 'bi-check-circle', color: '#198754', soft: '#e6f4ec' },
          { label: 'Kategorien', value: kategorien, icon: 'bi-collection', color: '#b88746', soft: '#f7efe2' },
          { label: 'Ø Basispreis', value: avgPreis ? `${avgPreis.toFixed(0)} €` : '–', icon: 'bi-cash-stack', color: '#6d4aff', soft: '#ece8ff' },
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

      <div className="svc-toolbar">
        <div className="svc-search">
          <i className="bi bi-search" />
          <input placeholder="Service nach Name oder Beschreibung suchen…" value={suche} onChange={e => setSuche(e.target.value)} />
        </div>
        <select className="filter-select" value={katFilter} onChange={e => setKatFilter(e.target.value)}>
          <option value="">Alle Kategorien</option>
          {KATEGORIEN.map(k => <option key={k}>{k}</option>)}
        </select>
      </div>

      {data.length === 0 ? (
        <div className="card"><div className="empty-state"><i className="bi bi-card-list empty-icon" /><h3>Keine Services gefunden</h3></div></div>
      ) : viewMode === 'karten' ? (
        Object.entries(grouped).map(([kat, services]) => (
          <section key={kat} className="svc-section">
            <div className="svc-section-head">
              <h3>{kat}</h3>
              <span className="svc-section-count">{services.length}</span>
            </div>
            <div className="svc-grid">
              {services.map(s => {
                const m = mode(s.transport_modus);
                const feats = features(s);
                return (
                  <article key={s.id} className={`svc-card${s.verfuegbar ? '' : ' paused'}`}>
                    <div className="svc-card-top">
                      <span className="svc-mode-badge" style={{ background: m.soft, color: m.color }}><i className={`bi ${m.icon}`} /></span>
                      <div className="svc-card-id">
                        <div className="svc-nr">{s.service_nr}</div>
                        <div className="svc-name">{s.name}</div>
                        {s.transport_modus && <span className="svc-mode-tag" style={{ color: m.color, background: m.soft }}>{s.transport_modus}</span>}
                      </div>
                      <span className={`badge ${s.verfuegbar ? 'badge-green' : 'badge-gray'}`}>{s.verfuegbar ? 'Verfügbar' : 'Pausiert'}</span>
                    </div>

                    {s.beschreibung && <p className="svc-desc">{s.beschreibung}</p>}

                    {feats.length > 0 && (
                      <div className="svc-features">
                        {feats.slice(0, 4).map((ft) => <span key={ft} className="svc-feature"><i className="bi bi-check2" /> {ft}</span>)}
                      </div>
                    )}

                    <div className="svc-card-foot">
                      <div className="svc-price-wrap">
                        <span className="svc-price">{s.basispreis ? `${Number(s.basispreis).toFixed(2)} ${s.waehrung}` : 'Auf Anfrage'}</span>
                        {s.basispreis && <span className="svc-unit">{s.einheit}</span>}
                        {s.bearbeitungszeit && <span className="svc-time"><i className="bi bi-clock-history" /> {s.bearbeitungszeit}</span>}
                      </div>
                      <div className="svc-card-actions">
                        <button className="icon-btn" title="Bearbeiten" onClick={() => openEdit(s)}><i className="bi bi-pencil" /></button>
                        <button className="icon-btn danger" title="Löschen" onClick={() => del(s.id, s.name)}><i className="bi bi-trash3" /></button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table className="pro-table">
              <thead><tr><th>Nr.</th><th>Name</th><th>Kategorie</th><th>Modus</th><th>Bearbeitung</th><th className="num">Preis</th><th>Status</th><th /></tr></thead>
              <tbody>
                {data.map(s => {
                  const m = mode(s.transport_modus);
                  return (
                    <tr key={s.id}>
                      <td className="mono">{s.service_nr}</td>
                      <td><strong>{s.name}</strong>{s.beschreibung && <div className="td-sub">{s.beschreibung.slice(0, 70)}{s.beschreibung.length > 70 ? '…' : ''}</div>}</td>
                      <td>{s.kategorie}</td>
                      <td>{s.transport_modus ? <span className="svc-mode-tag" style={{ color: m.color, background: m.soft }}><i className={`bi ${m.icon}`} /> {s.transport_modus}</span> : '–'}</td>
                      <td>{s.bearbeitungszeit || '–'}</td>
                      <td className="num">{s.basispreis ? `${Number(s.basispreis).toFixed(2)} ${s.waehrung}` : 'Auf Anfrage'}</td>
                      <td><span className={`badge ${s.verfuegbar ? 'badge-green' : 'badge-gray'}`}>{s.verfuegbar ? 'Verfügbar' : 'Pausiert'}</span></td>
                      <td><div className="row-actions"><button className="icon-btn" onClick={() => openEdit(s)}><i className="bi bi-pencil" /></button><button className="icon-btn danger" onClick={() => del(s.id, s.name)}><i className="bi bi-trash3" /></button></div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && close()}>
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title"><i className={`bi ${editId ? 'bi-pencil' : 'bi-plus-lg'}`} /> {editId ? 'Service bearbeiten' : 'Neuer Service'}</span>
              <button className="modal-close" onClick={close}><i className="bi bi-x-lg" /></button>
            </div>
            <div className="modal-body">
              <form onSubmit={save}>
                <div className="form-grid form-grid-2" style={{ marginBottom: 16 }}>
                  <div className="form-group" style={{ gridColumn: 'span 2' }}><label>Service-Name *</label><input value={form.name} onChange={f('name')} required /></div>
                  <div className="form-group"><label>Kategorie *</label><select value={form.kategorie} onChange={f('kategorie')} required>{KATEGORIEN.map(k => <option key={k}>{k}</option>)}</select></div>
                  <div className="form-group"><label>Transportmodus</label><select value={form.transport_modus} onChange={f('transport_modus')}>{['Straße','Schiene','Intermodal','Luft','See','Multimodal'].map(m => <option key={m}>{m}</option>)}</select></div>
                  <div className="form-group"><label>Basispreis</label><input type="number" step="0.01" value={form.basispreis} onChange={f('basispreis')} /></div>
                  <div className="form-group"><label>Einheit</label><input value={form.einheit} onChange={f('einheit')} placeholder="z.B. pro km, pro TEU" /></div>
                  <div className="form-group"><label>Währung</label><select value={form.waehrung} onChange={f('waehrung')}>{['EUR','USD','CHF','GBP'].map(c => <option key={c}>{c}</option>)}</select></div>
                  <div className="form-group"><label>Bearbeitungszeit</label><input value={form.bearbeitungszeit} onChange={f('bearbeitungszeit')} placeholder="z.B. 24h, 3-5 Werktage" /></div>
                  <div className="form-group" style={{ gridColumn: 'span 2' }}><label>Leistungsmerkmale (mit Komma getrennt)</label><input value={form.features} onChange={f('features')} placeholder="z.B. Sendungsverfolgung, Versichert, 24/7" /></div>
                  <div className="form-group" style={{ gridColumn: 'span 2' }}><label>Beschreibung</label><textarea value={form.beschreibung} onChange={f('beschreibung')} /></div>
                  <div className="form-group" style={{ gridColumn: 'span 2' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', textTransform: 'none', letterSpacing: 0 }}>
                      <input type="checkbox" checked={form.verfuegbar} onChange={f('verfuegbar')} style={{ width: 16, height: 16 }} />
                      <span>Service ist verfügbar</span>
                    </label>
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
