import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Transporteure from './pages/Transporteure';
import Zuege from './pages/Zuege';
// 3D-Builder samt three.js separat laden (großes Bundle nur bei Bedarf)
const ZugErstellen = lazy(() => import('./pages/ZugErstellen'));
import Vertraege from './pages/Vertraege';
import Servicekatalog from './pages/Servicekatalog';
import Routen from './pages/Routen';
import Shuttles from './pages/Shuttles';
import Intermodal from './pages/Intermodal';
import Planboard from './pages/Planboard';
import LiveZuege from './pages/LiveZuege';

function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ display:'flex',alignItems:'center',justifyContent:'center',height:'100vh',fontSize:18,color:'#64748b' }}>Laden...</div>;
  return user ? children : <Navigate to="/login" replace />;
}

function AppRoutes() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
        <Route index element={<Dashboard />} />
        <Route path="transporteure" element={<Transporteure />} />
        <Route path="zuege" element={<Zuege />} />
        <Route
          path="zuege/erstellen"
          element={(
            <Suspense fallback={<div style={{ padding: 24, color: '#64748b' }}>Lädt 3D-Editor…</div>}>
              <ZugErstellen />
            </Suspense>
          )}
        />
        <Route path="vertraege" element={<Vertraege />} />
        <Route path="planboard" element={<Planboard />} />
        <Route path="servicekatalog" element={<Servicekatalog />} />
        <Route path="routen" element={<Routen />} />
        <Route path="live-zuege" element={<LiveZuege />} />
        <Route path="shuttles" element={<Shuttles />} />
        <Route path="intermodal" element={<Intermodal />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
