import { useEffect, useState } from 'react';
import axios from 'axios';

const EMPTY = { zugnummer:'', name:'', typ:'Güterzug', betreiber:'', waggon_anzahl:'', kapazitaet_kg:'', kapazitaet_teu:'', max_geschwindigkeit:'', startbahnhof:'', zielbahnhof:'', is_shuttle:false, shuttle_frequenz:'', notizen:'' };
const TYPEN = ['ICE','IC','RE','Güterzug','KV-Shuttle','Containerzug','Getreidezug','Sonstige'];
const STATUS_FARBE = { aktiv: 'badge-green', inaktiv: 'badge-gray', wartung: 'badge-yellow', 'im Einsatz': 'badge-blue' };

export default function Zuege() {
  const [data, setData] = useState([]);
  const [suche, setSuche] = useState('');
  const [shuttleFilter, setShuttleFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = () => {
    const params = {};
    if (suche) params.suche = suche;
    if (shuttleFilter) params.is_shuttle = shuttleFilter;
    axios.get('/api/zuege', { params }).then(r => setData(r.data)).catch(console.error);
  };

  useEffect(() => { load(); }, [suche, shuttleFilter]);

  const openNew = () => { setForm(EMPTY); setEditId(null); setShowModal(true); };
  const openEdit = (row) => { setForm({ ...row, is_shuttle: !!row.is_shuttle }); setEditId(row.id); setShowModal(true); };
  const close = () => { setShowModal(false); setForm(EMPTY); setEditId(null); };

  const save = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      if (editId) await axios.put(`/api/zuege/${editId}`, form);
      else await axios.post('/api/zuege', form);
      close(); load();
    } catch (err) { alert(err.response?.data?.fehler || 'Fehler'); }
    finally { setLoading(false); }
  };

  const del = async (id, name) => {
    if (!confirm(`Zug "${name}" wirklich löschen?`)) return;
    await axios.delete(`/api/zuege/${id}`); load();
  };

  const f = (k) => e => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  return (
    <div>
      <div className="page-header">
        <div><h1>Züge & Waggons</h1><p>Schienenfahrzeuge und Shuttle-Züge verwalten</p></div>
        <button className="btn btn-primary" onClick={openNew}>➕ Neuer Zug</button>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="filters-bar">
            <input className="search-input" placeholder="🔍 Suche nach Zugnummer, Name, Betreiber..." value={suche} onChange={e => setSuche(e.target.value)} />
            <select className="filter-select" value={shuttleFilter} onChange={e => setShuttleFilter(e.target.value)}>
              <option value="">Alle Züge</option>
              <option value="true">Nur Shuttles</option>
              <option value="false">Reguläre Züge</option>
            </select>
          </div>
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{data.length} Einträge</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Zugnummer</th><th>Name</th><th>Typ</th><th>Betreiber</th><th>Waggons</th><th>Kapazität</th><th>Strecke</th><th>Shuttle</th><th>Status</th><th>Aktionen</th></tr>
            </thead>
            <tbody>
              {data.length === 0 && <tr><td colSpan={10}><div className="empty-state"><div className="empty-icon">🚂</div><h3>Keine Züge gefunden</h3></div></td></tr>}
              {data.map(row => (
                <tr key={row.id}>
                  <td><strong>{row.zugnummer}</strong></td>
                  <td>{row.name}</td>
                  <td><span className="chip">{row.typ}</span></td>
                  <td>{row.betreiber || '–'}</td>
                  <td style={{ textAlign: 'center' }}>{row.waggon_anzahl || '–'}</td>
                  <td>
                    {row.kapazitaet_kg ? <div>{(row.kapazitaet_kg/1000).toFixed(0)}t</div> : null}
                    {row.kapazitaet_teu ? <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{row.kapazitaet_teu} TEU</div> : null}
                    {!row.kapazitaet_kg && !row.kapazitaet_teu ? '–' : null}
                  </td>
                  <td style={{ fontSize: 12 }}>{row.startbahnhof && row.zielbahnhof ? <>{row.startbahnhof}<br/><span style={{ color: 'var(--text-muted)' }}>→ {row.zielbahnhof}</span></> : '–'}</td>
                  <td>{row.is_shuttle ? <><span className="badge badge-purple">🔄 Shuttle</span>{row.shuttle_frequenz && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{row.shuttle_frequenz}</div>}</> : <span className="badge badge-gray">Nein</span>}</td>
                  <td><span className={`badge ${STATUS_FARBE[row.status] || 'badge-gray'}`}>{row.status}</span></td>
                  <td><div style={{ display: 'flex', gap: 4 }}>
                    <button className="btn-icon btn" onClick={() => openEdit(row)}>✏️</button>
                    <button className="btn-icon btn" onClick={() => del(row.id, row.name)} style={{ color: 'var(--danger)' }}>🗑️</button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && close()}>
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">{editId ? '✏️ Zug bearbeiten' : '➕ Neuer Zug'}</span>
              <button className="modal-close" onClick={close}>✕</button>
            </div>
            <div className="modal-body">
              <form onSubmit={save}>
                <div className="form-grid form-grid-2" style={{ marginBottom: 16 }}>
                  <div className="form-group"><label>Zugnummer *</label><input value={form.zugnummer} onChange={f('zugnummer')} placeholder="z.B. CARGO-042" required /></div>
                  <div className="form-group"><label>Name *</label><input value={form.name} onChange={f('name')} placeholder="z.B. Cargo Shuttle Hamburg" required /></div>
                  <div className="form-group"><label>Typ *</label><select value={form.typ} onChange={f('typ')} required>{TYPEN.map(t => <option key={t}>{t}</option>)}</select></div>
                  <div className="form-group"><label>Betreiber</label><input value={form.betreiber} onChange={f('betreiber')} placeholder="z.B. DB Cargo" /></div>
                  <div className="form-group"><label>Startbahnhof</label><input value={form.startbahnhof} onChange={f('startbahnhof')} /></div>
                  <div className="form-group"><label>Zielbahnhof</label><input value={form.zielbahnhof} onChange={f('zielbahnhof')} /></div>
                  <div className="form-group"><label>Waggon-Anzahl</label><input type="number" value={form.waggon_anzahl} onChange={f('waggon_anzahl')} /></div>
                  <div className="form-group"><label>Max. Geschwindigkeit (km/h)</label><input type="number" value={form.max_geschwindigkeit} onChange={f('max_geschwindigkeit')} /></div>
                  <div className="form-group"><label>Kapazität (kg)</label><input type="number" value={form.kapazitaet_kg} onChange={f('kapazitaet_kg')} /></div>
                  <div className="form-group"><label>Kapazität (TEU)</label><input type="number" value={form.kapazitaet_teu} onChange={f('kapazitaet_teu')} /></div>
                  <div className="form-group" style={{ gridColumn: 'span 2' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                      <input type="checkbox" checked={form.is_shuttle} onChange={f('is_shuttle')} style={{ width: 16, height: 16 }} />
                      <span>Ist ein Shuttle-Zug</span>
                    </label>
                  </div>
                  {form.is_shuttle && <div className="form-group" style={{ gridColumn: 'span 2' }}><label>Shuttle-Frequenz</label><input value={form.shuttle_frequenz} onChange={f('shuttle_frequenz')} placeholder="z.B. täglich, 3x wöchentlich" /></div>}
                  {editId && <div className="form-group"><label>Status</label><select value={form.status} onChange={f('status')}><option value="aktiv">Aktiv</option><option value="inaktiv">Inaktiv</option><option value="wartung">Wartung</option><option value="im Einsatz">Im Einsatz</option></select></div>}
                  <div className="form-group" style={{ gridColumn: 'span 2' }}><label>Notizen</label><textarea value={form.notizen} onChange={f('notizen')} /></div>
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
