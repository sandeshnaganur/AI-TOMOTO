import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Download,
  FileBarChart,
  FileSpreadsheet,
  FileText,
  Filter,
  HeartPulse,
  Loader2,
  LockKeyhole,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import api, { imageUrl } from '../api/client';
import Loader from '../components/Loader';
import PageHeader from '../components/PageHeader';
import StatusBadge from '../components/StatusBadge';
import { translateText } from '../i18n/translate';
import { CANONICAL_CLASSES, diseaseDisplayName } from '../utils/diseaseDisplay';
import { formatDateTime, percent, titleCase } from '../utils/format';

const NA = 'Not Available';
const PAGE_SIZE = 50;

function errorMessage(error, fallback) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (detail?.message) return detail.message;
  return error?.response?.data?.message || error?.message || fallback;
}

function textOrNA(value) {
  if (value === null || value === undefined || value === '') return NA;
  return typeof value === 'string' ? titleCase(value) : value;
}

function percentOrNA(value) {
  if (value === null || value === undefined || value === '') return NA;
  const number = Number(value);
  if (!Number.isFinite(number)) return NA;
  return percent(number);
}

function saveBlob(data, filename) {
  const blob = data instanceof Blob ? data : new Blob([data]);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Short educational care summary for the compact report table. */
function treatmentSummary(item) {
  const info = item?.disease_info;
  const advice = [
    ...(Array.isArray(info?.treatment) ? info.treatment : []),
    ...(Array.isArray(info?.prevention) ? info.prevention : []),
  ];
  if (!advice.length) return 'Consult a local expert';
  const summary = advice.slice(0, 2).join(' ');
  return summary.length > 130 ? `${summary.slice(0, 127).trimEnd()}…` : summary;
}

export default function Reports() {
  const [filters, setFilters] = useState({ search: '', disease: '', date_from: '', date_to: '' });
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [rowBusy, setRowBusy] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = { limit: PAGE_SIZE };
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params[key] = value;
    });
    try {
      const { data } = await api.get('/api/history', { params });
      setItems(Array.isArray(data?.items) ? data.items : []);
      setTotal(Number(data?.total) || (Array.isArray(data?.items) ? data.items.length : 0));
    } catch (err) {
      setError(errorMessage(err, 'Could not load your stored analyses.'));
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [filters, refreshKey]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    let active = true;
    api
      .get('/api/stats')
      .then(({ data }) => {
        if (active) setStats(data);
      })
      .catch(() => {
        if (active) setStats(null);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const updateFilter = (name, value) => {
    setFilters((current) => ({ ...current, [name]: value }));
  };

  const clearFilters = () => {
    setFilters({ search: '', disease: '', date_from: '', date_to: '' });
  };

  const activeFilters = Object.values(filters).some(Boolean);

  const fallbackDistribution = CANONICAL_CLASSES.map((name) => ({
    name,
    count: items.filter((item) => item.prediction === name).length,
  })).filter((entry) => entry.count > 0);
  const summary = stats || {
    total,
    healthy: items.filter((item) => item.status === 'healthy').length,
    diseased: items.filter((item) => item.status === 'diseased').length,
    distribution: fallbackDistribution,
  };
  const diseaseStats = Array.isArray(summary.distribution)
    ? summary.distribution
    : fallbackDistribution;
  const maxDiseaseCount = Math.max(1, ...diseaseStats.map((entry) => Number(entry.count) || 0));

  const handlePrint = () => {
    window.print();
  };

  const handleCsv = async () => {
    setBusy('csv');
    setNotice('');
    setError('');
    const params = {};
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params[key] = value;
    });
    try {
      const { data } = await api.get('/api/reports/export.csv', {
        params,
        responseType: 'blob',
      });
      saveBlob(data, 'tomato-analysis-report.csv');
      setNotice('CSV export downloaded.');
    } catch (err) {
      setError(errorMessage(err, 'Could not export the CSV report.'));
    } finally {
      setBusy('');
    }
  };

  const handleSummaryPdf = async () => {
    setBusy('pdf');
    setNotice('');
    setError('');
    const params = {};
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params[key] = value;
    });
    try {
      const { data } = await api.get('/api/reports/summary.pdf', {
        params,
        responseType: 'blob',
      });
      saveBlob(data, 'tomato-analysis-summary.pdf');
      setNotice('Summary PDF downloaded with the current filters.');
    } catch (err) {
      setError(errorMessage(err, 'Could not export the summary PDF.'));
    } finally {
      setBusy('');
    }
  };

  const handleRowPdf = async (id) => {
    setRowBusy(id);
    setError('');
    try {
      const { data } = await api.get(`/api/history/${id}/pdf`, { responseType: 'blob' });
      saveBlob(data, `tomato-analysis-${id}.pdf`);
    } catch (err) {
      setError(errorMessage(err, `Could not download the PDF for record ${id}.`));
    } finally {
      setRowBusy(null);
    }
  };

  return (
    <div className="reports-page">
      <PageHeader
        eyebrow="Reports"
        title="Reports and exports"
        description="Review totals, disease-wise statistics and every saved analysis. Filters apply to the CSV, PDF and printable report."
        icon={FileBarChart}
        actions={
          <Link className="btn btn-outline" to="/history">
            Go to history
          </Link>
        }
      />

      <div className="alert alert-info report-privacy-note">
        <LockKeyhole size={18} aria-hidden="true" />
        <div>
          <strong>Your data only.</strong> Reports contain only the analyses stored under your own
          account. No sample farm readings or global data are included.
        </div>
      </div>

      <section className="report-summary-grid" aria-label="Detection summary">
        <article className="card report-summary-card">
          <Activity size={20} aria-hidden="true" />
          <span>Total scans</span>
          <strong>{Number(summary.total) || 0}</strong>
        </article>
        <article className="card report-summary-card">
          <HeartPulse size={20} aria-hidden="true" />
          <span>Healthy leaves</span>
          <strong>{Number(summary.healthy) || 0}</strong>
        </article>
        <article className="card report-summary-card">
          <ShieldAlert size={20} aria-hidden="true" />
          <span>Diseased leaves</span>
          <strong>{Number(summary.diseased) || 0}</strong>
        </article>
      </section>

      <section className="card report-distribution-card">
        <div className="card-header">
          <h2 className="card-title">Disease-wise detection statistics</h2>
          <span className="muted text-xs">All saved analyses for your account</span>
        </div>
        <div className="card-body">
          {diseaseStats.length === 0 ? (
            <p className="muted">No diseases have been recorded yet.</p>
          ) : (
            <ul className="report-distribution-list">
              {diseaseStats.map((entry) => (
                <li key={entry.name}>
                  <span>{diseaseDisplayName(entry.name)}</span>
                  <span className="distribution-track" aria-hidden="true">
                    <span
                      className="distribution-fill"
                      style={{
                        width: `${Math.round(((Number(entry.count) || 0) / maxDiseaseCount) * 100)}%`,
                      }}
                    />
                  </span>
                  <strong>{Number(entry.count) || 0}</strong>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {error && (
        <div className="alert alert-error mb-4" role="alert">
          <div className="alert-row">
            <span>{error}</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={loadHistory}>
              <RefreshCw size={14} aria-hidden="true" />
              Retry
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div className="alert alert-success mb-4" role="status">
          {notice}
        </div>
      )}

      <section className="card report-filters-card">
        <div className="card-header">
          <h2 className="card-title">
            <Filter size={17} aria-hidden="true" />
            Report filters
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={clearFilters}
            disabled={!activeFilters}
          >
            <X size={14} aria-hidden="true" />
            Clear
          </button>
        </div>
        <div className="card-body">
          <div className="report-filter-grid">
            <div className="form-group">
              <label className="label" htmlFor="report-search">
                Search
              </label>
              <div className="filter-input-wrap">
                <Search size={17} aria-hidden="true" />
                <input
                  id="report-search"
                  className="input"
                  type="search"
                  placeholder="Search by disease name…"
                  value={filters.search}
                  onChange={(event) => updateFilter('search', event.target.value)}
                />
              </div>
            </div>
            <div className="form-group">
              <label className="label" htmlFor="report-disease">
                Disease
              </label>
              <select
                id="report-disease"
                className="select"
                value={filters.disease}
                onChange={(event) => updateFilter('disease', event.target.value)}
              >
                <option value="">All classes</option>
                {CANONICAL_CLASSES.map((name) => (
                  <option key={name} value={name}>
                    {diseaseDisplayName(name)}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="label" htmlFor="report-from">
                Date from
              </label>
              <input
                id="report-from"
                className="input"
                type="date"
                value={filters.date_from}
                max={filters.date_to || undefined}
                onChange={(event) => updateFilter('date_from', event.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="label" htmlFor="report-to">
                Date to
              </label>
              <input
                id="report-to"
                className="input"
                type="date"
                value={filters.date_to}
                min={filters.date_from || undefined}
                onChange={(event) => updateFilter('date_to', event.target.value)}
              />
            </div>
          </div>

          <div className="report-download-bar">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleCsv}
              disabled={Boolean(busy)}
            >
              {busy === 'csv' ? (
                <Loader2 size={16} className="spin" aria-hidden="true" />
              ) : (
                <FileSpreadsheet size={16} aria-hidden="true" />
              )}
              Download CSV
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={handleSummaryPdf}
              disabled={Boolean(busy)}
            >
              {busy === 'pdf' ? (
                <Loader2 size={16} className="spin" aria-hidden="true" />
              ) : (
                <FileText size={16} aria-hidden="true" />
              )}
              Download PDF Report
            </button>
            <button type="button" className="btn btn-outline" onClick={handlePrint}>
              <Printer size={16} aria-hidden="true" />
              Print Report
            </button>
            <span className="muted text-xs">
              All formats use the filters above. Totals on this page cover your whole account.
            </span>
          </div>
        </div>
      </section>

      <section className="card report-list-card">
        <div className="card-header">
          <h2 className="card-title">Stored analyses</h2>
          <span className="muted text-xs">
            {loading ? 'Loading…' : `${total} ${total === 1 ? 'analysis' : 'analyses'}`}
          </span>
        </div>
        <div className="card-body table-scroll">
          {loading ? (
            <Loader label="Loading your analyses…" />
          ) : items.length === 0 ? (
            <div className="report-empty">
              <p className="muted">
                {activeFilters
                  ? 'No analyses match these filters.'
                  : 'No analyses have been stored for your account yet.'}
              </p>
              <Link className="btn btn-primary" to="/detect">
                Analyze a leaf
              </Link>
            </div>
          ) : (
            <table className="table report-table">
              <thead>
                <tr>
                  <th>Date &amp; time</th>
                  <th>Image</th>
                  <th>Disease</th>
                  <th>Confidence</th>
                  <th>Health</th>
                  <th>Severity</th>
                  <th>Treatment</th>
                  <th>Result</th>
                  <th aria-label="PDF" />
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>{formatDateTime(item.created_at)}</td>
                    <td>
                      {item.image_url ? (
                        <img
                          className="report-table-image"
                          src={imageUrl(item.image_url)}
                          alt={`Leaf from analysis ${item.id}`}
                          loading="lazy"
                        />
                      ) : (
                        <span className="muted text-xs">No image</span>
                      )}
                    </td>
                    <td>{item.prediction ? diseaseDisplayName(item.prediction) : NA}</td>
                    <td>{percentOrNA(item.confidence)}</td>
                    <td>
                      <StatusBadge status={item.status} />
                    </td>
                    <td>{textOrNA(item.severity)}</td>
                    <td>
                      <span className="report-treatment" title={treatmentSummary(item)}>
                        {treatmentSummary(item)}
                      </span>
                    </td>
                    <td>
                      <Link className="btn btn-ghost btn-sm" to={`/results/${item.id}`}>
                        Open
                      </Link>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => handleRowPdf(item.id)}
                        disabled={rowBusy === item.id}
                        aria-label={`Download PDF for analysis ${item.id}`}
                      >
                        {rowBusy === item.id ? (
                          <Loader2 size={14} className="spin" aria-hidden="true" />
                        ) : (
                          <Download size={14} aria-hidden="true" />
                        )}
                        PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* This section is hidden on screen and only rendered by the browser's Print action. */}
      <section className="print-report" aria-label="Printable report">
        <h1>TomatoCare AI</h1>
        <p>Detection report generated {formatDateTime(new Date().toISOString())}</p>
        <p>
          Total scans: {Number(summary.total) || 0} · Healthy: {Number(summary.healthy) || 0} ·
          Diseased: {Number(summary.diseased) || 0}
        </p>
        <h2>Disease-wise statistics</h2>
        <ul>
          {diseaseStats.map((entry) => (
            <li key={entry.name}>
              {diseaseDisplayName(entry.name)} — {Number(entry.count) || 0} scan(s)
            </li>
          ))}
        </ul>
        <h2>Analysis records</h2>
        {items.length === 0 ? (
          <p>No analyses are stored for this account yet.</p>
        ) : (
          items.map((item) => (
            <article className="print-record" key={item.id}>
              <h3>Analysis #{item.id} — {formatDateTime(item.created_at)}</h3>
              {item.image_url && (
                <img src={imageUrl(item.image_url)} alt="Submitted tomato leaf" />
              )}
              <dl>
                <dt>Disease</dt>
                <dd>
                  {item.prediction
                    ? diseaseDisplayName(item.prediction)
                    : 'Not classified (uncertain)'}
                </dd>
                <dt>Health status</dt>
                <dd>{item.status || NA}</dd>
                <dt>Confidence</dt>
                <dd>{percentOrNA(item.confidence)}</dd>
                {item.message && (
                  <>
                    <dt>Result note</dt>
                    <dd>{item.message}</dd>
                  </>
                )}
              </dl>
              <h4>Recommended treatment &amp; prevention</h4>
              {item.disease_info ? (
                <>
                  <p>{item.disease_info.description}</p>
                  <ul>
                    {(item.disease_info.treatment || []).map((text, index) => (
                      <li key={`t-${index}`}>{text}</li>
                    ))}
                    {(item.disease_info.prevention || []).map((text, index) => (
                      <li key={`p-${index}`}>{text}</li>
                    ))}
                  </ul>
                </>
              ) : (
                <p>Consult a local agricultural expert for confirmation and treatment decisions.</p>
              )}
              <p className="print-advice">
                Always follow the product label and consult a local agricultural expert before
                applying any chemical treatment.
              </p>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
