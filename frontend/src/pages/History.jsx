import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Bug,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Droplets,
  FlaskConical,
  Image as ImageIcon,
  Leaf,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
  History as HistoryIcon,
} from 'lucide-react';
import api, { imageUrl } from '../api/client';
import Loader from '../components/Loader';
import PageHeader from '../components/PageHeader';
import StatusBadge from '../components/StatusBadge';
import { translateText } from '../i18n/translate';
import { CANONICAL_CLASSES, diseaseDisplayName } from '../utils/diseaseDisplay';
import { formatDateTime, percent, titleCase } from '../utils/format';

const PAGE_SIZE = 12;

function errorMessage(error, fallback) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (detail?.message) return detail.message;
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
  return error?.response?.data?.message || error?.message || fallback;
}

function DetailList({ items, Icon }) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) return <p className="muted text-sm">No information provided.</p>;
  return (
    <ul className="info-list">
      {list.map((item, index) => (
        <li key={`${index}-${item}`}>
          <Icon size={15} aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function DetailBlock({ title, children }) {
  return (
    <section className="detail-section">
      <h4>{title}</h4>
      {children}
    </section>
  );
}

function DetailModal({ item, onClose }) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const info = item.disease_info || null;

  return (
    <div
      className="modal-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal-content detail-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Analysis details for record ${item.id}`}
      >
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close details">
          <X size={20} />
        </button>

        <div className="modal-head">
          <div>
            <p className="eyebrow">Analysis #{item.id}</p>
            <h2 className="modal-title">
              {item.prediction ? diseaseDisplayName(item.prediction) : 'Uncertain result'}
            </h2>
          </div>
          <StatusBadge status={item.status} />
        </div>

        <div className="detail-grid">
          <div className="detail-image-col">
            {item.image_url && (
              <img
                className="detail-image"
                src={imageUrl(item.image_url)}
                alt="Analyzed tomato leaf"
                onError={(event) => {
                  event.currentTarget.style.display = 'none';
                }}
              />
            )}
            <p className="modal-caption" data-i18n-skip>
              <CalendarDays size={13} aria-hidden="true" />
              {translateText('Analyzed ')}{formatDateTime(item.created_at)}
            </p>
          </div>

          <div className="detail-sections">
            <div className="detail-facts">
              <div>
                <span>Record ID</span>
                <strong>{item.id}</strong>
              </div>
              <div>
                <span>Status</span>
                <strong>{titleCase(item.status)}</strong>
              </div>
              <div>
                <span>Prediction</span>
                <strong>{item.prediction ? diseaseDisplayName(item.prediction) : '—'}</strong>
              </div>
              <div>
                <span>Confidence</span>
                <strong>{percent(item.confidence)}</strong>
              </div>
              <div>
                <span>Severity</span>
                <strong>
                  {item.severity === null || item.severity === undefined
                    ? 'Not reported'
                    : titleCase(item.severity)}
                </strong>
              </div>
              <div>
                <span>Created</span>
                <strong>{formatDateTime(item.created_at)}</strong>
              </div>
            </div>

            {item.message && (
              <div className="alert alert-warning detail-message">
                <AlertCircle size={17} aria-hidden="true" />
                <span>{item.message}</span>
              </div>
            )}

            {info ? (
              <>
                {info.description && (
                  <DetailBlock title="About this condition">
                    <p>{info.description}</p>
                  </DetailBlock>
                )}
                <DetailBlock title="Symptoms">
                  <DetailList items={info.symptoms} Icon={AlertCircle} />
                </DetailBlock>
                <DetailBlock title="Causes">
                  <DetailList items={info.causes} Icon={Bug} />
                </DetailBlock>
                <DetailBlock title="Treatment">
                  <DetailList items={info.treatment} Icon={ShieldCheck} />
                </DetailBlock>
                <DetailBlock title="Prevention">
                  <DetailList items={info.prevention} Icon={Droplets} />
                </DetailBlock>
                <DetailBlock title="Organic treatment">
                  <DetailList items={info.organic_treatment} Icon={Leaf} />
                </DetailBlock>
                <DetailBlock title="Chemical treatment">
                  <DetailList items={info.chemical_treatment} Icon={FlaskConical} />
                </DetailBlock>
                {Array.isArray(info.chemical_safety) && info.chemical_safety.length > 0 && (
                  <div className="alert alert-warning safety-alert">
                    <ShieldAlert size={18} aria-hidden="true" />
                    <div>
                      <strong>Chemical safety</strong>
                      <ul className="safety-list">
                        {info.chemical_safety.map((entry, index) => (
                          <li key={`${index}-${entry}`}>{entry}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <DetailBlock title="Additional information">
                <p className="muted">
                  No disease guidance was recorded for this analysis.
                </p>
              </DetailBlock>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function History() {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [disease, setDisease] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [skip, setSkip] = useState(0);

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const [detailItem, setDetailItem] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  // Debounce the search field by 400 ms.
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchInput.trim();
      // Keep the same values when nothing changed so we avoid a duplicate request.
      setSearch((current) => (current === next ? current : next));
      setSkip((current) => (current === 0 ? current : 0));
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = { skip, limit: PAGE_SIZE };
    if (search) params.search = search;
    if (disease) params.disease = disease;
    if (dateFrom) params.date_from = dateFrom;
    if (dateTo) params.date_to = dateTo;

    try {
      const { data } = await api.get('/api/history', { params });
      setItems(Array.isArray(data?.items) ? data.items : []);
      setTotal(Number(data?.total) || 0);
      setPage(Number(data?.page) || Math.floor(skip / PAGE_SIZE) + 1);
      setPageSize(Number(data?.page_size) || PAGE_SIZE);
    } catch (err) {
      setError(errorMessage(err, 'Could not load your history. Please try again.'));
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [search, disease, dateFrom, dateTo, skip, refreshKey]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const hasFilters = Boolean(search || disease || dateFrom || dateTo);

  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setDisease('');
    setDateFrom('');
    setDateTo('');
    setSkip(0);
  };

  const handleDownload = async (item) => {
    setDownloadingId(item.id);
    setError('');
    try {
      const { data } = await api.get(`/api/history/${item.id}/pdf`, {
        responseType: 'blob',
      });
      const blob = data instanceof Blob ? data : new Blob([data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `tomato-analysis-${item.id}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(errorMessage(err, 'Could not download the PDF. Please try again.'));
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete this analysis (record #${item.id})? This cannot be undone.`)) {
      return;
    }
    setDeletingId(item.id);
    setError('');
    try {
      await api.delete(`/api/history/${item.id}`);
      if (items.length === 1 && skip > 0) {
        setSkip((current) => Math.max(0, current - PAGE_SIZE));
      } else {
        setRefreshKey((key) => key + 1);
      }
    } catch (err) {
      setError(errorMessage(err, 'Could not delete this analysis. Please try again.'));
    } finally {
      setDeletingId(null);
    }
  };

  const goPrevious = () => setSkip((current) => Math.max(0, current - pageSize));
  const goNext = () => setSkip((current) => current + pageSize);

  const canPrevious = skip > 0;
  const canNext = skip + items.length < total;
  const firstNumber = total === 0 ? 0 : skip + 1;
  const lastNumber = Math.min(skip + items.length, total);

  return (
    <div className="history-page">
      <PageHeader
        eyebrow="Your records"
        title="Analysis history"
        description="Search, review and download all of your saved leaf analyses."
        icon={HistoryIcon}
        actions={
          <Link className="btn btn-primary" to="/detect">
            <ImageIcon size={16} aria-hidden="true" />
            New analysis
          </Link>
        }
      />

      {error && (
        <div className="alert alert-error mb-4" role="alert">
          <div className="alert-row">
            <span>{error}</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={loadHistory}>
              <RefreshCw size={15} aria-hidden="true" />
              Retry
            </button>
          </div>
        </div>
      )}

      <section className="card filters-card" aria-label="Filter analyses">
        <div className="card-body">
          <div className="filters-bar">
            <div className="filter-field filter-search">
              <label className="label" htmlFor="history-search">
                Search
              </label>
              <div className="filter-input-wrap">
                <Search size={17} aria-hidden="true" />
                <input
                  id="history-search"
                  className="input"
                  type="search"
                  placeholder="Search by disease name…"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                />
              </div>
            </div>

            <div className="filter-field">
              <label className="label" htmlFor="history-disease">
                Disease
              </label>
              <select
                id="history-disease"
                className="select"
                value={disease}
                onChange={(event) => {
                  setDisease(event.target.value);
                  setSkip(0);
                }}
              >
                <option value="">All classes</option>
                {CANONICAL_CLASSES.map((name) => (
                  <option key={name} value={name}>
                    {diseaseDisplayName(name)}
                  </option>
                ))}
              </select>
            </div>

            <div className="filter-field">
              <label className="label" htmlFor="history-from">
                From date
              </label>
              <input
                id="history-from"
                className="input"
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(event) => {
                  setDateFrom(event.target.value);
                  setSkip(0);
                }}
              />
            </div>

            <div className="filter-field">
              <label className="label" htmlFor="history-to">
                To date
              </label>
              <input
                id="history-to"
                className="input"
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(event) => {
                  setDateTo(event.target.value);
                  setSkip(0);
                }}
              />
            </div>

            <div className="filter-field filter-clear">
              <button
                type="button"
                className="btn btn-outline"
                onClick={clearFilters}
                disabled={!hasFilters}
              >
                <X size={15} aria-hidden="true" />
                Clear filters
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="results-meta">
        <p>
          {loading ? (
            'Loading analyses…'
          ) : total === 0 ? (
            'No analyses found'
          ) : (
            <>
              Showing <strong>{firstNumber}–{lastNumber}</strong> of <strong>{total}</strong>{' '}
              analyses
              {hasFilters ? ' matching your filters' : ''}
            </>
          )}
        </p>
      </div>

      {loading ? (
        <Loader page label="Loading your analyses…" />
      ) : total === 0 ? (
        <div className="card history-empty">
          <span className="empty-icon" aria-hidden="true">
            {hasFilters ? <Search size={32} /> : <Leaf size={32} />}
          </span>
          <h2>{hasFilters ? 'No matching analyses' : 'No analyses yet'}</h2>
          <p className="muted">
            {hasFilters
              ? 'Try a different search or clear the filters to see all your records.'
              : 'Analyze a tomato leaf to build your history and track your crop over time.'}
          </p>
          {hasFilters ? (
            <button type="button" className="btn btn-outline" onClick={clearFilters}>
              Clear filters
            </button>
          ) : (
            <Link className="btn btn-primary" to="/detect">
              <ArrowRight size={16} aria-hidden="true" />
              Analyze a leaf
            </Link>
          )}
        </div>
      ) : (
        <>
          {items.length === 0 ? (
            <div className="card history-empty">
              <h2>No results on this page</h2>
              <p className="muted">Go back to the previous page to see more results.</p>
              <button type="button" className="btn btn-outline" onClick={goPrevious} disabled={!canPrevious}>
                <ChevronLeft size={16} aria-hidden="true" />
                Previous
              </button>
            </div>
          ) : (
            <div className="history-grid">
              {items.map((item) => (
                <article className="card card-hover analysis-card" key={item.id}>
                  <div className="analysis-thumb">
                    {item.image_url ? (
                      <img
                        src={imageUrl(item.image_url)}
                        alt={`Leaf from analysis ${item.id}`}
                        loading="lazy"
                        onError={(event) => {
                          event.currentTarget.style.display = 'none';
                        }}
                      />
                    ) : (
                      <ImageIcon size={28} aria-hidden="true" />
                    )}
                  </div>
                  <div className="analysis-body">
                    <div className="analysis-top">
                      <h2 className="analysis-title">
                        {item.prediction ? diseaseDisplayName(item.prediction) : 'Uncertain result'}
                      </h2>
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="analysis-meta muted text-xs">
                      <Clock size={13} aria-hidden="true" />
                      {formatDateTime(item.created_at)}
                    </p>
                    <p className="analysis-meta muted text-xs" data-i18n-skip>
                      {translateText('Confidence: ')}<strong>{percent(item.confidence)}</strong>
                      {item.severity
                        ? ` · ${translateText('Severity: ')}${titleCase(item.severity)}`
                        : ''}
                    </p>
                    <div className="analysis-actions">
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setDetailItem(item)}
                      >
                        View Details
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleDownload(item)}
                        disabled={downloadingId === item.id}
                        aria-label={`Download PDF for analysis ${item.id}`}
                      >
                        {downloadingId === item.id ? (
                          <Loader2 size={15} className="spin" aria-hidden="true" />
                        ) : (
                          <Download size={15} aria-hidden="true" />
                        )}
                        PDF
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm btn-delete"
                        onClick={() => handleDelete(item)}
                        disabled={deletingId === item.id}
                        aria-label={`Delete analysis ${item.id}`}
                      >
                        {deletingId === item.id ? (
                          <Loader2 size={15} className="spin" aria-hidden="true" />
                        ) : (
                          <Trash2 size={15} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          <nav className="pagination" aria-label="History pagination">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={goPrevious}
              disabled={!canPrevious}
            >
              <ChevronLeft size={16} aria-hidden="true" />
              Previous
            </button>
            <span className="page-info">
              Page {page} · {total} analyses
            </span>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={goNext}
              disabled={!canNext}
            >
              Next
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </nav>
        </>
      )}

      {detailItem && (
        <DetailModal item={detailItem} onClose={() => setDetailItem(null)} />
      )}
    </div>
  );
}
