import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Info,
  RefreshCw,
  Ruler,
  Save,
  Settings as SettingsIcon,
  SlidersHorizontal,
} from 'lucide-react';
import api from '../api/client';
import Loader from '../components/Loader';
import PageHeader from '../components/PageHeader';

const NUMBER_FIELDS = [
  { name: 'alert_temperature_high', label: 'High temperature alert', hint: 'Alert when temperature rises above this value.' },
  { name: 'alert_temperature_low', label: 'Low temperature alert', hint: 'Alert when temperature falls below this value.' },
  { name: 'alert_humidity_high', label: 'High humidity alert', hint: 'Alert when humidity rises above this value.' },
  { name: 'alert_soil_moisture_low', label: 'Low soil moisture alert', hint: 'Alert when soil moisture falls below this value.' },
  { name: 'alert_soil_ph_low', label: 'Low soil pH alert', hint: 'Alert when soil pH falls below this value.' },
  { name: 'alert_soil_ph_high', label: 'High soil pH alert', hint: 'Alert when soil pH rises above this value.' },
];

const EMPTY_FORM = {
  alert_temperature_high: '',
  alert_temperature_low: '',
  alert_humidity_high: '',
  alert_soil_moisture_low: '',
  alert_soil_ph_low: '',
  alert_soil_ph_high: '',
  email_alerts: false,
  measurement_disclaimer_ack: false,
};

function errorMessage(error, fallback) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (detail?.message) return detail.message;
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
  return error?.response?.data?.message || error?.message || fallback;
}

export default function Settings() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setStatus('');
    setError('');
    try {
      const { data } = await api.get('/api/settings');
      setForm({
        alert_temperature_high: data?.alert_temperature_high ?? '',
        alert_temperature_low: data?.alert_temperature_low ?? '',
        alert_humidity_high: data?.alert_humidity_high ?? '',
        alert_soil_moisture_low: data?.alert_soil_moisture_low ?? '',
        alert_soil_ph_low: data?.alert_soil_ph_low ?? '',
        alert_soil_ph_high: data?.alert_soil_ph_high ?? '',
        email_alerts: Boolean(data?.email_alerts),
        measurement_disclaimer_ack: Boolean(data?.measurement_disclaimer_ack),
      });
    } catch (err) {
      setLoadError(errorMessage(err, 'Could not load your settings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const setNumber = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
    setStatus('');
    setError('');
  };

  const setBoolean = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
    setStatus('');
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setStatus('');
    setError('');

    const payload = {};
    for (const field of NUMBER_FIELDS) {
      if (form[field.name] === '') {
        setError(`Please enter a value for ${field.label}.`);
        return;
      }
      const number = Number(form[field.name]);
      if (!Number.isFinite(number)) {
        setError(`${field.label} must be a number.`);
        return;
      }
      payload[field.name] = number;
    }
    payload.email_alerts = Boolean(form.email_alerts);
    payload.measurement_disclaimer_ack = Boolean(form.measurement_disclaimer_ack);

    setSaving(true);
    try {
      const { data } = await api.put('/api/settings', payload);
      setForm({
        alert_temperature_high: data?.alert_temperature_high ?? payload.alert_temperature_high,
        alert_temperature_low: data?.alert_temperature_low ?? payload.alert_temperature_low,
        alert_humidity_high: data?.alert_humidity_high ?? payload.alert_humidity_high,
        alert_soil_moisture_low: data?.alert_soil_moisture_low ?? payload.alert_soil_moisture_low,
        alert_soil_ph_low: data?.alert_soil_ph_low ?? payload.alert_soil_ph_low,
        alert_soil_ph_high: data?.alert_soil_ph_high ?? payload.alert_soil_ph_high,
        email_alerts: data?.email_alerts ?? payload.email_alerts,
        measurement_disclaimer_ack:
          data?.measurement_disclaimer_ack ?? payload.measurement_disclaimer_ack,
      });
      setStatus('Settings saved successfully.');
    } catch (err) {
      setError(errorMessage(err, 'Could not save your settings.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="settings-page">
      <PageHeader
        eyebrow="Settings"
        title="Settings and alerts"
        description="Choose when this app should raise farm alerts, and confirm how measured metrics are reported."
        icon={SettingsIcon}
        actions={
          <button
            type="button"
            className="btn btn-outline"
            onClick={loadSettings}
            disabled={loading}
          >
            <RefreshCw size={15} aria-hidden="true" />
            Reload
          </button>
        }
      />

      {loadError && (
        <div className="alert alert-error mb-4" role="alert">
          <div className="alert-row">
            <span>{loadError}</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={loadSettings}>
              Retry
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <Loader page label="Loading your settings…" />
      ) : (
        <form className="settings-layout" onSubmit={handleSubmit} noValidate>
          <section className="card settings-card">
            <div className="card-header">
              <h2 className="card-title">
                <SlidersHorizontal size={17} aria-hidden="true" />
                Alert thresholds
              </h2>
            </div>
            <div className="card-body">
              <p className="muted text-sm mb-3">
                These values control the alerts shown for your saved farm readings. They do not
                change what the AI model predicts.
              </p>
              <div className="settings-fields-grid">
                {NUMBER_FIELDS.map((field) => (
                  <div className="form-group" key={field.name}>
                    <label className="label" htmlFor={`settings-${field.name}`}>
                      {field.label}
                    </label>
                    <input
                      id={`settings-${field.name}`}
                      className="input"
                      type="number"
                      step="any"
                      inputMode="decimal"
                      value={form[field.name]}
                      onChange={(event) => setNumber(field.name, event.target.value)}
                      required
                    />
                    <p className="muted text-xs mt-1">{field.hint}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <div className="settings-side">
            <section className="card settings-card">
              <div className="card-header">
                <h2 className="card-title">
                  <Bell size={17} aria-hidden="true" />
                  Notifications
                </h2>
              </div>
              <div className="card-body">
                <label className="settings-checkbox">
                  <input
                    type="checkbox"
                    checked={form.email_alerts}
                    onChange={(event) => setBoolean('email_alerts', event.target.checked)}
                  />
                  <span>
                    <strong>Email alerts</strong>
                    <small className="muted">
                      Receive an email when a saved reading crosses one of your thresholds.
                    </small>
                  </span>
                </label>
              </div>
            </section>

            <section className="card settings-card">
              <div className="card-header">
                <h2 className="card-title">
                  <Ruler size={17} aria-hidden="true" />
                  Measurement acknowledgement
                </h2>
              </div>
              <div className="card-body">
                <div className="alert alert-warning settings-disclaimer">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <div>
                    <strong>Measurement metrics are not implemented.</strong>
                    <p>
                      Affected area, severity and health score remain <em>Not Available</em> until
                      validated lesion segmentation is implemented and tested. No estimated values
                      are generated by this app.
                    </p>
                  </div>
                </div>
                <label className="settings-checkbox">
                  <input
                    type="checkbox"
                    checked={form.measurement_disclaimer_ack}
                    onChange={(event) =>
                      setBoolean('measurement_disclaimer_ack', event.target.checked)
                    }
                  />
                  <span>
                    <strong>I understand this limitation</strong>
                    <small className="muted">
                      I understand that these three metrics will display as Not Available for every
                      analysis until measurement is validated.
                    </small>
                  </span>
                </label>
              </div>
            </section>
          </div>

          <div className="settings-actions">
            {status && (
              <div className="alert alert-success" role="status">
                <CheckCircle2 size={17} aria-hidden="true" />
                {status}
              </div>
            )}
            {error && (
              <div className="alert alert-error" role="alert">
                <Info size={17} aria-hidden="true" />
                {error}
              </div>
            )}
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? (
                <>
                  <span className="spinner spinner-sm" aria-hidden="true" />
                  Saving…
                </>
              ) : (
                <>
                  <Save size={16} aria-hidden="true" />
                  Save settings
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
