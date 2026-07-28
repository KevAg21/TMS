import { useState } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NAV = [
  { section: 'Übersicht' },
  { to: '/', icon: 'bi-speedometer2', label: 'Dashboard', end: true },
  { section: 'Ressourcen' },
  { to: '/transporteure', icon: 'bi-truck', label: 'Transporteure' },
  {
    group: 'zuege',
    icon: 'bi-train-front',
    label: 'Züge & Waggons',
    children: [
      { to: '/zuege/erstellen', icon: 'bi-plus-circle', label: 'Zug erstellen' },
      { to: '/zuege', icon: 'bi-list-ul', label: 'Zugliste', end: true },
    ],
  },
  { section: 'Planung' },
  { to: '/planboard', icon: 'bi-calendar-range', label: 'Planboard' },
  { to: '/vertraege', icon: 'bi-file-earmark-text', label: 'Verträge' },
  { to: '/servicekatalog', icon: 'bi-list-check', label: 'Servicekatalog' },
  { section: 'Logistik' },
  { to: '/routen', icon: 'bi-map', label: 'Routenvisualisierung' },
  { to: '/live-zuege', icon: 'bi-broadcast-pin', label: 'Cargo Rail Monitor' },
  { to: '/shuttles', icon: 'bi-arrow-repeat', label: 'Shuttle-Züge' },
  { to: '/intermodal', icon: 'bi-diagram-3', label: 'Intermodaler Transport' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState({ zuege: true });

  const toggleGroup = (key) => setOpenGroups((current) => ({ ...current, [key]: !current[key] }));

  const pageTitle = () => {
    const path = location.pathname;
    if (path === '/') return { title: 'Dashboard', sub: 'Systemübersicht' };
    if (path === '/transporteure') return { title: 'Transporteure', sub: 'Fahrzeuge & Fahrer verwalten' };
    if (path === '/zuege/erstellen') return { title: 'Zug erstellen', sub: 'Zugkomposition zusammenstellen' };
    if (path === '/zuege') return { title: 'Züge & Waggons', sub: 'Schienenfahrzeuge verwalten' };
    if (path === '/planboard') return { title: 'Planboard', sub: 'Operative Tagesplanung' };
    if (path === '/vertraege') return { title: 'Verträge', sub: 'Vertragsmanagement' };
    if (path === '/servicekatalog') return { title: 'Servicekatalog', sub: 'Leistungen & Preise' };
    if (path === '/routen') return { title: 'Routenvisualisierung', sub: 'Strecken & Verbindungen' };
    if (path === '/live-zuege') return { title: 'Cargo Rail Monitor', sub: 'Frachtzüge, Route, Status & Telemetrie' };
    if (path === '/shuttles') return { title: 'Shuttle-Züge', sub: 'Regelmäßige Schienenverbindungen' };
    if (path === '/intermodal') return { title: 'Intermodaler Transport', sub: 'Kombinierte Verkehrsträger' };
    return { title: 'TMS', sub: '' };
  };

  const { title, sub } = pageTitle();
  const initials = user?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0,2) || 'U';

  return (
    <div className={`app-layout${collapsed ? ' sidebar-collapsed' : ''}`}>
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="brand-mark">TMS</div>
          <div className="brand-text">
            <div className="logo-title">TMS System</div>
            <div className="logo-sub">Transport Management</div>
          </div>
          <button
            className="sidebar-toggle"
            type="button"
            aria-label={collapsed ? 'Sidebar erweitern' : 'Sidebar einklappen'}
            title={collapsed ? 'Sidebar erweitern' : 'Sidebar einklappen'}
            onClick={() => setCollapsed((value) => !value)}
          >
            <i className={`bi ${collapsed ? 'bi-chevron-right' : 'bi-chevron-left'}`} aria-hidden="true" />
          </button>
        </div>
        <nav className="sidebar-nav">
          {NAV.map((item, i) => {
            if (item.section) {
              return <div key={i} className="nav-section">{item.section}</div>;
            }

            if (item.group) {
              const groupActive = item.children.some((child) => location.pathname.startsWith(child.to));
              const open = collapsed || openGroups[item.group] || groupActive;
              return (
                <div key={item.group} className={`nav-group${open ? ' open' : ''}`}>
                  <button
                    type="button"
                    className={`nav-item nav-group-toggle${groupActive ? ' active' : ''}`}
                    title={collapsed ? item.label : undefined}
                    onClick={() => toggleGroup(item.group)}
                  >
                    <i className={`nav-icon bi ${item.icon}`} aria-hidden="true" />
                    <span className="nav-label">{item.label}</span>
                    <i className="nav-chevron bi bi-chevron-down" aria-hidden="true" />
                  </button>
                  {open && (
                    <div className="nav-subitems">
                      {item.children.map((child) => (
                        <NavLink
                          key={child.to}
                          to={child.to}
                          end={child.end}
                          title={collapsed ? child.label : undefined}
                          className={({ isActive }) => `nav-item nav-subitem${isActive ? ' active' : ''}`}
                        >
                          <i className={`nav-icon bi ${child.icon}`} aria-hidden="true" />
                          <span className="nav-label">{child.label}</span>
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
              >
                <i className={`nav-icon bi ${item.icon}`} aria-hidden="true" />
                <span className="nav-label">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
        <div className="sidebar-footer">
          <div className="user-info">
            <div className="user-avatar">{initials}</div>
            <div className="user-meta">
              <div className="user-name">{user?.name}</div>
              <div className="user-role">{user?.role === 'admin' ? 'Administrator' : 'Benutzer'}</div>
            </div>
          </div>
          <button className="logout-btn" onClick={logout} title={collapsed ? 'Abmelden' : undefined}>
            <i className="bi bi-box-arrow-right" aria-hidden="true" />
            <span className="logout-label">Abmelden</span>
          </button>
        </div>
      </aside>
      <div className="main-content">
        <header className="topbar">
          <div>
            <div className="topbar-title">{title}</div>
            {sub && <div className="topbar-subtitle">{sub}</div>}
          </div>
          <div className="topbar-actions">
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {new Date().toLocaleDateString('de-DE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </span>
          </div>
        </header>
        <div className="page-body">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
