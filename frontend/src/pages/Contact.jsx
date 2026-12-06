import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Info,
  Mail,
  MessageSquare,
  Phone,
  RefreshCw,
  Send,
  Share2,
  Users,
} from 'lucide-react';
import api from '../api/client';
import Loader from '../components/Loader';
import PageHeader from '../components/PageHeader';
import { titleCase } from '../utils/format';

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  subject: '',
  message: '',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function errorMessage(error, fallback) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (detail?.message) return detail.message;
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
  return error?.response?.data?.message || error?.message || fallback;
}

function socialHref(value) {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') return value.url || value.href || '';
  return '';
}

export default function Contact() {
  const [info, setInfo] = useState(null);
  const [infoLoading, setInfoLoading] = useState(true);
  const [infoError, setInfoError] = useState('');

  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [success, setSuccess] = useState('');

  const loadInfo = useCallback(async () => {
    setInfoLoading(true);
    setInfoError('');
    try {
      const { data } = await api.get('/api/contact/info');
      setInfo(data);
    } catch (err) {
      setInfoError(errorMessage(err, 'Could not load project contact details.'));
    } finally {
      setInfoLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInfo();
  }, [loadInfo]);

  const updateField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    setSuccess('');

    if (!form.name.trim()) {
      setFormError('Please enter your name.');
      return;
    }
    if (!EMAIL_PATTERN.test(form.email.trim())) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (!form.subject.trim()) {
      setFormError('Please enter a subject.');
      return;
    }
    if (!form.message.trim()) {
      setFormError('Please write your message.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      subject: form.subject.trim(),
      message: form.message.trim(),
    };
    if (form.phone.trim()) payload.phone = form.phone.trim();

    setSubmitting(true);
    try {
      const { data } = await api.post('/api/contact', payload);
      setSuccess(
        data?.message ||
          'Thank you for your message. We will get back to you as soon as possible.',
      );
      setForm(EMPTY_FORM);
    } catch (err) {
      setFormError(errorMessage(err, 'Could not send your message. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const team = Array.isArray(info?.team) ? info.team : [];
  const rawSocial = info?.social;
  const socialEntries = Array.isArray(rawSocial)
    ? rawSocial
        .map((entry, index) => {
          const href = socialHref(entry);
          if (!href) return null;
          const label = entry?.platform || entry?.name || entry?.title || `Link ${index + 1}`;
          return [label, href];
        })
        .filter(Boolean)
    : Object.entries(rawSocial || {}).filter(([, value]) => socialHref(value));

  return (
    <div className="contact-page">
      <PageHeader
        eyebrow="Get in touch"
        title="Contact us"
        description="Questions, feedback or ideas? We would love to hear from you."
        icon={MessageSquare}
      />

      <div className="contact-grid">
        {/* -------------------------------------------------------------- */}
        {/* Project / contact information                                  */}
        {/* -------------------------------------------------------------- */}
        <aside className="contact-aside">
          {infoLoading && (
            <div className="card">
              <div className="card-body">
                <Loader label="Loading project details…" />
              </div>
            </div>
          )}

          {infoError && (
            <div className="alert alert-error mb-3" role="alert">
              <div className="alert-row">
                <span>{infoError}</span>
                <button type="button" className="btn btn-outline btn-sm" onClick={loadInfo}>
                  <RefreshCw size={15} aria-hidden="true" />
                  Retry
                </button>
              </div>
            </div>
          )}

          {info && (
            <>
              <article className="card info-card">
                <div className="card-body">
                  <p className="eyebrow">About this project</p>
                  <h2 className="info-project-title">
                    {info.project_title || 'Tomato Leaf Disease Prediction Using AI'}
                  </h2>
                  {info.description && <p className="muted">{info.description}</p>}
                </div>
              </article>

              <div className="contact-info-list">
                {info.college && (
                  <article className="card info-card">
                    <div className="card-body info-row">
                      <span className="info-icon" aria-hidden="true">
                        <GraduationCap size={21} />
                      </span>
                      <div>
                        <p className="info-label">College</p>
                        <p className="info-value">{info.college}</p>
                      </div>
                    </div>
                  </article>
                )}

                {info.department && (
                  <article className="card info-card">
                    <div className="card-body info-row">
                      <span className="info-icon" aria-hidden="true">
                        <Building2 size={21} />
                      </span>
                      <div>
                        <p className="info-label">Department</p>
                        <p className="info-value">{info.department}</p>
                      </div>
                    </div>
                  </article>
                )}

                {info.email && (
                  <article className="card info-card">
                    <div className="card-body info-row">
                      <span className="info-icon" aria-hidden="true">
                        <Mail size={21} />
                      </span>
                      <div>
                        <p className="info-label">Email</p>
                        <a className="info-value info-link" href={`mailto:${info.email}`}>
                          {info.email}
                        </a>
                      </div>
                    </div>
                  </article>
                )}

                {team.length > 0 && (
                  <article className="card info-card">
                    <div className="card-body">
                      <div className="info-heading">
                        <span className="info-icon" aria-hidden="true">
                          <Users size={21} />
                        </span>
                        <div>
                          <p className="info-label">Our team</p>
                          <p className="info-value">Project members</p>
                        </div>
                      </div>
                      <ul className="team-list">
                        {team.map((member, index) => (
                          <li className="team-member" key={`${member.name}-${index}`}>
                            <span className="avatar avatar-sm" aria-hidden="true">
                              {(member.name || '?').trim().charAt(0).toUpperCase()}
                            </span>
                            <div>
                              <p className="team-name">{member.name}</p>
                              <p className="team-role muted text-xs">{member.role}</p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </article>
                )}

                {socialEntries.length > 0 && (
                  <article className="card info-card">
                    <div className="card-body">
                      <div className="info-heading">
                        <span className="info-icon" aria-hidden="true">
                          <Share2 size={21} />
                        </span>
                        <div>
                          <p className="info-label">Follow the project</p>
                          <p className="info-value">Links and social profiles</p>
                        </div>
                      </div>
                      <div className="social-links">
                        {socialEntries.map(([key, value]) => (
                          <a
                            className="social-link"
                            key={key}
                            href={socialHref(value)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <ExternalLink size={14} aria-hidden="true" />
                            {titleCase(key.replace(/[_-]+/g, ' '))}
                          </a>
                        ))}
                      </div>
                    </div>
                  </article>
                )}
              </div>
            </>
          )}
        </aside>

        {/* -------------------------------------------------------------- */}
        {/* Message form                                                   */}
        {/* -------------------------------------------------------------- */}
        <section className="card contact-form-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Send us a message</h2>
              <p className="muted text-xs mt-1">Fill in the form and we will reply soon.</p>
            </div>
            <Mail size={20} aria-hidden="true" className="form-header-icon" />
          </div>
          <div className="card-body">
            {formError && (
              <div className="alert alert-error mb-4" role="alert">
                <AlertCircle size={17} aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}
            {success && (
              <div className="alert alert-success mb-4" role="status">
                <CheckCircle2 size={17} aria-hidden="true" />
                <span>{success}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="form-row">
                <div className="form-group">
                  <label className="label" htmlFor="contact-name">
                    Name
                  </label>
                  <input
                    id="contact-name"
                    className="input"
                    type="text"
                    autoComplete="name"
                    placeholder="Your name"
                    value={form.name}
                    onChange={updateField('name')}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="label" htmlFor="contact-email">
                    Email
                  </label>
                  <input
                    id="contact-email"
                    className="input"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={form.email}
                    onChange={updateField('email')}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="label" htmlFor="contact-phone">
                    Phone <span className="muted">(optional)</span>
                  </label>
                  <input
                    id="contact-phone"
                    className="input"
                    type="tel"
                    autoComplete="tel"
                    placeholder="98765 43210"
                    value={form.phone}
                    onChange={updateField('phone')}
                  />
                </div>
                <div className="form-group">
                  <label className="label" htmlFor="contact-subject">
                    Subject
                  </label>
                  <input
                    id="contact-subject"
                    className="input"
                    type="text"
                    placeholder="What is this about?"
                    value={form.subject}
                    onChange={updateField('subject')}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="label" htmlFor="contact-message">
                  Message
                </label>
                <textarea
                  id="contact-message"
                  className="textarea"
                  rows={6}
                  placeholder="Tell us how we can help…"
                  value={form.message}
                  onChange={updateField('message')}
                  required
                />
              </div>

              {submitting && <Loader label="Sending your message…" />}

              <button
                type="submit"
                className="btn btn-primary btn-block contact-submit"
                disabled={submitting}
              >
                <Send size={17} aria-hidden="true" />
                Send message
              </button>

              <p className="contact-privacy muted text-xs mt-3">
                <Info size={13} aria-hidden="true" />
                Your details are used only to reply to your message.
              </p>
            </form>
          </div>
        </section>
      </div>

      <div className="contact-help-note">
        <Phone size={16} aria-hidden="true" />
        <span>
          For urgent crop questions, ask the <Link to="/assistant">AI Assistant</Link> or reach out to
          your local agriculture extension office.
        </span>
      </div>
    </div>
  );
}
