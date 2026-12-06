import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  CalendarDays,
  CheckCircle2,
  CircleHelp,
  Inbox,
  LayoutDashboard,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Save,
  ScanSearch,
  Sprout,
  User,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../api/client';
import Loader from '../components/Loader';
import PageHeader from '../components/PageHeader';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { translateText } from '../i18n/translate';
import { diseaseDisplayName } from '../utils/diseaseDisplay';
import { formatDate, formatDateTime, percent, titleCase } from '../utils/format';

const PIE_COLORS = {
  Healthy: '#16a34a',
  Diseased: '#dc2626',
  Uncertain: '#d97706',
};

function errorMessage(error, fallback) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (detail?.message) return detail.message;
  return error?.response?.data?.message || error?.message || fallback;
}

function valueOrNA(value) {
  if (value === null || value === undefined || value === '') return 'Not Available';
  return value;
}

function StatCard({ Icon, label, value, tone }) {
  return (
    <article className={`card stat-card stat-${tone}`}>
      <div className="stat-card-top">
        <span className="stat-icon" aria-hidden="true">
          <Icon size={23} strokeWidth={2.1} />
        </span>
      </div>
      <p className="stat-value">{value}</p>
      <p className="stat-label">{label}</p>
    </article>
  );
}

export default function Dashboard() {
  const { user, updateProfile } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [farmSummary, setFarmSummary] = useState(null);
  const [notifications, setNotifications] = useState([]);

  const [editing, setEditing] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    farm_location: user?.farm_location || '',
  });
  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileNotice, setProfileNotice] = useState('');

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data: stats } = await api.get('/api/stats');
      setData(stats);
    } catch (err) {
      setError(errorMessage(err, 'Could not load your statistics. Please try again.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  // Farm and notification cards use only real returned data; failures are tolerated.
  useEffect(() => {
    let active = true;
    api
      .get('/api/farm/summary')
      .then(({ data: summary }) => {
        if (active) setFarmSummary(summary || null);
      })
      .catch(() => {
        if (active) setFarmSummary(null);
      });
    api
      .get('/api/notifications')
      .then(({ data: noticeData }) => {
        if (active) {
          setNotifications(Array.isArray(noticeData?.items) ? noticeData.items : []);
        }
      })
      .catch(() => {
        if (active) setNotifications([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const openEditor = () => {
    setProfileForm({
      name: user?.name || '',
      phone: user?.phone || '',
      farm_location: user?.farm_location || '',
    });
    setProfileError('');
    setProfileNotice('');
    setEditing(true);
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setProfileError('');
    setProfileNotice('');
    if (!profileForm.name.trim()) {
      setProfileError('Please enter your name.');
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        name: profileForm.name.trim(),
        phone: profileForm.phone.trim() || null,
        farm_location: profileForm.farm_location.trim() || null,
      });
      setProfileNotice('Profile updated.');
      setEditing(false);
    } catch (err) {
      setProfileError(errorMessage(err, 'Could not update your profile. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const pieData = [
    { name: 'Healthy', value: Number(data?.healthy) || 0 },
    { name: 'Diseased', value: Number(data?.diseased) || 0 },
    { name: 'Uncertain', value: Number(data?.uncertain) || 0 },
  ].filter((entry) => entry.value > 0);

  const distribution = Array.isArray(data?.distribution) ? data.distribution : [];
  const recent = Array.isArray(data?.recent) ? data.recent : [];
  const total = Number(data?.total) || 0;
  const hasFarmReadings = Number(farmSummary?.reading_count) > 0 || Boolean(farmSummary?.latest);
  const unreadCount = notifications.filter((item) => !item.read).length;

  return (
    <div className="dashboard-page">
      <PageHeader
        eyebrow="Your overview"
        title={`${translateText('Hello, ')}${user?.name?.split(' ')[0] || 'farmer'}`}
        description="A quick look at your tomato crop analyses and recent activity."
        icon={LayoutDashboard}
        actions={
          <Link className="btn btn-primary" to="/detect">
            <Plus size={17} aria-hidden="true" />
            Detect a New Leaf
          </Link>
        }
      />

      {error && (
        <div className="alert alert-error mb-4" role="alert">
          <div className="alert-row">
            <span>{error}</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={loadStats}>
              <RefreshCw size={15} aria-hidden="true" />
              Retry
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <Loader page label="Loading your dashboard…" />
      ) : (
        <>
          <div className="grid grid-4 dash-stats">
            <StatCard Icon={ScanSearch} label="Total leaves analyzed" value={total} tone="total" />
            <StatCard Icon={CheckCircle2} label="Healthy leaves" value={data?.healthy ?? 0} tone="healthy" />
            <StatCard Icon={AlertTriangle} label="Diseased leaves" value={data?.diseased ?? 0} tone="diseased" />
            <StatCard Icon={CircleHelp} label="Uncertain results" value={data?.uncertain ?? 0} tone="uncertain" />
          </div>

          {total === 0 ? (
            <div className="card dash-empty">
              <span className="empty-icon" aria-hidden="true">
                <Inbox size={34} />
              </span>
              <h2>No analyses yet</h2>
              <p className="muted">
                Analyze your first tomato leaf to start building a picture of your crop health.
              </p>
              <Link className="btn btn-primary" to="/detect">
                <ScanSearch size={17} aria-hidden="true" />
                Analyze a leaf
              </Link>
            </div>
          ) : (
            <>
              <div className="grid grid-2 dash-charts">
                <article className="card chart-card">
                  <div className="card-header">
                    <div>
                      <h2 className="card-title">Healthy vs Diseased</h2>
                      <p className="muted text-xs mt-1">Based on your saved analyses</p>
                    </div>
                    <Activity size={19} aria-hidden="true" className="chart-header-icon" />
                  </div>
                  <div className="card-body">
                    <div className="chart-wrap">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={58}
                            outerRadius={92}
                            paddingAngle={3}
                            stroke="none"
                          >
                            {pieData.map((entry) => (
                              <Cell
                                key={entry.name}
                                fill={PIE_COLORS[entry.name] || '#6b7280'}
                              />
                            ))}
                          </Pie>
                          <Tooltip formatter={(value, name) => [`${value} leaves`, name]} />
                          <Legend iconType="circle" iconSize={9} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <p className="chart-summary">
                      <strong>{percent(data?.healthy_pct)}</strong> healthy ·{' '}
                      <strong>{percent(data?.diseased_pct)}</strong> diseased
                    </p>
                  </div>
                </article>

                <article className="card chart-card">
                  <div className="card-header">
                    <div>
                      <h2 className="card-title">Disease distribution</h2>
                      <p className="muted text-xs mt-1">Detected classes across all analyses</p>
                    </div>
                    <BarChart3 size={19} aria-hidden="true" className="chart-header-icon" />
                  </div>
                  <div className="card-body">
                    {distribution.length ? (
                      <div className="chart-wrap">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={distribution}
                            margin={{ top: 8, right: 8, left: -18, bottom: 4 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf2ef" />
                            <XAxis
                              dataKey={(entry) => entry.display_name || entry.name}
                              tick={{ fontSize: 11, fill: '#6b7280' }}
                              interval={0}
                              angle={-18}
                              textAnchor="end"
                              height={62}
                            />
                            <YAxis
                              allowDecimals={false}
                              tick={{ fontSize: 11, fill: '#6b7280' }}
                            />
                            <Tooltip
                              cursor={{ fill: 'rgba(22, 163, 74, 0.06)' }}
                              formatter={(value) => [`${value} leaves`, 'Count']}
                            />
                            <Bar dataKey="count" name="Count" radius={[6, 6, 0, 0]}>
                              {distribution.map((entry) => (
                                <Cell
                                  key={entry.name}
                                  fill={entry.name === 'Healthy' ? '#16a34a' : '#dc2626'}
                                />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <p className="muted chart-empty">No class breakdown available yet.</p>
                    )}
                  </div>
                </article>
              </div>

              <div className="grid dash-lower">
                <article className="card recent-card">
                  <div className="card-header">
                    <h2 className="card-title">Recent activity</h2>
                    <Link className="btn btn-ghost btn-sm" to="/history">
                      View all
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                  <div className="card-body">
                    {recent.length ? (
                      <ul className="recent-list">
                        {recent.map((item) => (
                          <li className="recent-item" key={item.id}>
                            <span className="recent-dot" aria-hidden="true" />
                            <div className="recent-item-info">
                              <p className="recent-item-title">
                                {item.prediction ? diseaseDisplayName(item.prediction) : 'Uncertain result'}
                              </p>
                              <p className="muted text-xs" data-i18n-skip>
                                {formatDateTime(item.created_at)} · {translateText('Confidence: ')}{percent(item.confidence)}
                              </p>
                            </div>
                            <StatusBadge status={item.status} />
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="muted">No recent analyses to show.</p>
                    )}
                  </div>
                </article>

                <article className="card profile-card">
                  <div className="card-header">
                    <h2 className="card-title">Farmer profile</h2>
                    {!editing && (
                      <button type="button" className="btn btn-outline btn-sm" onClick={openEditor}>
                        <Pencil size={14} aria-hidden="true" />
                        Edit profile
                      </button>
                    )}
                    {editing && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          setEditing(false);
                          setProfileError('');
                          setProfileNotice('');
                        }}
                        disabled={saving}
                      >
                        <X size={14} aria-hidden="true" />
                        Cancel
                      </button>
                    )}
                  </div>
                  <div className="card-body">
                    {profileError && (
                      <div className="alert alert-error mb-3" role="alert">
                        {profileError}
                      </div>
                    )}
                    {profileNotice && (
                      <div className="alert alert-success mb-3" role="status">
                        {profileNotice}
                      </div>
                    )}

                    {editing ? (
                      <form className="profile-form" onSubmit={handleProfileSubmit} noValidate>
                        <div className="form-group">
                          <label className="label" htmlFor="profile-name">
                            Name
                          </label>
                          <input
                            id="profile-name"
                            className="input"
                            type="text"
                            value={profileForm.name}
                            onChange={(event) =>
                              setProfileForm((form) => ({ ...form, name: event.target.value }))
                            }
                            required
                          />
                        </div>
                        <div className="form-group">
                          <label className="label" htmlFor="profile-phone">
                            Phone
                          </label>
                          <input
                            id="profile-phone"
                            className="input"
                            type="tel"
                            placeholder="Not provided"
                            value={profileForm.phone}
                            onChange={(event) =>
                              setProfileForm((form) => ({ ...form, phone: event.target.value }))
                            }
                          />
                        </div>
                        <div className="form-group">
                          <label className="label" htmlFor="profile-location">
                            Farm location
                          </label>
                          <input
                            id="profile-location"
                            className="input"
                            type="text"
                            placeholder="Not provided"
                            value={profileForm.farm_location}
                            onChange={(event) =>
                              setProfileForm((form) => ({
                                ...form,
                                farm_location: event.target.value,
                              }))
                            }
                          />
                        </div>
                        {saving && <Loader label="Saving changes…" />}
                        <button
                          type="submit"
                          className="btn btn-primary btn-block"
                          disabled={saving}
                        >
                          <Save size={16} aria-hidden="true" />
                          Save changes
                        </button>
                      </form>
                    ) : (
                      <dl className="profile-fields">
                        <div className="profile-field">
                          <dt>
                            <User size={16} aria-hidden="true" /> Name
                          </dt>
                          <dd>{user?.name || '—'}</dd>
                        </div>
                        <div className="profile-field">
                          <dt>
                            <Mail size={16} aria-hidden="true" /> Email
                          </dt>
                          <dd>{user?.email || '—'}</dd>
                        </div>
                        <div className="profile-field">
                          <dt>
                            <Phone size={16} aria-hidden="true" /> Phone
                          </dt>
                          <dd>{user?.phone || '—'}</dd>
                        </div>
                        <div className="profile-field">
                          <dt>
                            <MapPin size={16} aria-hidden="true" /> Farm location
                          </dt>
                          <dd>{user?.farm_location || '—'}</dd>
                        </div>
                        <div className="profile-field">
                          <dt>
                            <CalendarDays size={16} aria-hidden="true" /> Member since
                          </dt>
                          <dd>{formatDate(user?.created_at)}</dd>
                        </div>
                      </dl>
                    )}
                  </div>
                </article>
              </div>
            </>
          )}

          <div className="grid grid-2 dash-extra">
            <article className="card dash-farm-card">
              <div className="card-header">
                <h2 className="card-title">
                  <Sprout size={17} aria-hidden="true" />
                  Farm monitoring overview
                </h2>
                <Link className="btn btn-ghost btn-sm" to="/farm">
                  Open
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
              <div className="card-body">
                {!hasFarmReadings ? (
                  <p className="muted">No manual or sample readings recorded yet.</p>
                ) : (
                  <>
                    <p className="muted text-xs mb-3" data-i18n-skip>
                      {translateText('Latest: ')}{formatDateTime(farmSummary?.latest?.recorded_at)}
                      {farmSummary?.latest?.source
                        ? ` · ${titleCase(farmSummary.latest.source)}`
                        : ''}
                    </p>
                    <div className="dash-farm-stats">
                      <div>
                        <span>Temperature</span>
                        <strong>{valueOrNA(farmSummary?.latest?.temperature)}</strong>
                      </div>
                      <div>
                        <span>Humidity</span>
                        <strong>{valueOrNA(farmSummary?.latest?.humidity)}</strong>
                      </div>
                      <div>
                        <span>Soil moisture</span>
                        <strong>{valueOrNA(farmSummary?.latest?.soil_moisture)}</strong>
                      </div>
                    </div>
                    <p className="muted text-xs mt-2">
                      Alerts: {Array.isArray(farmSummary?.alerts) ? farmSummary.alerts.length : 0}
                      {' · '}Readings: {valueOrNA(farmSummary?.reading_count)}
                    </p>
                  </>
                )}
              </div>
            </article>

            <article className="card dash-notifications-card">
              <div className="card-header">
                <h2 className="card-title">
                  <Bell size={17} aria-hidden="true" />
                  Notifications
                </h2>
                {unreadCount > 0 && <span className="chip">{unreadCount} unread</span>}
              </div>
              <div className="card-body">
                {notifications.length === 0 ? (
                  <p className="muted">No notifications to show.</p>
                ) : (
                  <ul className="dash-notification-list">
                    {notifications.slice(0, 5).map((item) => (
                      <li key={item.id} className={item.read ? '' : 'unread'}>
                        <span className="dash-notification-dot" aria-hidden="true" />
                        <div>
                          <p className="notification-title">
                            {item.title || item.type || 'Notice'}
                          </p>
                          <p className="muted text-xs">
                            {formatDateTime(item.created_at)}
                            {item.message ? ` · ${item.message}` : ''}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </article>
          </div>
        </>
      )}
    </div>
  );
}
