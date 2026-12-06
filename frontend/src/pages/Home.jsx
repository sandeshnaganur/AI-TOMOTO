import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Camera,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Heart,
  HeartPulse,
  Images,
  Leaf,
  Lightbulb,
  ScanSearch,
  ShieldCheck,
  Sprout,
  UploadCloud,
} from 'lucide-react';
import api from '../api/client';
import WeatherCard from '../components/WeatherCard';
import { useAuth } from '../context/AuthContext';
import { GALLERY } from '../data/gallery';
import { diseaseDisplayName, displayClasses } from '../utils/diseaseDisplay';

const HERO_IMAGE =
  'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=1800&q=80';

const FEATURES = [
  {
    Icon: Camera,
    title: 'Snap or upload',
    text: 'Take a photo with your phone camera or choose an image you already have.',
  },
  {
    Icon: ScanSearch,
    title: 'AI leaf analysis',
    text: 'A trained model examines the leaf and reports what it can see.',
  },
  {
    Icon: ShieldCheck,
    title: 'Honest confidence',
    text: 'Unclear photos are flagged as uncertain instead of given a guess.',
  },
  {
    Icon: ClipboardList,
    title: 'Practical guidance',
    text: 'Get symptoms, causes, treatment and prevention advice in plain English.',
  },
  {
    Icon: CalendarClock,
    title: 'Saved history',
    text: 'Keep track of every analysis so you can watch your crop over time.',
  },
  {
    Icon: Heart,
    title: 'Organic options',
    text: 'See organic and chemical treatment choices, with safety notes included.',
  },
];

const STEPS = [
  {
    number: 1,
    Icon: UploadCloud,
    title: 'Upload or capture a leaf',
    text: 'Take a clear photo of a single tomato leaf, or upload one from your device.',
  },
  {
    number: 2,
    Icon: ScanSearch,
    title: 'AI analyzes the image',
    text: 'The model checks the leaf against the ten tomato-leaf classes it was trained to recognize.',
  },
  {
    number: 3,
    Icon: ClipboardList,
    title: 'See results and next steps',
    text: 'Review the result and the suggested care steps, then save it to your history.',
  },
];

/**
 * Reveals `.reveal` elements as they enter the viewport. Falls back to showing
 * everything immediately when IntersectionObserver is not available.
 */
function useScrollReveal(scopeRef) {
  useEffect(() => {
    const root = scopeRef.current;
    if (!root) return undefined;

    const elements = Array.from(root.querySelectorAll('.reveal'));
    if (typeof IntersectionObserver === 'undefined') {
      elements.forEach((element) => element.classList.add('is-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' },
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [scopeRef]);
}

export default function Home() {
  const { isAuthenticated } = useAuth();
  const pageRef = useRef(null);
  const [stats, setStats] = useState(null);
  const classNames = useMemo(() => displayClasses(), []);
  useScrollReveal(pageRef);

  useEffect(() => {
    let active = true;
    api
      .get('/api/stats/public')
      .then(({ data }) => {
        if (active) setStats(data);
      })
      .catch(() => {
        // Keep the dashboard honest: show "—" instead of invented totals.
        if (active) setStats(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const detectedHref = isAuthenticated ? '/detect' : '/login';
  const detectedState = isAuthenticated ? undefined : { from: { pathname: '/detect' } };
  const startedHref = detectedHref;
  const startedState = detectedState;
  const statValue = (value) =>
    stats && Number.isFinite(Number(value)) ? Number(value).toLocaleString() : '—';

  return (
    <div className="home-page" ref={pageRef}>
      {/* ---------------------------------------------------------------- */}
      {/* Hero                                                             */}
      {/* ---------------------------------------------------------------- */}
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-media" aria-hidden="true">
          <img
            className="hero-image"
            src={HERO_IMAGE}
            alt=""
            onError={(event) => {
              event.currentTarget.style.display = 'none';
            }}
          />
          <div className="hero-overlay" />
        </div>

        <div className="container hero-inner">
          <div className="hero-grid">
            <div className="hero-copy">
              <p className="hero-kicker">TomatoCare AI</p>
              <h1 id="hero-title" className="hero-title">
                Welcome to TomatoCare AI
              </h1>
              <p className="hero-description">
                TomatoCare AI helps you spot common tomato leaf diseases early from a clear photo
                and understand what to do next.
              </p>

              <div className="hero-actions">
                <Link className="btn btn-primary btn-lg" to={startedHref} state={startedState}>
                  Get Started
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
                <Link className="btn btn-outline btn-lg hero-btn-outline" to={detectedHref} state={detectedState}>
                  <Camera size={18} aria-hidden="true" />
                  Detect Disease
                </Link>
              </div>

              <ul className="hero-points" aria-label="Key benefits">
                <li>
                  <CheckCircle2 size={16} aria-hidden="true" /> No guesswork on unclear photos
                </li>
                <li>
                  <CheckCircle2 size={16} aria-hidden="true" /> Advice you can act on
                </li>
              </ul>
            </div>

            {/* Clearly labelled illustration — never a real prediction. */}
            <div className="hero-preview" aria-label="User interface preview, not a real analysis">
              <div className="preview-head">
                <span className="preview-badge">UI Preview</span>
                <span className="preview-head-title">How a result will appear</span>
              </div>
              <div className="preview-flow">
                <div className="preview-step">
                  <span className="preview-step-icon" aria-hidden="true">
                    <Camera size={20} />
                  </span>
                  <span>Camera</span>
                </div>
                <ArrowRight className="preview-arrow" size={18} aria-hidden="true" />
                <div className="preview-step">
                  <span className="preview-step-icon" aria-hidden="true">
                    <ScanSearch size={20} />
                  </span>
                  <span>AI Model</span>
                </div>
                <ArrowRight className="preview-arrow" size={18} aria-hidden="true" />
                <div className="preview-step">
                  <span className="preview-step-icon" aria-hidden="true">
                    <ClipboardList size={20} />
                  </span>
                  <span>Result</span>
                </div>
              </div>
              <div className="preview-result">
                <div className="preview-line preview-line-wide" />
                <div className="preview-line" />
                <div className="preview-line preview-line-short" />
                <p className="preview-placeholder">Your analysis appears here after a real scan.</p>
              </div>
              <p className="preview-note">
                Illustration only. No disease prediction is shown on this page.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* About                                                            */}
      {/* ---------------------------------------------------------------- */}
      <section className="section home-section" id="about">
        <div className="container">
          <div className="section-head reveal">
            <p className="eyebrow">About the project</p>
            <h2 className="section-title">Early detection, better harvests</h2>
            <p className="section-subtitle">
              TomatoCare AI is a student project that brings machine learning to everyday
              farming. It helps you notice possible leaf diseases early, understand what to look
              for, and choose a sensible next step for your crop.
            </p>
          </div>

          <div className="about-grid">
            <article className="card card-hover about-point reveal">
              <span className="about-icon" aria-hidden="true">
                <Sprout size={24} />
              </span>
              <h3>Made for the field</h3>
              <p className="muted">
                A simple photo is all you need. The interface works on a phone, tablet or computer.
              </p>
            </article>
            <article className="card card-hover about-point reveal">
              <span className="about-icon" aria-hidden="true">
                <Lightbulb size={24} />
              </span>
              <h3>Clear, useful answers</h3>
              <p className="muted">
                Results are written in everyday language, with care steps you can actually use.
              </p>
            </article>
            <article className="card card-hover about-point reveal">
              <span className="about-icon" aria-hidden="true">
                <ShieldCheck size={24} />
              </span>
              <h3>Responsible by design</h3>
              <p className="muted">
                If the model is not confident, we say so and ask for another clear photo instead of
                inventing an answer.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* How it works — exactly three steps                               */}
      {/* ---------------------------------------------------------------- */}
      <section className="section home-section how-section" id="how-it-works">
        <div className="container">
          <div className="section-head text-center reveal">
            <p className="eyebrow">How it works</p>
            <h2 className="section-title">Three simple steps</h2>
            <p className="section-subtitle">
              From leaf photo to useful guidance in a few moments.
            </p>
          </div>

          <div className="steps-grid">
            {STEPS.map(({ number, Icon, title, text }) => (
              <article className="step-card reveal" key={number}>
                <span className="step-number" aria-hidden="true">
                  {number}
                </span>
                <span className="step-icon" aria-hidden="true">
                  <Icon size={22} />
                </span>
                <h3>{title}</h3>
                <p className="muted">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Features                                                         */}
      {/* ---------------------------------------------------------------- */}
      <section className="section home-section" id="features">
        <div className="container">
          <div className="section-head reveal">
            <p className="eyebrow">Features &amp; benefits</p>
            <h2 className="section-title">Everything you need in one place</h2>
            <p className="section-subtitle">
              Practical tools built around the way farmers actually work.
            </p>
          </div>

          <div className="grid grid-3 feature-grid">
            {FEATURES.map(({ Icon, title, text }) => (
              <article className="card card-hover feature-card reveal" key={title}>
                <span className="feature-icon" aria-hidden="true">
                  <Icon size={22} />
                </span>
                <h3>{title}</h3>
                <p className="muted">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Dashboard stats + live weather                                   */}
      {/* ---------------------------------------------------------------- */}
      <section className="section home-section dashboard-preview" id="dashboard-preview">
        <div className="container">
          <div className="section-head reveal">
            <p className="eyebrow">At a glance</p>
            <h2 className="section-title">Your tomato health dashboard</h2>
            <p className="section-subtitle">
              Real counts from saved analyses, plus live weather for your location.
            </p>
          </div>

          <div className="home-stats-grid">
            <article className="card stat-tile reveal">
              <span className="stat-icon" aria-hidden="true"><Activity size={22} /></span>
              <p className="stat-label">Total scans</p>
              <strong className="stat-number">{statValue(stats?.total_scans)}</strong>
              <p className="muted text-xs">Saved analyses across this website</p>
            </article>
            <article className="card stat-tile reveal">
              <span className="stat-icon stat-icon-healthy" aria-hidden="true"><HeartPulse size={22} /></span>
              <p className="stat-label">Healthy leaves</p>
              <strong className="stat-number">{statValue(stats?.healthy_leaves)}</strong>
              <p className="muted text-xs">Scans classified as healthy</p>
            </article>
            <article className="card stat-tile reveal">
              <span className="stat-icon stat-icon-diseased" aria-hidden="true"><ShieldCheck size={22} /></span>
              <p className="stat-label">Detected diseases</p>
              <strong className="stat-number">{statValue(stats?.detected_diseases)}</strong>
              <p className="muted text-xs">Distinct diseases found in scans</p>
            </article>
          </div>

          <div className="home-lower-grid">
            <WeatherCard />
            <aside className="card gallery-promo reveal">
              <span className="gallery-promo-icon" aria-hidden="true"><Images size={28} /></span>
              <h3>Learn the signs visually</h3>
              <p className="muted">
                Browse labelled tomato leaf photographs for all ten supported conditions, from
                healthy leaves to spider mite damage.
              </p>
              <div
                className="gallery-preview-strip"
                aria-label="Sample gallery photographs"
                data-i18n-skip
              >
                {GALLERY.slice(0, 3).map((item) => (
                  <figure key={item.slug}>
                    <img
                      src={item.image}
                      alt={`${diseaseDisplayName(item.canonical)} leaf`}
                      loading="lazy"
                    />
                    <figcaption>{diseaseDisplayName(item.canonical)}</figcaption>
                  </figure>
                ))}
              </div>
              <div className="gallery-promo-actions">
                <Link className="btn btn-primary" to="/gallery">
                  Open leaf gallery
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link className="btn btn-outline" to="/diseases">
                  Disease library
                </Link>
              </div>
              <p className="muted text-xs gallery-promo-note">
                Reference images are for learning only — they are never used as predictions.
              </p>
            </aside>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Supported classes                                                */}
      {/* ---------------------------------------------------------------- */}
      <section className="section home-section diseases-section" id="supported-diseases">
        <div className="container">
          <div className="section-head text-center reveal">
            <p className="eyebrow">Supported diseases</p>
            <h2 className="section-title">What the model recognizes</h2>
            <p className="section-subtitle">
              The model was trained on these ten tomato-leaf classes, listed in the order it reports them.
            </p>
          </div>

          <ul className="disease-chips">
            {classNames.map((name, index) => (
              <li className="disease-chip reveal" key={name}>
                <span className="disease-chip-index" aria-hidden="true">
                  {index + 1}
                </span>
                <Leaf size={17} aria-hidden="true" />
                <span>{name}</span>
              </li>
            ))}
          </ul>
          <p className="diseases-note text-center muted text-sm reveal">
            “Healthy” is a class too — it means no disease was visible in the photo.
          </p>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Final CTA                                                        */}
      {/* ---------------------------------------------------------------- */}
      <section className="cta-band">
        <div className="container cta-inner reveal">
          <div>
            <h2 className="cta-title">Ready to take a closer look at your crop?</h2>
            <p className="cta-copy">
              Create a free account to analyze leaves and keep your results in one place.
            </p>
          </div>
          <div className="cta-actions">
            <Link
              className="btn btn-primary btn-lg"
              to={isAuthenticated ? '/detect' : '/login'}
              state={isAuthenticated ? undefined : { from: { pathname: '/detect' } }}
            >
              {isAuthenticated ? 'Analyze a leaf' : 'Get started free'}
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link className="btn btn-outline btn-lg cta-secondary" to="/contact">
              <BarChart3 size={18} aria-hidden="true" />
              Learn more
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
