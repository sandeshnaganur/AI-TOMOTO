import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Bot,
  FileBarChart,
  HeartHandshake,
  History,
  Home,
  LayoutDashboard,
  Leaf,
  LogOut,
  Mail,
  Menu,
  RefreshCw,
  ScanSearch,
  User,
  X,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { LANGUAGES, localText } from '../i18n/translate';
import { formatDateTime } from '../utils/format';

/** The seven requested primary destinations, used by both sidebar and top bar. */
const NAV_ITEMS = [
  { label: 'Home', to: '/', end: true, icon: Home },
  { label: 'Detect Disease', to: '/detect', icon: ScanSearch },
  { label: 'Tomato Diseases', to: '/diseases', icon: BookOpen },
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'History', to: '/history', icon: History },
  { label: 'Reports', to: '/reports', icon: FileBarChart },
  { label: 'About Us', to: '/about', icon: HeartHandshake },
];

/** The seven requested top-level destinations, shown on every page. */
const TOP_NAV_ITEMS = NAV_ITEMS.slice(0, 7).map(({ label, to, end }) => ({ label, to, end }));

const topNavClass = ({ isActive }) => `top-nav-link${isActive ? ' active' : ''}`;

/** Existing pages stay reachable as secondary footer links. */
const SECONDARY_ITEMS = [
  { label: 'AI Assistant', to: '/assistant', icon: Bot },
  { label: 'Contact', to: '/contact', icon: Mail },
];

const navClass = ({ isActive }) => `side-link${isActive ? ' active' : ''}`;

export default function Layout() {
  const { user, isAuthenticated, logout } = useAuth();
  const { language, setLanguage, t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const location = useLocation();
  const navigate = useNavigate();

  const displayName = user?.name || user?.email || 'Farmer';
  const initial = displayName.trim().charAt(0).toUpperCase() || 'F';

  const loadNotifications = useCallback(async () => {
    if (!isAuthenticated) {
      setNotifications([]);
      return;
    }
    try {
      const { data } = await api.get('/api/notifications');
      setNotifications(Array.isArray(data?.items) ? data.items : []);
    } catch {
      // Notifications are optional UI: never let a failure break navigation.
      setNotifications([]);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  // Close transient UI whenever the route changes.
  useEffect(() => {
    setMenuOpen(false);
    setNotificationsOpen(false);
  }, [location.pathname, location.search]);

  // Escape closes the mobile drawer or the notifications panel.
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      setMenuOpen(false);
      setNotificationsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    setNotificationsOpen(false);
    navigate('/login', { replace: true });
  };

  const unreadCount = notifications.filter((item) => !item.read).length;
  const currentItem =
    NAV_ITEMS.find(
      (item) =>
        item.to === location.pathname ||
        (item.to !== '/' && location.pathname.startsWith(`${item.to}/`)),
    ) || NAV_ITEMS[0];

  return (
    <div className="app-shell">
      {menuOpen && (
        <button
          type="button"
          className="drawer-backdrop"
          aria-label="Close navigation menu"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside
        id="primary-navigation"
        className={`sidebar${menuOpen ? ' open' : ''}`}
        aria-label="Sidebar navigation"
      >
        <div className="sidebar-head">
          <Link
            to="/"
            className="brand sidebar-brand"
            aria-label={t('TomatoCare AI home')}
            data-i18n-skip
          >
            <span className="brand-icon" aria-hidden="true">
              <Leaf size={22} strokeWidth={2.3} />
            </span>
            <span className="brand-name">{t('TomatoCare AI')}</span>
          </Link>
          <button
            type="button"
            className="sidebar-close"
            aria-label="Close navigation menu"
            onClick={() => setMenuOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <div className="sidebar-scroll">
          <p className="sidebar-label">Main menu</p>
          <nav className="sidebar-nav" aria-label="Primary navigation" data-i18n-skip>
            {NAV_ITEMS.map(({ label, to, end, icon: Icon }) => (
              <NavLink key={to} to={to} end={end} className={navClass} title={t(label)}>
                <Icon size={19} strokeWidth={2} aria-hidden="true" />
                <span>{t(label)}</span>
              </NavLink>
            ))}

            {isAuthenticated ? (
              <button
                type="button"
                className="side-link side-logout"
                onClick={handleLogout}
                data-i18n-skip
              >
                <LogOut size={19} strokeWidth={2} aria-hidden="true" />
                <span>{t('Logout')}</span>
              </button>
            ) : (
              <NavLink to="/login" className={navClass} data-i18n-skip>
                <User size={19} strokeWidth={2} aria-hidden="true" />
                <span>{t('Login')}</span>
              </NavLink>
            )}
          </nav>

          <div className="sidebar-note">
            <Leaf size={16} aria-hidden="true" />
            <p>
              Early detection, better harvests. All results come from real analyses — no sample
              values are shown as live data.
            </p>
          </div>
        </div>

        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <span className="avatar" aria-hidden="true">
              {initial}
            </span>
            <div className="sidebar-user-copy">
              <span className="sidebar-user-name" title={displayName}>
                {displayName}
              </span>
              <span className="sidebar-user-role">
                {isAuthenticated ? 'Farmer account' : 'Not signed in'}
              </span>
            </div>
          </div>
          <div className="sidebar-project">
            <p data-i18n-skip>{t('TomatoCare AI')}</p>
            <p>APS College of Engineering, Bengaluru — Computer Science and Engineering</p>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-row">
          <div className="topbar-left">
            <button
              type="button"
              className="topbar-menu"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              aria-controls="primary-navigation"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
            <Link
              to="/"
              className="brand topbar-brand"
              aria-label={t('TomatoCare AI home')}
              data-i18n-skip
            >
              <span className="brand-icon" aria-hidden="true">
                <Leaf size={20} strokeWidth={2.3} />
              </span>
              <span className="brand-name">{t('TomatoCare AI')}</span>
            </Link>
            <span className="topbar-section" data-i18n-skip>
              {t(currentItem.label)}
            </span>
          </div>

          <div className="topbar-right">
            <div
              className="language-switch"
              role="group"
              aria-label={localText('Language', 'ಭಾಷೆ', language)}
              data-i18n-skip
            >
              {LANGUAGES.map(({ code, label, short }) => (
                <button
                  key={code}
                  type="button"
                  className={language === code ? 'active' : ''}
                  aria-pressed={language === code}
                  title={label}
                  onClick={() => setLanguage(code)}
                >
                  {short}
                </button>
              ))}
            </div>

            <div className="notification-wrap">
              <button
                type="button"
                className={`icon-button bell-button${notificationsOpen ? ' active' : ''}`}
                aria-label={
                  unreadCount ? `${unreadCount} unread notifications` : 'Notifications'
                }
                aria-expanded={notificationsOpen}
                onClick={() => {
                  setNotificationsOpen((open) => !open);
                  loadNotifications();
                }}
              >
                <Bell size={19} aria-hidden="true" />
                {unreadCount > 0 && <span className="bell-count">{unreadCount}</span>}
              </button>

              {notificationsOpen && (
                <div className="notification-panel" role="region" aria-label="Recent notifications">
                  <div className="notification-panel-head">
                    <strong>Notifications</strong>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={loadNotifications}
                    >
                      <RefreshCw size={13} aria-hidden="true" />
                      Refresh
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="muted notification-empty">No notifications to show.</p>
                  ) : (
                    <ul className="notification-list">
                      {notifications.slice(0, 8).map((item) => (
                        <li className={`notification-item${item.read ? '' : ' unread'}`} key={item.id}>
                          <span className="notification-dot" aria-hidden="true" />
                          <div>
                            <p className="notification-title">{item.title || item.type || 'Notice'}</p>
                            {item.message && (
                              <p className="muted text-xs">{item.message}</p>
                            )}
                            <p className="muted text-xs">{formatDateTime(item.created_at)}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div className="topbar-user">
              <span className="avatar avatar-sm" aria-hidden="true">
                {initial}
              </span>
              <span className="topbar-user-name" title={displayName}>
                {displayName}
              </span>
            </div>
          </div>
          </div>

          <nav className="top-nav" aria-label="Main navigation" data-i18n-skip>
            {TOP_NAV_ITEMS.map(({ label, to, end }) => (
              <NavLink key={to} to={to} end={end} className={topNavClass}>
                {t(label)}
              </NavLink>
            ))}
          </nav>
        </header>

        <main className="main-content">
          <Outlet key={language} />
        </main>

        <footer className="footer">
          <div className="container footer-inner">
            <div className="footer-brand">
              <p className="footer-project" data-i18n-skip>
                {t('TomatoCare AI')}
              </p>
              <p className="footer-college">
                APS College of Engineering, Bengaluru — Computer Science and Engineering
              </p>
            </div>
            <div className="footer-meta">
              <nav className="footer-links" aria-label="Secondary navigation" data-i18n-skip>
                {SECONDARY_ITEMS.map(({ label, to, icon: Icon }) => (
                  <NavLink key={to} to={to} className="footer-link">
                    <Icon size={15} aria-hidden="true" />
                    {t(label)}
                  </NavLink>
                ))}
              </nav>
              <p>Early detection, better harvests, healthier crops.</p>
              <p className="footer-copy">
                © {new Date().getFullYear()} TomatoCare AI. Built for farmers and agriculture students.
              </p>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
