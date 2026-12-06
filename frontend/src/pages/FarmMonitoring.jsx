import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Droplets,
  Gauge,
  Info,
  Plus,
  RefreshCw,
  Sprout,
  Thermometer,
  Trash2,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../api/client';
import Loader from '../components/Loader';
import PageHeader from '../components/PageHeader';
import { formatDate, formatDateTime } from '../utils/format';

const NA = 'Not Available';
const NO_READINGS = 'No manual or sample readings recorded yet.';

const METRICS = [
  { key: 'temperature', label: 'Temperature', color: '#16a34a', unit: '' },
  { key: 'humidity', label: 'Humidity', color: '#2563eb', unit: '' },
  { key: 'soil_moisture', label: 'Soil moisture', color: '#0891b2', unit: '' },
  { key: 'soil_ph', label: 'Soil pH', color: '#d97706', unit: '' },
  { key: 'rainfall', label: 'Rainfall', color: '#7c3aed', unit: '' },
];

const FORM_FIELDS = [
  { name: 'temperature', label: 'Temperature', step: 'any' },
  { name: 'humidity', label: 'Humidity', step: 'any' },
  { name: 'soil_moisture', label: 'Soil moisture', step: 'any' },
  { name: 'soil_ph', label: 'Soil pH', step: 'any' },
  { name: 'rainfall', label: 'Rainfall', step: 'any' },
];

const EMPTY_FORM = {
  temperature: '',
  humidity: '',
  soil_moisture: '',
  soil_ph: '',
  rainfall: '',
  notes: '',
  recorded_at: '',
};

function errorMessage(error, fallback) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (detail?.message) return detail.message;
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
  return error?.response?.data?.message || error?.message || fallback;
}

function valueOrNA(value) {
  if (value === null || value === undefined || value === '') return NA;
  return value;
}

function friendlyThreshold(key) {
  return String(key)
    .replace(/^alert_/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function SourceBadge({ source }) {
  const value = String(source || '').toLowerCase();
  const className = value === 'sample' ? 'source-badge sample' : 'source-badge manual';
  return <span className={className}>{value === 'sample' ? 'Sample' : 'Manual'}</span>;
}

function validateForm(form) {
  const numbers = {};
  for (const field of FORM_FIELDS) {
    if (form[field.name] === '') return { error: `${field.label} is required.` };
    const value = Number(form[field.name]);
    if (!Number.isFinite(value)) return { error: `${field.label} must be a number.` };
    numbers[field.name] = value;
  }
  if (numbers.soil_ph < 0 || numbers.soil_ph > 14) {
    return { error: 'Soil pH must be between 0 and 14.' };
  }
  if (numbers.humidity < 0 || numbers.humidity > 100) {
    return { error: 'Humidity must be between 0 and 100.' };
  }
  if (numbers.soil_moisture < 0 || numbers.soil_moisture > 100) {
    return { error: 'Soil moisture must be between 0 and 100.' };
  }
  if (numbers.rainfall < 0) return { error: 'Rainfall cannot be negative.' };

  let recordedAt;
  if (form.recorded_at) {
    const date = new Date(form.recorded_at);
    if (Number.isNaN(date.getTime())) return { error: 'Recorded at is not a valid date.' };
    recordedAt = date.toISOString();
  }

  const payload = {
    source: 'manual',
    temperature: numbers.temperature,
    humidity: numbers.humidity,
    soil_moisture: numbers.soil_moisture,
    soil_ph: numbers.soil_ph,
    rainfall: numbers.rainfall,
  };
  if (form.notes.trim()) payload.notes = form.notes.trim();
  if (recordedAt) payload.recorded_at = recordedAt;
  return { payload };
}

export default function FarmMonitoring() {
  const [summary, setSummary] = useState(null);
  const [readings, setReadings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [sampleLoading, setSampleLoading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    const results = await Promise.allSettled([
      api.get('/api/farm/summary'),
      api.get('/api/farm/readings', { params: { limit: 50 } }),
    ]);
    if (results[0].status === 'fulfilled') setSummary(results[0].value.data || null);
    else setError(errorMessage(results[0].reason, 'Could not load the farm summary.'));
    if (results[1].status === 'fulfilled') {
      const items = results[1].value.data?.items;
      setReadings(Array.isArray(items) ? items : []);
    } else {
      setReadings([]);
      setError((current) => current || errorMessage(results[1].reason, 'Could not load readings.'));
    }
    setLoading(false);
  }, [refreshKey]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const chartData = useMemo(
    () =>
      [...readings]
        .sort((a, b) => new Date(a.recorded_at) - new Date(b.recorded_at))
        .map((reading) => ({
          ...reading,
          label: formatDate(reading.recorded_at),
          fullDate: formatDateTime(reading.recorded_at),
        })),
    [readings],
  );

  const hasReadings = chartData.length > 0;
  const latest = summary?.latest || null;
  const averages = summary?.averages || null;
  const alerts = Array.isArray(summary?.alerts) ? summary.alerts : [];
  const thresholds = summary?.thresholds || null;

  const handleFieldChange = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
    setFormError('');
  };

  const reload = () => setRefreshKey((key) => key + 1);

  const handleManualSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    setNotice('');
    const { payload, error: validationError } = validateForm(form);
    if (validationError) {
      setFormError(validationError);
      return;
    }
    setSaving(true);
    try {
      await api.post('/api/farm/readings', payload);
      setForm(EMPTY_FORM);
      setNotice('Manual reading saved. It is labelled MANUAL and is not a live sensor reading.');
      reload();
    } catch (err) {
      setFormError(errorMessage(err, 'Could not save this reading.'));
    } finally {
      setSaving(false);
    }
  };

  const handleSample = async () => {
    setNotice('');
    setSampleLoading(true);
    try {
      await api.post('/api/farm/sample');
      setNotice(
        'Sample rows were added. They are clearly labelled SAMPLE and must not be treated as live sensor data.',
      );
      reload();
    } catch (err) {
      setNotice(errorMessage(err, 'Could not load sample readings.'));
    } finally {
      setSampleLoading(false);
    }
  };

  const handleDelete = async (reading) => {
    if (!window.confirm(`Delete the reading recorded ${formatDateTime(reading.recorded_at)}?`)) {
      return;
    }
    setDeletingId(reading.id);
    setNotice('');
    try {
      await api.delete(`/api/farm/readings/${reading.id}`);
      setNotice('Reading deleted.');
      reload();
    } catch (err) {
      setNotice(errorMessage(err, 'Could not delete this reading.'));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="farm-page">
      <PageHeader
        eyebrow="Farm monitoring"
        title="Farm monitoring"
        description="Review manually entered or clearly labelled sample readings. Nothing on this page comes from live sensors."
        icon={Sprout}
        actions={
          <button type="button" className="btn btn-outline" onClick={loadData} disabled={loading}>
            <RefreshCw size={15} aria-hidden="true" />
            Refresh
          </button>
        }
      />

      <div className="sample-warning-banner" role="alert">
        <span className="sample-warning-icon" aria-hidden="true">
          <AlertTriangle size={26} />
        </span>
        <div>
          <h2>MANUAL / SAMPLE DATA — NOT LIVE SENSOR READINGS</h2>
          <p>
            Every value below was typed in by a person or generated as a labelled sample. Do not
            use this page as a live weather station or irrigation controller.
          </p>
        </div>
      </div>

      {error && (
        <div className="alert alert-error mb-4" role="alert">
          <div className="alert-row">
            <span>{error}</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={loadData}>
              Retry
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div className="alert alert-info mb-4" role="status">
          {notice}
        </div>
      )}

      {loading ? (
        <Loader page label="Loading farm readings…" />
      ) : (
        <>
          <section className="card farm-overview-card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Latest reading and averages</h2>
                <p className="muted text-xs mt-1">
                  {summary?.reading_count != null
                    ? `${summary.reading_count} stored ${summary.reading_count === 1 ? 'reading' : 'readings'}`
                    : 'Reading count unavailable'}
                </p>
              </div>
              {latest && <SourceBadge source={latest.source} />}
            </div>
            <div className="card-body">
              {!hasReadings ? (
                <p className="muted farm-no-readings">{NO_READINGS}</p>
              ) : (
                <>
                  <div className="farm-latest-meta">
                    <span>
                      <Gauge size={14} aria-hidden="true" />
                      Latest recorded: {formatDateTime(latest?.recorded_at)}
                    </span>
                    {latest?.notes && <span className="muted">Notes: {latest.notes}</span>}
                  </div>
                  <div className="farm-metric-grid">
                    {METRICS.map(({ key, label }) => (
                      <div className="farm-metric" key={key}>
                        <span className="farm-metric-label">{label}</span>
                        <div className="farm-metric-values">
                          <div>
                            <span className="farm-metric-caption">Latest</span>
                            <strong>{valueOrNA(latest?.[key])}</strong>
                          </div>
                          <div>
                            <span className="farm-metric-caption">Average</span>
                            <strong>{valueOrNA(averages?.[key])}</strong>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </section>

          <div className="farm-mid-grid">
            <section className="card farm-alerts-card">
              <div className="card-header">
                <h2 className="card-title">
                  <BellRing size={17} aria-hidden="true" />
                  Alerts
                </h2>
              </div>
              <div className="card-body">
                {alerts.length === 0 ? (
                  <p className="muted">
                    <CheckCircle2 size={15} aria-hidden="true" /> No current alerts.
                  </p>
                ) : (
                  <ul className="farm-alert-list">
                    {alerts.map((alert) => (
                      <li className="farm-alert-item" key={alert.id}>
                        <span className={`farm-level level-${String(alert.level || 'info').toLowerCase()}`}>
                          {alert.level || 'Info'}
                        </span>
                        <div>
                          <strong>{alert.title || 'Alert'}</strong>
                          {alert.message && <p className="text-sm">{alert.message}</p>}
                          <p className="muted text-xs">{formatDateTime(alert.created_at)}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            <section className="card farm-thresholds-card">
              <div className="card-header">
                <h2 className="card-title">
                  <Info size={17} aria-hidden="true" />
                  Alert thresholds
                </h2>
              </div>
              <div className="card-body">
                {!thresholds ? (
                  <p className="muted">{NA}</p>
                ) : (
                  <dl className="threshold-list">
                    {Object.entries(thresholds).map(([key, value]) => (
                      <div key={key}>
                        <dt>{friendlyThreshold(key)}</dt>
                        <dd>{valueOrNA(value)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {summary?.disclaimer && (
                  <p className="muted text-xs farm-disclaimer">{summary.disclaimer}</p>
                )}
              </div>
            </section>
          </div>

          <section className="farm-charts-section">
            <div className="section-head">
              <p className="eyebrow">History</p>
              <h2 className="section-title">Recorded readings over time</h2>
              <p className="section-subtitle">
                These lines connect the manual and sample rows stored in your account.
              </p>
            </div>
            {!hasReadings ? (
              <div className="card dash-empty">
                <span className="empty-icon" aria-hidden="true">
                  <Gauge size={32} />
                </span>
                <h2>No readings to chart</h2>
                <p className="muted">{NO_READINGS}</p>
              </div>
            ) : (
              <div className="farm-chart-grid">
                {METRICS.map(({ key, label, color }) => (
                  <article className="card farm-chart-card" key={key}>
                    <div className="card-header">
                      <h3 className="card-title">{label}</h3>
                      <span className="farm-chart-key" style={{ backgroundColor: color }} aria-hidden="true" />
                    </div>
                    <div className="card-body">
                      <div className="farm-chart-wrap">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart
                            data={chartData}
                            margin={{ top: 8, right: 8, left: -22, bottom: 0 }}
                          >
                            <defs>
                              <linearGradient id={`fill-${key}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={color} stopOpacity={0.3} />
                                <stop offset="100%" stopColor={color} stopOpacity={0.02} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf2ef" />
                            <XAxis
                              dataKey="label"
                              tick={{ fontSize: 10, fill: '#6b7280' }}
                              interval="preserveStartEnd"
                              minTickGap={24}
                            />
                            <YAxis tick={{ fontSize: 10, fill: '#6b7280' }} />
                            <Tooltip
                              labelFormatter={(_label, payload) => payload?.[0]?.payload?.fullDate || ''}
                              formatter={(value) => [value, label]}
                            />
                            <Area
                              type="monotone"
                              dataKey={key}
                              stroke={color}
                              strokeWidth={2}
                              fill={`url(#fill-${key})`}
                              connectNulls
                              dot={{ r: 2.5 }}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <div className="farm-forms-grid">
            <section className="card farm-form-card">
              <div className="card-header">
                <h2 className="card-title">
                  <Plus size={17} aria-hidden="true" />
                  Add a manual reading
                </h2>
              </div>
              <div className="card-body">
                <p className="muted text-sm mb-3">
                  This entry will be saved with the source <strong>Manual</strong>.
                </p>
                <form onSubmit={handleManualSubmit} noValidate>
                  <div className="farm-form-grid">
                    {FORM_FIELDS.map((field) => (
                      <div className="form-group" key={field.name}>
                        <label className="label" htmlFor={`farm-${field.name}`}>
                          {field.label}
                        </label>
                        <input
                          id={`farm-${field.name}`}
                          className="input"
                          type="number"
                          step={field.step}
                          inputMode="decimal"
                          value={form[field.name]}
                          placeholder="0"
                          onChange={(event) => handleFieldChange(field.name, event.target.value)}
                          required
                        />
                      </div>
                    ))}
                  </div>
                  <div className="form-group">
                    <label className="label" htmlFor="farm-recorded-at">
                      Recorded at (optional)
                    </label>
                    <input
                      id="farm-recorded-at"
                      className="input"
                      type="datetime-local"
                      value={form.recorded_at}
                      onChange={(event) => handleFieldChange('recorded_at', event.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="label" htmlFor="farm-notes">
                      Notes (optional)
                    </label>
                    <textarea
                      id="farm-notes"
                      className="textarea"
                      rows="3"
                      placeholder="e.g. reading taken near the north bed"
                      value={form.notes}
                      onChange={(event) => handleFieldChange('notes', event.target.value)}
                    />
                  </div>
                  {formError && (
                    <div className="alert alert-error mb-3" role="alert">
                      {formError}
                    </div>
                  )}
                  <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
                    {saving ? (
                      <>
                        <span className="spinner spinner-sm" aria-hidden="true" />
                        Saving…
                      </>
                    ) : (
                      <>
                        <Plus size={16} aria-hidden="true" />
                        Save manual reading
                      </>
                    )}
                  </button>
                </form>
              </div>
            </section>

            <section className="card farm-sample-card">
              <div className="card-header">
                <h2 className="card-title">
                  <Droplets size={17} aria-hidden="true" />
                  Sample data
                </h2>
              </div>
              <div className="card-body">
                <div className="alert alert-warning mb-3">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <div>
                    <strong>Sample rows are not real measurements.</strong> They are created only for
                    demonstration and are always labelled SAMPLE in this app.
                  </div>
                </div>
                <p className="muted text-sm mb-3">
                  <Thermometer size={15} aria-hidden="true" /> Use this button to add clearly
                  labelled example rows, then remove them when you no longer need them.
                </p>
                <button
                  type="button"
                  className="btn btn-outline btn-block"
                  onClick={handleSample}
                  disabled={sampleLoading}
                >
                  {sampleLoading ? (
                    <>
                      <span className="spinner spinner-sm" aria-hidden="true" />
                      Adding sample rows…
                    </>
                  ) : (
                    <>
                      <Sprout size={16} aria-hidden="true" />
                      Load labelled sample data
                    </>
                  )}
                </button>
              </div>
            </section>
          </div>

          <section className="card farm-readings-card">
            <div className="card-header">
              <h2 className="card-title">Stored readings</h2>
              <span className="muted text-xs">Most recent first · up to 50 rows</span>
            </div>
            <div className="card-body table-scroll">
              {!hasReadings ? (
                <p className="muted">{NO_READINGS}</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>Recorded</th>
                      <th>Source</th>
                      {METRICS.map(({ key, label }) => (
                        <th key={key}>{label}</th>
                      ))}
                      <th>Notes</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {[...readings]
                      .sort((a, b) => new Date(b.recorded_at) - new Date(a.recorded_at))
                      .map((reading) => (
                        <tr key={reading.id}>
                          <td>{formatDateTime(reading.recorded_at)}</td>
                          <td>
                            <SourceBadge source={reading.source} />
                          </td>
                          {METRICS.map(({ key }) => (
                            <td key={key}>{valueOrNA(reading[key])}</td>
                          ))}
                          <td className="farm-notes-cell">{reading.notes || '—'}</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm btn-delete"
                              onClick={() => handleDelete(reading)}
                              disabled={deletingId === reading.id}
                              aria-label={`Delete reading ${reading.id}`}
                            >
                              <Trash2 size={15} aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
