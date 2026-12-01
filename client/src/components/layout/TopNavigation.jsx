import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Target, LayoutDashboard, PenTool, BarChart3, RotateCcw, History, Menu, X } from 'lucide-react';

export default function TopNavigation() {
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems = [
    { path: '/', label: 'Overview', icon: LayoutDashboard },
    { path: '/practice', label: 'Practice', icon: PenTool },
    { path: '/analytics', label: 'Analytics', icon: BarChart3 },
    { path: '/revisions', label: 'Revisions', icon: RotateCcw },
    { path: '/history', label: 'History', icon: History }
  ];

  return (
    <header className="app-header">
      <div className="header-container">
        <NavLink to="/" className="brand-section" onClick={() => setMenuOpen(false)}>
          <div className="brand-icon">
            <Target size={20} />
          </div>
          <div>
            <div className="brand-title">Prep OS</div>
            <div className="brand-subtitle">DSA Practice Intelligence</div>
          </div>
        </NavLink>

        <button
          type="button"
          className="nav-toggle"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

        <nav className={`nav-menu ${menuOpen ? 'open' : ''}`}>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
