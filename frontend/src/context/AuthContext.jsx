import { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const restoreSession = async () => {
      const token = localStorage.getItem('tms_token');
      const savedUser = localStorage.getItem('tms_user');

      if (!token || !savedUser) {
        setLoading(false);
        return;
      }

      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;

      try {
        const res = await axios.get('/api/auth/profil');
        const restoredUser = {
          ...JSON.parse(savedUser),
          ...res.data,
        };
        localStorage.setItem('tms_user', JSON.stringify(restoredUser));
        setUser(restoredUser);
      } catch (err) {
        localStorage.removeItem('tms_token');
        localStorage.removeItem('tms_user');
        delete axios.defaults.headers.common['Authorization'];
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    restoreSession();
  }, []);

  const login = async (username, password) => {
    const res = await axios.post('/api/auth/login', { username, password });
    const { token, benutzer } = res.data;
    localStorage.setItem('tms_token', token);
    localStorage.setItem('tms_user', JSON.stringify(benutzer));
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    setUser(benutzer);
    return benutzer;
  };

  const logout = () => {
    localStorage.removeItem('tms_token');
    localStorage.removeItem('tms_user');
    delete axios.defaults.headers.common['Authorization'];
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
