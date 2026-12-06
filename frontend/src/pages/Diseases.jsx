import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Bug,
  ChevronRight,
  FlaskConical,
  Image as ImageIcon,
  Leaf,
  ShieldAlert,
  ShieldCheck,
  Sprout,
} from 'lucide-react';
import api from '../api/client';
import Loader from '../components/Loader';
import PageHeader from '../components/PageHeader';
import TreatmentGeneral from '../components/TreatmentGeneral';
import { diseaseDisplayName } from '../utils/diseaseDisplay';

const NA = 'Not Available';

/** Local labelled illustrations for every supported tomato-leaf class. */
const ILLUSTRATIONS = new Set([
  'bacterial-spot',
  'early-blight',
  'healthy',
  'late-blight',
  'leaf-mold',
  'mosaic-virus',
  'septoria-leaf-spot',
  'spider-mites',
  'target-spot',
  'yellow-leaf-curl-virus',
]);

function errorMessage(error, fallback) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (detail?.message) return detail.message;
  return error?.response?.data?.message || error?.message || fallback;
}

/** Prefer the API display title, then the canonical class mapping. */
function displayName(entry, fallback = '') {
  return entry?.display_name || diseaseDisplayName(entry?.name || fallback);
}

function ReferenceImage({ src, slug, alt, className }) {
  const [useLocal, setUseLocal] = useState(false);
  const [failed, setFailed] = useState(false);
  const localSrc = `/reference/${slug}.svg`;
  const currentSrc = useLocal ? localSrc : src;

  if (failed || !currentSrc) {
    return (
      <div className={`reference-fallback ${className || ''}`} aria-label={alt}>
        <ImageIcon size={30} aria-hidden="true" />
        <span>Image unavailable</span>
      </div>
    );
  }

  return (
    <img
      className={className}
      src={currentSrc}
      alt={alt}
      loading="lazy"
      onError={() => {
        if (!useLocal && ILLUSTRATIONS.has(slug)) setUseLocal(true);
        else setFailed(true);
      }}
    />
  );
}

function GuidanceList({ items, Icon }) {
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

function GuidanceBlock({ title, hint, Icon, children }) {
  return (
    <section className="disease-guidance-block">
      <h4>
        <Icon size={17} aria-hidden="true" />
        {title}
      </h4>
      {hint && <p className="muted text-xs disease-hint">{hint}</p>}
      {children}
    </section>
  );
}

export default function Diseases() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchParams] = useSearchParams();
  const [selectedSlug, setSelectedSlug] = useState(() => searchParams.get('condition') || '');
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const detailRef = useRef(null);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/api/diseases');
      setItems(Array.isArray(data?.items) ? data.items : []);
    } catch (err) {
      setError(errorMessage(err, 'Could not load the disease information.'));
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    setSelectedSlug(searchParams.get('condition') || '');
  }, [searchParams]);

  useEffect(() => {
    if (!selectedSlug) return undefined;
    let active = true;
    setDetailLoading(true);
    setDetailError('');
    setDetail(null);
    api
      .get(`/api/diseases/${selectedSlug}`)
      .then(({ data }) => {
        if (active) setDetail(data);
      })
      .catch((err) => {
        if (active) setDetailError(errorMessage(err, 'Could not load this disease guide.'));
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedSlug]);

  useEffect(() => {
    if (detail && detailRef.current) {
      detailRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [detail]);

  return (
    <div className="diseases-page">
      <PageHeader
        eyebrow="Disease information"
        title="Know what you are looking at"
        description="Plain-language guides for every tomato-leaf condition this app can recognize. Open a card to read the full guidance."
        icon={BookOpen}
        actions={
          <Link className="btn btn-outline" to="/detect">
            <Sprout size={16} aria-hidden="true" />
            Analyze a leaf
          </Link>
        }
      />

      <div className="alert alert-info disease-general-note">
        <AlertTriangle size={18} aria-hidden="true" />
        <div>
          <strong>General guidance only.</strong> This information is educational and may not match
          your exact situation. Consult a local agronomist or extension officer before using any
          chemical treatment, and always follow the product label and local regulations.
        </div>
      </div>

      {error && (
        <div className="alert alert-error mb-4" role="alert">
          <div className="alert-row">
            <span>{error}</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={loadList}>
              Retry
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <Loader page label="Loading disease guides…" />
      ) : items.length === 0 ? (
        <div className="card dash-empty">
          <span className="empty-icon" aria-hidden="true">
            <BookOpen size={34} />
          </span>
          <h2>No disease guides available</h2>
          <p className="muted">The disease catalogue could not be loaded. Please try again.</p>
        </div>
      ) : (
        <div className="disease-grid">
          {items.map((item) => {
            const isSelected = item.slug === selectedSlug;
            return (
              <button
                type="button"
                key={item.slug}
                className={`card disease-card${isSelected ? ' selected' : ''}`}
                onClick={() => setSelectedSlug(item.slug)}
                aria-pressed={isSelected}
              >
                <div className="disease-card-image">
                  <ReferenceImage
                    src={item.photo || item.reference_image}
                    slug={item.slug}
                    alt={`${displayName(item, item.slug)} tomato leaf`}
                    className="disease-reference-img"
                  />
                </div>
                <div className="disease-card-body">
                  <h3>{displayName(item, item.slug)}</h3>
                  <p className="muted text-sm">
                    {item.short_description || 'Open to read the full guide.'}
                  </p>
                  <span className="disease-card-link">
                    Read guide
                    <ChevronRight size={15} aria-hidden="true" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <p className="disease-placeholder-note muted text-sm">
        The images above are labelled PlantVillage reference photographs of tomato leaves. Local
        illustrations are used only if a photograph cannot be loaded. They are examples, not
        predictions for your own plant.
      </p>

      <div ref={detailRef} className="disease-detail-anchor">
        {selectedSlug && (
          <section className="card disease-detail-card" aria-live="polite">
            <div className="card-header">
              <div>
                <p className="eyebrow">Disease guide</p>
                <h2 className="card-title">{displayName(detail, selectedSlug)}</h2>
              </div>
              {(detail?.photo || detail?.reference_image) && (
                <ReferenceImage
                  src={detail.photo || detail.reference_image}
                  slug={selectedSlug}
                  alt={`${displayName(detail, selectedSlug)} tomato leaf`}
                  className="disease-detail-thumb"
                />
              )}
            </div>

            <div className="card-body">
              {detailLoading && <Loader label="Loading this guide…" />}

              {detailError && (
                <div className="alert alert-error" role="alert">
                  {detailError}
                </div>
              )}

              {detail && !detailLoading && (
                <div className="disease-detail-grid">
                  <div className="disease-guidance-column">
                    <GuidanceBlock title="What this is" Icon={BookOpen}>
                      <p>{detail.description || NA}</p>
                    </GuidanceBlock>
                    <GuidanceBlock
                      title="What you might see"
                      hint="Signs to look for on the leaf."
                      Icon={AlertTriangle}
                    >
                      <GuidanceList items={detail.symptoms} Icon={AlertTriangle} />
                    </GuidanceBlock>
                    <GuidanceBlock
                      title="Why it happens"
                      hint="Common conditions that encourage this problem."
                      Icon={Bug}
                    >
                      <GuidanceList items={detail.causes} Icon={Bug} />
                    </GuidanceBlock>
                  </div>

                  <div className="disease-guidance-column">
                    <GuidanceBlock
                      title="What to do now"
                      hint="Practical steps for an affected plant."
                      Icon={ShieldCheck}
                    >
                      <GuidanceList items={detail.treatment} Icon={ShieldCheck} />
                    </GuidanceBlock>
                    <GuidanceBlock
                      title="How to prevent it next time"
                      hint="Habits that lower the chance of a repeat."
                      Icon={Leaf}
                    >
                      <GuidanceList items={detail.prevention} Icon={Leaf} />
                    </GuidanceBlock>
                    <GuidanceBlock
                      title="Organic options"
                      hint="Non-synthetic approaches to try first."
                      Icon={Sprout}
                    >
                      <GuidanceList items={detail.organic_treatment} Icon={Sprout} />
                    </GuidanceBlock>
                  </div>

                  <div className="disease-guidance-column">
                    <GuidanceBlock
                      title="Chemical options — ask an expert first"
                      hint="General information only. Confirm with a local agronomist before use."
                      Icon={FlaskConical}
                    >
                      <GuidanceList items={detail.chemical_treatment} Icon={FlaskConical} />
                    </GuidanceBlock>
                    <div className="alert alert-warning safety-alert">
                      <ShieldAlert size={18} aria-hidden="true" />
                      <div>
                        <strong>Safety when handling chemicals</strong>
                        <GuidanceList items={detail.chemical_safety} Icon={ShieldAlert} />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {detail && !detailLoading && <TreatmentGeneral compact />}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
