import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bug,
  CalendarDays,
  ClipboardList,
  Download,
  Droplets,
  FlaskConical,
  Image as ImageIcon,
  Leaf,
  Ruler,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import api, { imageUrl } from '../api/client';
import ImageModal from '../components/ImageModal';
import Loader from '../components/Loader';
import PageHeader from '../components/PageHeader';
import StatusBadge from '../components/StatusBadge';
import TreatmentGeneral from '../components/TreatmentGeneral';
import VoiceExplanation from '../components/VoiceExplanation';
import { translateText } from '../i18n/translate';
import { diseaseDisplayName } from '../utils/diseaseDisplay';
import { formatDateTime, percent, titleCase } from '../utils/format';

const NA = 'Not Available';

function errorMessage(error, fallback) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (detail?.message) return detail.message;
  return error?.response?.data?.message || error?.message || fallback;
}

function valueOrNA(value) {
  if (value === null || value === undefined || value === '') return NA;
  return value;
}

function percentOrNA(value) {
  if (value === null || value === undefined || value === '') return NA;
  const number = Number(value);
  if (!Number.isFinite(number)) return NA;
  return percent(number);
}

function textOrNA(value) {
  if (typeof value !== 'string') return valueOrNA(value);
  return titleCase(value);
}

function InfoList({ items, Icon }) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) return <p className="muted text-sm">{NA}</p>;
  return (
    <ul className="info-list">
      {list.map((item, index) => (
        <li key={`${index}-${item}`}>
          <Icon size={16} aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function InfoSection({ title, children, Icon }) {
  return (
    <section className="info-section">
      <h3 className="info-section-title">
        <Icon size={17} aria-hidden="true" />
        {title}
      </h3>
      {children}
    </section>
  );
}

function Fact({ label, value }) {
  return (
    <div className="fact">
      <span className="fact-label">{label}</span>
      <span className="fact-value">{value}</span>
    </div>
  );
}

function ResultsList() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/api/history', { params: { limit: 20 } });
      setItems(Array.isArray(data?.items) ? data.items : []);
    } catch (err) {
      setError(errorMessage(err, 'Could not load your prediction results.'));
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [refreshKey]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="results-page">
      <PageHeader
        eyebrow="Prediction results"
        title="Recent prediction results"
        description="Open any analysis to review the model's real confidence, the recorded guidance and its PDF report."
        icon={ClipboardList}
        actions={
          <Link className="btn btn-primary" to="/detect">
            <ScanSearch size={16} aria-hidden="true" />
            Analyze a leaf
          </Link>
        }
      />

      {error && (
        <div className="alert alert-error mb-4" role="alert">
          <div className="alert-row">
            <span>{error}</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={load}>
              Retry
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <Loader page label="Loading your prediction results…" />
      ) : items.length === 0 ? (
        <div className="card dash-empty">
          <span className="empty-icon" aria-hidden="true">
            <ClipboardList size={34} />
          </span>
          <h2>No prediction results yet</h2>
          <p className="muted">
            Analyze a tomato leaf to see its saved result here. Nothing is shown until a real
            analysis has been completed.
          </p>
          <Link className="btn btn-primary" to="/detect">
            <ScanSearch size={16} aria-hidden="true" />
            Analyze a leaf
          </Link>
        </div>
      ) : (
        <>
          <p className="results-meta">
            Showing the <strong>{items.length}</strong> most recent saved analyses.
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setRefreshKey((key) => key + 1)}
            >
              Refresh
            </button>
          </p>
          <div className="result-list-grid">
            {items.map((item) => (
              <article className="card card-hover result-list-card" key={item.id}>
                <Link className="result-list-thumb" to={`/results/${item.id}`} aria-label={`Open result ${item.id}`}>
                  {item.image_url ? (
                    <img
                      src={imageUrl(item.image_url)}
                      alt={`${translateText('Analyzed leaf from record ')}${item.id}`}
                      loading="lazy"
                      data-i18n-skip
                      onError={(event) => {
                        event.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <ImageIcon size={28} aria-hidden="true" />
                  )}
                </Link>
                <div className="result-list-body">
                  <div className="analysis-top">
                    <h2 className="analysis-title">
                      {item.prediction ? diseaseDisplayName(item.prediction) : 'Uncertain result'}
                    </h2>
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="analysis-meta muted text-xs">
                    <CalendarDays size={13} aria-hidden="true" />
                    {formatDateTime(item.created_at)}
                  </p>
                  <p className="analysis-meta muted text-xs">
                    Confidence: <strong>{percentOrNA(item.confidence)}</strong>
                  </p>
                  <p className="analysis-meta muted text-xs">
                    Severity: <strong>{textOrNA(item.severity)}</strong>
                  </p>
                  <Link className="btn btn-outline btn-sm result-open" to={`/results/${item.id}`}>
                    Open full result
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ResultDetail({ id }) {
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/api/history/${id}`);
      setItem(data);
    } catch (err) {
      setError(errorMessage(err, 'Could not load this prediction result.'));
      setItem(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDownload = async () => {
    setDownloading(true);
    setError('');
    try {
      const { data } = await api.get(`/api/history/${id}/pdf`, { responseType: 'blob' });
      const blob = data instanceof Blob ? data : new Blob([data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `tomato-analysis-${id}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(errorMessage(err, 'Could not download the PDF report.'));
    } finally {
      setDownloading(false);
    }
  };

  if (loading) return <Loader page label="Loading this prediction result…" />;

  if (!item) {
    return (
      <div className="results-page">
        <PageHeader
          eyebrow="Prediction results"
          title="Result unavailable"
          icon={ClipboardList}
        />
        <div className="alert alert-error mb-4" role="alert">
          {error || 'This analysis could not be found.'}
        </div>
        <Link className="btn btn-outline" to="/results">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to all results
        </Link>
      </div>
    );
  }

  const info = item.disease_info || item;
  const image = item.image_url ? imageUrl(item.image_url) : '';

  return (
    <div className="results-page">
      <PageHeader
        eyebrow={`Prediction result #${item.id}`}
        title={item.prediction ? diseaseDisplayName(item.prediction) : 'Uncertain result'}
        description="A saved analysis. Values below are exactly what the model and backend recorded."
        icon={ClipboardList}
        actions={
          <Link className="btn btn-outline" to="/results">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to all results
          </Link>
        }
      />

      {error && (
        <div className="alert alert-error mb-4" role="alert">
          {error}
        </div>
      )}

      <div className="result-detail-layout">
        <article className="card result-detail-image-card">
          {image ? (
            <button
              type="button"
              className="result-detail-image-button"
              onClick={() => setPreviewOpen(true)}
              aria-label="View the analyzed leaf image at full size"
            >
              <img src={image} alt="Analyzed tomato leaf" />
              <span className="image-zoom-hint">Click to enlarge</span>
            </button>
          ) : (
            <div className="result-detail-image-empty">
              <ImageIcon size={36} aria-hidden="true" />
              <p className="muted">No uploaded image was recorded for this analysis.</p>
            </div>
          )}
          <div className="result-detail-image-caption" data-i18n-skip>
            <CalendarDays size={14} aria-hidden="true" />
            {translateText('Analyzed ')}{formatDateTime(item.created_at)}
          </div>
        </article>

        <div className="result-detail-content">
          <section className="card result-summary-card">
            <div className="result-head">
              <div>
                <p className="eyebrow">Saved analysis</p>
                <h2>{item.prediction ? diseaseDisplayName(item.prediction) : 'Uncertain result'}</h2>
              </div>
              <StatusBadge status={item.status} />
            </div>
            <div className="card-body">
              <div className="confidence-block">
                <div className="confidence-meta">
                  <span>Actual model confidence</span>
                  <strong>{percentOrNA(item.confidence)}</strong>
                </div>
              </div>

              <div className="result-facts">
                <Fact label="Severity" value={textOrNA(item.severity)} />
                <Fact label="Affected area" value={valueOrNA(item.affected_area)} />
                <Fact label="Health score" value={valueOrNA(item.health_score)} />
                <Fact label="Record ID" value={valueOrNA(item.id)} />
              </div>

              <div className="alert alert-warning measurement-alert" role="note">
                <Ruler size={18} aria-hidden="true" />
                <div>
                  <strong>Measurement note</strong>
                  <p>{valueOrNA(item.measurement_note)}</p>
                </div>
              </div>

              {item.message && (
                <div className="alert alert-info detail-message mt-3" role="status">
                  <AlertCircle size={17} aria-hidden="true" />
                  <span>{item.message}</span>
                </div>
              )}

              <VoiceExplanation result={item} compact />

              <div className="result-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  onClick={handleDownload}
                  disabled={downloading}
                >
                  <Download size={16} aria-hidden="true" />
                  {downloading ? 'Preparing PDF…' : 'Download PDF report'}
                </button>
                <Link className="btn btn-outline btn-block" to="/detect">
                  <ScanSearch size={16} aria-hidden="true" />
                  Analyze another image
                </Link>
              </div>
            </div>
          </section>

          <section className="card result-guidance-card">
            <div className="card-header">
              <h2 className="card-title">Recorded disease guidance</h2>
              <Leaf size={18} aria-hidden="true" className="chart-header-icon" />
            </div>
            <div className="card-body result-guidance-body">
              <InfoSection title="About this condition" Icon={Leaf}>
                <p>{valueOrNA(info?.description)}</p>
              </InfoSection>
              <InfoSection title="Symptoms to look for" Icon={AlertCircle}>
                <InfoList items={info?.symptoms} Icon={AlertCircle} />
              </InfoSection>
              <InfoSection title="Common causes" Icon={Bug}>
                <InfoList items={info?.causes} Icon={Bug} />
              </InfoSection>
              <InfoSection title="Treatment" Icon={ShieldCheck}>
                <InfoList items={info?.treatment} Icon={ShieldCheck} />
              </InfoSection>
              <InfoSection title="Prevention" Icon={Droplets}>
                <InfoList items={info?.prevention} Icon={Droplets} />
              </InfoSection>
              <InfoSection title="Organic treatment" Icon={Leaf}>
                <InfoList items={info?.organic_treatment} Icon={Leaf} />
              </InfoSection>
              <InfoSection title="Chemical treatment" Icon={FlaskConical}>
                <InfoList items={info?.chemical_treatment} Icon={FlaskConical} />
              </InfoSection>
              <div className="alert alert-warning safety-alert">
                <ShieldAlert size={18} aria-hidden="true" />
                <div>
                  <strong>Chemical safety — consult a local agronomist before use</strong>
                  <InfoList items={info?.chemical_safety} Icon={ShieldAlert} />
                </div>
              </div>
            </div>
          </section>

          <TreatmentGeneral compact />
        </div>
      </div>

      {previewOpen && image && (
        <ImageModal
          src={image}
          alt={`${translateText('Analyzed tomato leaf from record ')}${item.id}`}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </div>
  );
}

export default function Results() {
  const { id } = useParams();
  return id ? <ResultDetail id={id} /> : <ResultsList />;
}
