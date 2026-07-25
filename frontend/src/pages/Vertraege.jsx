import { useEffect, useState } from 'react';
import axios from 'axios';

const EMPTY = { titel:'', typ:'Rahmenvertrag', partner_name:'', partner_typ:'Versender', startdatum:'', enddatum:'', wert:'', waehrung:'EUR', transport_modus:'Straße', routen_beschreibung:'', bedingungen:'', notizen:'' };
const STATUS_FARBE = { entwurf:'badge-gray', aktiv:'badge-green', abgelaufen:'badge-red', gekuendigt:'badge-red', verhandlung:'badge-yellow' };
const MODUS_FARBE = { Straße:'badge-blue', Schiene:'badge-green', Intermodal:'badge-purple', Luft:'badge-orange', See:'badge-blue' };

export default function Vertraege() {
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
    axios.get('/api/vertraege', { params }).then(r => setData(r.data)).catch(console.error);
  };

  useEffect(() => { load(); }, [suche, statusFilter]);

  const openNew = () => { setForm(EMPTY); setEditId(null); setShowModal(true); };
  const openEdit = (row) => { setForm({ ...row }); setEditId(row.id); setShowModal(true); };
  const close = () => { setShowModal(false); setForm(EMPTY); setEditId(null); };

  const save = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      if (editId) await axios.put(`/api/vertraege/${editId}`, form);
      else await axios.post('/api/vertraege', form);
      close(); load();
    } catch (err) { alert(err.response?.data?.fehler || 'Fehler'); }
    finally { setLoading(false); }
  };

  const del = async (id, name) => {
    if (!confirm(`Vertrag "${name}" wirklich löschen?`)) return;
    await axios.delete(`/api/vertraege/${id}`); load();
  };

  const f = (k) => e => setForm({ ...form, [k]: e.target.value });
  const totalWert = data.reduce((s, v) => s + (v.wert || 0), 0);

  return (
    <div>
      <div className="page-header">
        <div><h1>Verträge</h1><p>Vertragsmanagement und -übersicht</p></div>
        <button className="btn btn-primary" onClick={openNew}>➕ Neuer Vertrag</button>
      </div>

      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 20 }}>
        {[
          { label: 'Gesamt', value: data.length, color: '#dbeafe' },
          { label: 'Aktiv', value: data.filter(v => v.status === 'aktiv').length, color: '#dcfce7' },
          { label: 'Entwurf', value: data.filter(v => v.status === 'entwurf').length, color: '#fef9c3' },
          { label: 'Gesamtwert', value: `${(totalWert/1000).toFixed(0)}k €`, color: '#f3e8ff' },
        ].map((s, i) => (
          <div key={i} className="stat-card" style={{ padding: 14 }}>
            <div style={{ background: s.color, width: 36, height: 36, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>📄</div>
            <div><div className="stat-label">{s.label}</div><div className="stat-value" style={{ fontSize: 20 }}>{s.value}</div></div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-header">
          <div className="filters-bar">
            <input className="search-input" placeholder="🔍 Suche nach Titel, Nummer, Partner..." value={suche} onChange={e => setSuche(e.target.value)} />
            <select className="filter-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="">Alle Status</option>
              <option value="entwurf">Entwurf</option>
              <option value="aktiv">Aktiv</option>
              <option value="verhandlung">Verhandlung</option>
              <option value="abgelaufen">Abgelaufen</option>
              <option value="gekuendigt">Gekündigt</option>
            </select>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Vertragsnr.</th><th>Titel</th><th>Typ</th><th>Partner</th><th>Laufzeit</th><th>Wert</th><th>Transportmodus</th><th>Status</th><th>Aktionen</th></tr>
            </thead>
            <tbody>
              {data.length === 0 && <tr><td colSpan={9}><div className="empty-state"><div className="empty-icon">📄</div><h3>Keine Verträge gefunden</h3></div></td></tr>}
              {data.map(row => (
                <tr key={row.id}>
                  <td><strong style={{ fontFamily: 'monospace', fontSize: 12 }}>{row.vertragsnummer}</strong></td>
                  <td>{row.titel}</td>
                  <td><span className="chip">{row.typ}</span></td>
                  <td>{row.partner_name || '–'}{row.partner_typ && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{row.partner_typ}</div>}</td>
                  <td style={{ fontSize: 12 }}>{row.startdatum || '–'}<br/><span style={{ color: 'var(--text-muted)' }}>bis {row.enddatum || '–'}</span></td>
                  <td>{row.wert ? <strong>{row.wert.toLocaleString('de')} {row.waehrung}</strong> : '–'}</td>
                  <td>{row.transport_modus ? <span className={`badge ${MODUS_FARBE[row.transport_modus] || 'badge-gray'}`}>{row.transport_modus}</span> : '–'}</td>
                  <td><span className={`badge ${STATUS_FARBE[row.status] || 'badge-gray'}`}>{row.status}</span></td>
                  <td><div style={{ display: 'flex', gap: 4 }}>
                    <button className="btn-icon btn" onClick={() => openEdit(row)}>✏️</button>
                    <button className="btn-icon btn" onClick={() => del(row.id, row.titel)} style={{ color: 'var(--danger)' }}>🗑️</button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && close()}>
          <div className="modal" style={{ maxWidth: 760 }}>
            <div className="modal-header">
              <span className="modal-title">{editId ? '✏️ Vertrag bearbeiten' : '➕ Neuer Vertrag'}</span>
              <button className="modal-close" onClick={close}>✕</button>
            </div>
            <div className="modal-body">
              <form onSubmit={save}>
                <div className="form-grid form-grid-2" style={{ marginBottom: 16 }}>
                  <div className="form-group" style={{ gridColumn: 'span 2' }}><label>Vertragsbezeichnung *</label><input value={form.titel} onChange={f('titel')} placeholder="z.B. Jahresvertrag Stückgut DE" required /></div>
                  <div className="form-group"><label>Vertragstyp *</label>
                    <select value={form.typ} onChange={f('typ')} required>
                      {['Rahmenvertrag','Einzelvertrag','Kooperationsvertrag','Unterfrachtführervertrag','Sonstige'].map(t => <option key={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="form-group"><label>Transportmodus</label>
                    <select value={form.transport_modus} onChange={f('transport_modus')}>
                      {['Straße','Schiene','Intermodal','Luft','See','Multimodal'].map(t => <option key={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="form-group"><label>Partner/Unternehmen</label><input value={form.partner_name} onChange={f('partner_name')} placeholder="Firmenname" /></div>
                  <div className="form-group"><label>Partner-Typ</label>
                    <select value={form.partner_typ} onChange={f('partner_typ')}>
                      {['Versender','Empfänger','Verlader','Unterfrachtführer','Spediteur','Sonstige'].map(t => <option key={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="form-group"><label>Startdatum</label><input type="date" value={form.startdatum} onChange={f('startdatum')} /></div>
                  <div className="form-group"><label>Enddatum</label><input type="date" value={form.enddatum} onChange={f('enddatum')} /></div>
                  <div className="form-group"><label>Vertragswert</label><input type="number" value={form.wert} onChange={f('wert')} placeholder="0.00" /></div>
                  <div className="form-group"><label>Währung</label>
                    <select value={form.waehrung} onChange={f('waehrung')}>
                      {['EUR','USD','CHF','GBP'].map(t => <option key={t}>{t}</option>)}
                    </select>
                  </div>
                  {editId && <div className="form-group"><label>Status</label>
                    <select value={form.status} onChange={f('status')}>
                      {['entwurf','verhandlung','aktiv','abgelaufen','gekuendigt'].map(t => <option key={t}>{t}</option>)}
                    </select>
                  </div>}
                  <div className="form-group" style={{ gridColumn: 'span 2' }}><label>Routenbeschreibung</label><input value={form.routen_beschreibung} onChange={f('routen_beschreibung')} placeholder="z.B. Hamburg → München, täglich" /></div>
                  <div className="form-group" style={{ gridColumn: 'span 2' }}><label>Bedingungen</label><textarea value={form.bedingungen} onChange={f('bedingungen')} placeholder="Vertragskonditionen und Sondervereinbarungen..." /></div>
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
