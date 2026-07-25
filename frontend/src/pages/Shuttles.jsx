import { useEffect, useState } from 'react';
import axios from 'axios';

const EMPTY = { name:'', zug_id:'', start_bahnhof:'', start_lat:'', start_lng:'', ziel_bahnhof:'', ziel_lat:'', ziel_lng:'', frequenz:'täglich', abfahrtszeiten:[], kapazitaet_teu:'', auslastung_prozent:'', preis_pro_teu:'' };

function AuslastungsBar({ value }) {
  const pct = Number(value) || 0;
  const color = pct >= 90 ? '#ef4444' : pct >= 70 ? '#f59e0b' : '#10b981';
  const cls = pct >= 90 ? 'auslastung-high' : pct >= 70 ? 'auslastung-med' : 'auslastung-low';
  return (
    <div style={{ minWidth: 120 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
        <span className={`${cls}`} style={{ fontSize: 13, fontWeight: 700 }}>{pct}%</span>
      </div>
      <div className="progress-bar"><div className="progress-fill" style={{ width: `${pct}%`, background: color }} /></div>
    </div>
  );
}

export default function Shuttles() {
  const [data, setData] = useState([]);
  const [zuege, setZuege] = useState([]);
  const [suche, setSuche] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [newzeit, setNewzeit] = useState('');

  const load = () => {
    const params = {}; if (suche) params.suche = suche;
    axios.get('/api/shuttles', { params }).then(r => setData(r.data)).catch(console.error);
    axios.get('/api/zuege', { params: { is_shuttle: 'true' } }).then(r => setZuege(r.data)).catch(console.error);
  };

  useEffect(() => { load(); }, [suche]);

  const openNew = () => { setForm(EMPTY); setEditId(null); setShowModal(true); };
  const openEdit = (row) => { setForm({ ...row, abfahrtszeiten: row.abfahrtszeiten || [] }); setEditId(row.id); setShowModal(true); };
  const close = () => { setShowModal(false); setForm(EMPTY); setEditId(null); };

  const addZeit = () => {
    if (!newzeit) return;
    setForm({ ...form, abfahrtszeiten: [...form.abfahrtszeiten, newzeit].sort() });
    setNewzeit('');
  };

  const removeZeit = (t) => setForm({ ...form, abfahrtszeiten: form.abfahrtszeiten.filter(z => z !== t) });

  const save = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      if (editId) await axios.put(`/api/shuttles/${editId}`, form);
      else await axios.post('/api/shuttles', form);
      close(); load();
    } catch (err) { alert(err.response?.data?.fehler || 'Fehler'); }
    finally { setLoading(false); }
  };

  const del = async (id, name) => {
    if (!confirm(`Shuttle "${name}" löschen?`)) return;
    await axios.delete(`/api/shuttles/${id}`); load();
  };

  const f = (k) => e => setForm({ ...form, [k]: e.target.value });

  const avgAuslastung = data.length ? Math.round(data.reduce((s,d) => s + Number(d.auslastung_prozent||0), 0) / data.length) : 0;

  return (
    <div>
      <div className="page-header">
        <div><h1>Shuttle-Züge</h1><p>Regelmäßige Schienenverbindungen verwalten</p></div>
        <button className="btn btn-primary" onClick={openNew}>➕ Neuer Shuttle</button>
      </div>

      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 20 }}>
        {[
          { icon:'🔄', label:'Shuttles gesamt', value: data.length, color:'#dbeafe' },
          { icon:'✅', label:'Aktiv', value: data.filter(d=>d.status==='aktiv').length, color:'#dcfce7' },
          { icon:'📦', label:'Ø Auslastung', value: `${avgAuslastung}%`, color: avgAuslastung>85?'#fee2e2':avgAuslastung>65?'#fef9c3':'#dcfce7' },
          { icon:'🏷️', label:'Ø Preis/TEU', value: data.length ? `${Math.round(data.reduce((s,d)=>s+(d.preis_pro_teu||0),0)/data.length)} €` : '–', color:'#f3e8ff' },
        ].map((s,i) => (
          <div key={i} className="stat-card" style={{ padding: 14 }}>
            <div style={{ background: s.color, width: 40, height: 40, borderRadius: 8, display:'flex', alignItems:'center', justifyContent:'center', fontSize: 20 }}>{s.icon}</div>
            <div><div className="stat-label">{s.label}</div><div className="stat-value" style={{ fontSize: 20 }}>{s.value}</div></div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-header">
          <div className="filters-bar">
            <input className="search-input" placeholder="🔍 Shuttle, Bahnhof suchen..." value={suche} onChange={e => setSuche(e.target.value)} />
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Shuttle-Name</th><th>Start</th><th>Ziel</th><th>Frequenz</th><th>Abfahrten</th><th>Kapazität</th><th>Auslastung</th><th>Preis/TEU</th><th>Status</th><th>Aktionen</th></tr>
            </thead>
            <tbody>
              {data.length === 0 && <tr><td colSpan={10}><div className="empty-state"><div className="empty-icon">🔄</div><h3>Keine Shuttles gefunden</h3></div></td></tr>}
              {data.map(row => (
                <tr key={row.id}>
                  <td><strong>{row.name}</strong></td>
                  <td style={{ fontSize: 13 }}>🚉 {row.start_bahnhof}</td>
                  <td style={{ fontSize: 13 }}>🏁 {row.ziel_bahnhof}</td>
                  <td><span className="badge badge-purple">{row.frequenz}</span></td>
                  <td>
                    {row.abfahrtszeiten?.length > 0 ? (
                      <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                        {row.abfahrtszeiten.map(t => <span key={t} className="chip" style={{ fontSize: 11 }}>🕐 {t}</span>)}
                      </div>
                    ) : '–'}
                  </td>
                  <td>{row.kapazitaet_teu ? <>{row.kapazitaet_teu} <span style={{ fontSize: 11, color:'var(--text-muted)' }}>TEU</span></> : '–'}</td>
                  <td><AuslastungsBar value={row.auslastung_prozent} /></td>
                  <td>{row.preis_pro_teu ? <strong>{row.preis_pro_teu.toLocaleString('de')} €</strong> : '–'}</td>
                  <td><span className={`badge ${row.status==='aktiv'?'badge-green':'badge-gray'}`}>{row.status}</span></td>
                  <td><div style={{ display:'flex', gap:4 }}>
                    <button className="btn-icon btn" onClick={() => openEdit(row)}>✏️</button>
                    <button className="btn-icon btn" onClick={() => del(row.id, row.name)} style={{ color:'var(--danger)' }}>🗑️</button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && close()}>
          <div className="modal" style={{ maxWidth: 720 }}>
            <div className="modal-header">
              <span className="modal-title">{editId ? '✏️ Shuttle bearbeiten' : '➕ Neuer Shuttle'}</span>
              <button className="modal-close" onClick={close}>✕</button>
            </div>
            <div className="modal-body">
              <form onSubmit={save}>
                <div className="form-grid form-grid-2" style={{ marginBottom: 16 }}>
                  <div className="form-group" style={{ gridColumn:'span 2' }}><label>Shuttle-Name *</label><input value={form.name} onChange={f('name')} placeholder="z.B. HUPAC Shuttle DE-IT" required /></div>
                  <div className="form-group" style={{ gridColumn:'span 2' }}>
                    <label>Verknüpfter Zug (optional)</label>
                    <select value={form.zug_id} onChange={f('zug_id')}>
                      <option value="">– Keinen Zug verknüpfen –</option>
                      {zuege.map(z => <option key={z.id} value={z.id}>{z.zugnummer} – {z.name}</option>)}
                    </select>
                  </div>
                  <div className="form-group"><label>Startbahnhof *</label><input value={form.start_bahnhof} onChange={f('start_bahnhof')} required /></div>
                  <div className="form-group"><label>Zielbahnhof *</label><input value={form.ziel_bahnhof} onChange={f('ziel_bahnhof')} required /></div>
                  <div className="form-group"><label>Start Lat</label><input type="number" step="0.0001" value={form.start_lat} onChange={f('start_lat')} /></div>
                  <div className="form-group"><label>Start Lng</label><input type="number" step="0.0001" value={form.start_lng} onChange={f('start_lng')} /></div>
                  <div className="form-group"><label>Ziel Lat</label><input type="number" step="0.0001" value={form.ziel_lat} onChange={f('ziel_lat')} /></div>
                  <div className="form-group"><label>Ziel Lng</label><input type="number" step="0.0001" value={form.ziel_lng} onChange={f('ziel_lng')} /></div>
                  <div className="form-group"><label>Frequenz *</label>
                    <select value={form.frequenz} onChange={f('frequenz')} required>
                      {['täglich','2x täglich','3x wöchentlich','wöchentlich','Auf Anfrage'].map(f => <option key={f}>{f}</option>)}
                    </select>
                  </div>
                  <div className="form-group"><label>Kapazität (TEU)</label><input type="number" value={form.kapazitaet_teu} onChange={f('kapazitaet_teu')} /></div>
                  <div className="form-group"><label>Auslastung (%)</label><input type="number" min="0" max="100" value={form.auslastung_prozent} onChange={f('auslastung_prozent')} /></div>
                  <div className="form-group"><label>Preis pro TEU (€)</label><input type="number" value={form.preis_pro_teu} onChange={f('preis_pro_teu')} /></div>

                  <div className="form-group" style={{ gridColumn:'span 2' }}>
                    <label>Abfahrtszeiten</label>
                    <div style={{ display:'flex', gap:8, marginBottom:8 }}>
                      <input type="time" value={newzeit} onChange={e => setNewzeit(e.target.value)} style={{ padding:'7px 10px', border:'1px solid var(--border)', borderRadius:7 }} />
                      <button type="button" className="btn btn-secondary btn-sm" onClick={addZeit}>+ Hinzufügen</button>
                    </div>
                    <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
                      {form.abfahrtszeiten.map(t => (
                        <span key={t} className="chip" style={{ cursor:'pointer' }} onClick={() => removeZeit(t)}>🕐 {t} ✕</span>
                      ))}
                    </div>
                  </div>

                  {editId && <div className="form-group"><label>Status</label><select value={form.status} onChange={f('status')}><option value="aktiv">Aktiv</option><option value="inaktiv">Inaktiv</option><option value="pausiert">Pausiert</option></select></div>}
                </div>
                <div className="form-actions">
                  <button type="button" className="btn btn-secondary" onClick={close}>Abbrechen</button>
                  <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? '⏳' : '💾 Speichern'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
