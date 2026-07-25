import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login } = useAuth();
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form.username, form.password);
    } catch (err) {
      setError(err.response?.data?.fehler || 'Anmeldung fehlgeschlagen');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo">
          <div className="login-mark"><i className="bi bi-train-front" aria-hidden="true" /></div>
          <h1>Transport Management System</h1>
          <p>Bitte melden Sie sich an, um fortzufahren</p>
        </div>
        {error && (
          <div className="login-error">
            <i className="bi bi-exclamation-triangle-fill" aria-hidden="true" /> {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label>Benutzername</label>
            <input
              type="text" placeholder="Benutzername eingeben"
              value={form.username} onChange={e => setForm({ ...form, username: e.target.value })}
              required autoFocus
            />
          </div>
          <div className="form-group">
            <label>Passwort</label>
            <input
              type="password" placeholder="Passwort eingeben"
              value={form.password} onChange={e => setForm({ ...form, password: e.target.value })}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary login-submit" disabled={loading}>
            <i className={`bi ${loading ? 'bi-arrow-repeat spin' : 'bi-box-arrow-in-right'}`} aria-hidden="true" />
            {loading ? ' Anmelden…' : ' Anmelden'}
          </button>
        </form>
        <div className="login-hint">
          Standard-Zugangsdaten: <strong>admin</strong> / <strong>admin123</strong>
        </div>
        <div className="login-credit">Entwickelt von Beso und Kevin</div>
      </div>
    </div>
  );
}
