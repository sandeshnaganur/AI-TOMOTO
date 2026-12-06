import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  KeyRound,
  Mail,
  MapPin,
  Pencil,
  Phone,
  RefreshCw,
  Save,
  ScanSearch,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import api from '../api/client';
import Loader from '../components/Loader';
import PageHeader from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../utils/format';

const NA = 'Not Available';

function errorMessage(error, fallback) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (detail?.message) return detail.message;
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
  return error?.response?.data?.message || error?.message || fallback;
}

function ProfileField({ Icon, label, value }) {
  return (
    <div className="profile-field">
      <dt>
        <Icon size={16} aria-hidden="true" /> {label}
      </dt>
      <dd>{value || NA}</dd>
    </div>
  );
}

export default function Profile() {
  const { user, updateProfile } = useAuth();

  const [editing, setEditing] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    farm_location: user?.farm_location || '',
  });
  const [profileError, setProfileError] = useState('');
  const [profileNotice, setProfileNotice] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [passwordError, setPasswordError] = useState('');
  const [passwordNotice, setPasswordNotice] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState('');

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    setStatsError('');
    try {
      const { data } = await api.get('/api/stats');
      setStats(data);
    } catch (err) {
      setStatsError(errorMessage(err, 'Could not load your account statistics.'));
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    setProfileForm({
      name: user?.name || '',
      phone: user?.phone || '',
      farm_location: user?.farm_location || '',
    });
  }, [user]);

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
    setSavingProfile(true);
    try {
      await updateProfile({
        name: profileForm.name.trim(),
        phone: profileForm.phone.trim() || null,
        farm_location: profileForm.farm_location.trim() || null,
      });
      setProfileNotice('Profile updated successfully.');
      setEditing(false);
    } catch (err) {
      setProfileError(errorMessage(err, 'Could not update your profile.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    setPasswordError('');
    setPasswordNotice('');
    if (!passwordForm.current_password || !passwordForm.new_password) {
      setPasswordError('Please fill in both password fields.');
      return;
    }
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      setPasswordError('The new passwords do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      const { data } = await api.post('/api/auth/change-password', {
        current_password: passwordForm.current_password,
        new_password: passwordForm.new_password,
      });
      setPasswordNotice(data?.message || 'Password changed successfully.');
      setPasswordForm({ current_password: '', new_password: '', confirm_password: '' });
    } catch (err) {
      setPasswordError(errorMessage(err, 'Could not change your password.'));
    } finally {
      setSavingPassword(false);
    }
  };

  const displayName = user?.name || user?.email || 'Farmer';
  const initials = displayName.trim().charAt(0).toUpperCase() || 'F';
  const total = stats?.total;

  return (
    <div className="profile-page">
      <PageHeader
        eyebrow="My profile"
        title="Your account"
        description="Keep your contact details current, review your account statistics and change your password."
        icon={User}
      />

      <section className="card profile-hero-card">
        <div className="profile-hero-avatar" aria-hidden="true">
          {initials}
        </div>
        <div className="profile-hero-copy">
          <p className="eyebrow">Farmer account</p>
          <h2>{displayName}</h2>
          <p className="muted">{user?.email || NA}</p>
        </div>
        <div className="profile-hero-badge">
          <ShieldCheck size={16} aria-hidden="true" />
          TomatoCare AI member
        </div>
      </section>

      <div className="profile-grid">
        <section className="card profile-details-card">
          <div className="card-header">
            <h2 className="card-title">Personal details</h2>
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
                disabled={savingProfile}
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
                <button type="submit" className="btn btn-primary btn-block" disabled={savingProfile}>
                  {savingProfile ? (
                    <>
                      <span className="spinner spinner-sm" aria-hidden="true" />
                      Saving…
                    </>
                  ) : (
                    <>
                      <Save size={16} aria-hidden="true" />
                      Save changes
                    </>
                  )}
                </button>
              </form>
            ) : (
              <dl className="profile-fields">
                <ProfileField Icon={User} label="Name" value={user?.name} />
                <ProfileField Icon={Mail} label="Email" value={user?.email} />
                <ProfileField Icon={Phone} label="Phone" value={user?.phone} />
                <ProfileField Icon={MapPin} label="Farm location" value={user?.farm_location} />
                <ProfileField
                  Icon={CalendarDays}
                  label="Member since"
                  value={formatDate(user?.created_at)}
                />
              </dl>
            )}
          </div>
        </section>

        <div className="profile-side">
          <section className="card account-stats-card">
            <div className="card-header">
              <h2 className="card-title">Account statistics</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={loadStats}
                disabled={statsLoading}
                aria-label="Refresh account statistics"
              >
                <RefreshCw size={14} aria-hidden="true" />
              </button>
            </div>
            <div className="card-body">
              {statsLoading ? (
                <Loader label="Loading statistics…" />
              ) : statsError ? (
                <div className="alert alert-error" role="alert">
                  {statsError}
                </div>
              ) : (
                <div className="account-stats-grid">
                  <div>
                    <ScanSearch size={18} aria-hidden="true" />
                    <strong>{total ?? NA}</strong>
                    <span>Total analyses</span>
                  </div>
                  <div>
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <strong>{stats?.healthy ?? NA}</strong>
                    <span>Healthy</span>
                  </div>
                  <div>
                    <AlertTriangle size={18} aria-hidden="true" />
                    <strong>{stats?.diseased ?? NA}</strong>
                    <span>Diseased</span>
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="card password-card">
            <div className="card-header">
              <h2 className="card-title">
                <KeyRound size={17} aria-hidden="true" />
                Change password
              </h2>
            </div>
            <div className="card-body">
              <p className="muted text-sm mb-3">
                You will need your current password to confirm this change.
              </p>
              {passwordError && (
                <div className="alert alert-error mb-3" role="alert">
                  {passwordError}
                </div>
              )}
              {passwordNotice && (
                <div className="alert alert-success mb-3" role="status">
                  {passwordNotice}
                </div>
              )}
              <form className="password-form" onSubmit={handlePasswordSubmit} noValidate>
                <div className="form-group">
                  <label className="label" htmlFor="current-password">
                    Current password
                  </label>
                  <input
                    id="current-password"
                    className="input"
                    type="password"
                    autoComplete="current-password"
                    value={passwordForm.current_password}
                    onChange={(event) =>
                      setPasswordForm((form) => ({
                        ...form,
                        current_password: event.target.value,
                      }))
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="label" htmlFor="new-password">
                    New password
                  </label>
                  <input
                    id="new-password"
                    className="input"
                    type="password"
                    autoComplete="new-password"
                    value={passwordForm.new_password}
                    onChange={(event) =>
                      setPasswordForm((form) => ({
                        ...form,
                        new_password: event.target.value,
                      }))
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="label" htmlFor="confirm-password">
                    Confirm new password
                  </label>
                  <input
                    id="confirm-password"
                    className="input"
                    type="password"
                    autoComplete="new-password"
                    value={passwordForm.confirm_password}
                    onChange={(event) =>
                      setPasswordForm((form) => ({
                        ...form,
                        confirm_password: event.target.value,
                      }))
                    }
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="btn btn-primary btn-block"
                  disabled={savingPassword}
                >
                  {savingPassword ? (
                    <>
                      <span className="spinner spinner-sm" aria-hidden="true" />
                      Updating…
                    </>
                  ) : (
                    <>
                      <KeyRound size={16} aria-hidden="true" />
                      Update password
                    </>
                  )}
                </button>
              </form>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
