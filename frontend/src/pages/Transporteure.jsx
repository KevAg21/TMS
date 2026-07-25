import { useEffect, useState } from 'react';
import axios from 'axios';

const EMPTY = { name:'', typ:'LKW', lizenz_nr:'', fahrzeug_typ:'', kapazitaet_kg:'', kapazitaet_m3:'', kennzeichen:'', fahrer_name:'', fahrer_telefon:'', strasse:'', plz:'', ort:'', land:'Deutschland', notizen:'' };
const TYPEN = ['LKW', 'Kühlfahrzeug', 'Sattelzug', 'Flatbed', 'Tanker', 'Containerfahrzeug', 'Sonstige'];
const STATUS_FARBE = { aktiv: 'badge-green', inaktiv: 'badge-gray', wartung: 'badge-yellow', unterwegs: 'badge-blue' };

export default function Transporteure() {
  const [data, setData] = useState([]);
  const [suche, setSuche] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = () => {
    const params = {};
    if (suche) params.suche = suche;
    if (statusFilter) params.status = statusFilter;
    axios.get('/api/transporteure', { params }).then(r => setData(r.data)).catch(console.error);
  };

  useEffect(() => { load(); }, [suche, statusFilter]);

  const openNew = () => { setForm(EMPTY); setEditId(null); setShowModal(true); };
  const openEdit = (row) => { setForm({ ...row }); setEditId(row.id); setShowModal(true); };
  const close = () => { setShowModal(false); setForm(EMPTY); setEditId(null); };

  const save = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      if (editId) await axios.put(`/api/transporteure/${editId}`, form);
      else await axios.post('/api/transporteure', form);
      close(); load();
    } catch (err) { alert(err.response?.data?.fehler || 'Fehler beim Speichern'); }
    finally { setLoading(false); }
  };

  const del = async (id, name) => {
    if (!confirm(`Transporteur "${name}" wirklich löschen?`)) return;
    await axios.delete(`/api/transporteure/${id}`);
    load();
  };

  const f = (k) => e => setForm({ ...form, [k]: e.target.value });

  return (
    <div>
      <div className="page-header">
        <div><h1>Transporteure</h1><p>Fahrzeuge und Fahrer verwalten</p></div>
        <button className="btn btn-primary" onClick={openNew}>➕ Neuer Transporteur</button>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="filters-bar">
            <input className="search-input" placeholder="🔍 Suche nach Name, Fahrer, Kennzeichen..." value={suche} onChange={e => setSuche(e.target.value)} />
            <select className="filter-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="">Alle Status</option>
              <option value="aktiv">Aktiv</option>
              <option value="inaktiv">Inaktiv</option>
              <option value="wartung">Wartung</option>
              <option value="unterwegs">Unterwegs</option>
            </select>
          </div>
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{data.length} Einträge</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name / Unternehmen</th>
                <th>Typ</th>
                <th>Fahrzeugtyp</th>
                <th>Kennzeichen</th>
                <th>Fahrer</th>
                <th>Kapazität</th>
                <th>Standort</th>
                <th>Status</th>
                <th>Aktionen</th>
              </tr>
            </thead>
            <tbody>
              {data.length === 0 && <tr><td colSpan={9}><div className="empty-state"><div className="empty-icon">🚛</div><h3>Keine Transporteure gefunden</h3></div></td></tr>}
              {data.map(row => (
                <tr key={row.id}>
                  <td><strong>{row.name}</strong>{row.lizenz_nr && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Liz: {row.lizenz_nr}</div>}</td>
                  <td>{row.typ}</td>
                  <td>{row.fahrzeug_typ || '–'}</td>
                  <td><span className="chip">{row.kennzeichen || '–'}</span></td>
                  <td>{row.fahrer_name || '–'}{row.fahrer_telefon && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{row.fahrer_telefon}</div>}</td>
                  <td>{row.kapazitaet_kg ? `${row.kapazitaet_kg.toLocaleString('de')} kg` : '–'}{row.kapazitaet_m3 && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{row.kapazitaet_m3} m³</div>}</td>
                  <td>{[row.ort, row.land].filter(Boolean).join(', ') || '–'}</td>
                  <td><span className={`badge ${STATUS_FARBE[row.status] || 'badge-gray'}`}>{row.status}</span></td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="btn-icon btn" onClick={() => openEdit(row)} title="Bearbeiten">✏️</button>
                      <button className="btn-icon btn" onClick={() => del(row.id, row.name)} title="Löschen" style={{ color: 'var(--danger)' }}>🗑️</button>
                    </div>
                  </td>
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
              <span className="modal-title">{editId ? '✏️ Transporteur bearbeiten' : '➕ Neuer Transporteur'}</span>
              <button className="modal-close" onClick={close}>✕</button>
            </div>
            <div className="modal-body">
              <form onSubmit={save}>
                <div className="form-grid form-grid-2" style={{ marginBottom: 16 }}>
                  <div className="form-group" style={{ gridColumn: 'span 2' }}>
                    <label>Unternehmensname *</label>
                    <input value={form.name} onChange={f('name')} placeholder="z.B. Müller Transport GmbH" required />
                  </div>
                  <div className="form-group"><label>Fahrzeugtyp *</label>
                    <select value={form.typ} onChange={f('typ')} required>
                      {TYPEN.map(t => <option key={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="form-group"><label>Fahrzeugbezeichnung</label><input value={form.fahrzeug_typ} onChange={f('fahrzeug_typ')} placeholder="z.B. Sattelzug 40t" /></div>
                  <div className="form-group"><label>Lizenznummer</label><input value={form.lizenz_nr} onChange={f('lizenz_nr')} placeholder="z.B. DE-12345" /></div>
                  <div className="form-group"><label>Kennzeichen</label><input value={form.kennzeichen} onChange={f('kennzeichen')} placeholder="z.B. MH-AB-123" /></div>
                  <div className="form-group"><label>Kapazität (kg)</label><input type="number" value={form.kapazitaet_kg} onChange={f('kapazitaet_kg')} placeholder="z.B. 24000" /></div>
                  <div className="form-group"><label>Kapazität (m³)</label><input type="number" value={form.kapazitaet_m3} onChange={f('kapazitaet_m3')} placeholder="z.B. 90" /></div>
                  <div className="form-group"><label>Fahrername</label><input value={form.fahrer_name} onChange={f('fahrer_name')} placeholder="Vor- und Nachname" /></div>
                  <div className="form-group"><label>Fahrer-Telefon</label><input value={form.fahrer_telefon} onChange={f('fahrer_telefon')} placeholder="+49 ..." /></div>
                  <div className="form-group"><label>Straße</label><input value={form.strasse} onChange={f('strasse')} /></div>
                  <div className="form-group"><label>PLZ</label><input value={form.plz} onChange={f('plz')} /></div>
                  <div className="form-group"><label>Ort</label><input value={form.ort} onChange={f('ort')} /></div>
                  <div className="form-group"><label>Land</label><input value={form.land} onChange={f('land')} /></div>
                  {editId && <div className="form-group"><label>Status</label>
                    <select value={form.status} onChange={f('status')}>
                      <option value="aktiv">Aktiv</option>
                      <option value="inaktiv">Inaktiv</option>
                      <option value="wartung">Wartung</option>
                      <option value="unterwegs">Unterwegs</option>
                    </select>
                  </div>}
                  <div className="form-group" style={{ gridColumn: 'span 2' }}><label>Notizen</label><textarea value={form.notizen} onChange={f('notizen')} /></div>
                </div>
                <div className="form-actions">
                  <button type="button" className="btn btn-secondary" onClick={close}>Abbrechen</button>
                  <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? '⏳ Speichern...' : '💾 Speichern'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
