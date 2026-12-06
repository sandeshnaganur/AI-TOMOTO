import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Camera,
  CheckCircle2,
  Cpu,
  Globe2,
  HeartHandshake,
  Leaf,
  ScanSearch,
  ShieldCheck,
  Sprout,
  Volume2,
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import { useI18n } from '../i18n/I18nContext';
import { localText } from '../i18n/translate';

const COPY = {
  en: {
    eyebrow: 'Project information',
    title: 'About TomatoCare AI',
    description:
      'A farmer-friendly tomato leaf health assistant built around one idea: a clear photo, an honest answer, and a practical next step.',
    missionTitle: 'Our mission',
    mission:
      'Tomato diseases can spread quickly. We want every farmer, even with a basic phone, to notice a problem early and know what to do next. TomatoCare AI focuses only on tomato leaves so the guidance stays clear and useful.',
    whatTitle: 'What TomatoCare AI does',
    what: [
      { Icon: Camera, title: 'Capture or upload', text: 'Use your phone camera or choose a JPG, JPEG or PNG photo from your gallery.' },
      { Icon: ScanSearch, title: 'Real AI analysis', text: 'A trained TensorFlow model classifies the leaf into one of ten supported tomato-leaf conditions.' },
      { Icon: BookOpen, title: 'Clear guidance', text: 'See symptoms, causes, treatment, organic options and prevention in simple language.' },
      { Icon: Volume2, title: 'Voice support', text: 'Listen to the result in English or Kannada using your device speech engine.' },
      { Icon: ShieldCheck, title: 'Saved history', text: 'Review past scans, compare results and download printable PDF reports.' },
      { Icon: Globe2, title: 'Local weather', text: 'Check temperature, humidity and rainfall so you can understand conditions around your plants.' },
    ],
    honestyTitle: 'Honest by design',
    honesty: [
      'A prediction appears only when a real trained model is loaded. No random or fake confidence values are ever generated.',
      'Photos that do not clearly look like a supported tomato leaf are reported as uncertain, with no disease name.',
      'Chemical advice is general information. Always read the product label and ask a local agriculture expert before spraying.',
      'Affected area, severity and health score are not reported because no validated measurement system is connected.',
    ],
    builtTitle: 'How we built it',
    built: [
      { Icon: Cpu, title: 'AI model', text: 'TensorFlow / Keras convolutional neural network with OpenCV image preprocessing.' },
      { Icon: Sprout, title: 'Backend', text: 'FastAPI with a database that stores only your own analyses and reports.' },
      { Icon: Leaf, title: 'Frontend', text: 'React with a responsive green-and-white design for phones, tablets and computers.' },
    ],
    futureTitle: 'Ready for tomorrow',
    future:
      'The architecture is prepared for farmer login profiles, regional weather alerts, weekly health reports, offline disease information and more crops in future versions. Today, the focus remains tomato leaf disease detection only.',
    faqTitle: 'Common questions',
    faqs: [
      { q: 'Can I use a photo of any plant?', a: 'No. This version only accepts tomato leaf images. Other leaves or objects are rejected as uncertain.' },
      { q: 'Do I need an internet connection?', a: 'Yes for AI analysis and live weather. Disease guides already loaded in the app can still be read offline in your browser cache.' },
      { q: 'Is the AI 100 percent accurate?', a: 'No. It is a decision-support tool. Confirm unusual results with a local agriculture expert before taking strong action.' },
      { q: 'Is my data private?', a: 'Analyses are stored under your account and are not shared with other farmers.' },
    ],
    ctaTitle: 'Ready to check your crop?',
    ctaText: 'Take a clear leaf photo and let the AI help you decide the next step.',
    ctaButton: 'Detect Disease',
    contactTitle: 'Project contact',
    contact: 'For questions about this project, use the Contact page or speak with your local agriculture extension officer.',
    contactButton: 'Open contact page',
  },
  kn: {
    eyebrow: 'ಯೋಜನೆಯ ಮಾಹಿತಿ',
    title: 'ಟೊಮ್ಯಾಟೊಕೇರ್ ಎಐ ಬಗ್ಗೆ',
    description:
      'ರೈತರಿಗೆ ಸುಲಭವಾದ ಟೊಮ್ಯಾಟೊ ಎಲೆ ಆರೋಗ್ಯ ಸಹಾಯಕ. ಒಂದು ಸ್ಪಷ್ಟ ಫೋಟೋ, ಪ್ರಾಮಾಣಿಕ ಉತ್ತರ ಮತ್ತು ಉಪಯುಕ್ತ ಮುಂದಿನ ಹೆಜ್ಜೆ.',
    missionTitle: 'ನಮ್ಮ ಉದ್ದೇಶ',
    mission:
      'ಟೊಮ್ಯಾಟೊ ರೋಗಗಳು ವೇಗವಾಗಿ ಹರಡಬಹುದು. ಸಾಮಾನ್ಯ ಫೋನ್ ಇರುವ ಪ್ರತಿಯೊಬ್ಬ ರೈತರೂ ಸಮಸ್ಯೆಯನ್ನು ಮೊದಲೇ ಗುರುತಿಸಿ ಏನು ಮಾಡಬೇಕೆಂದು ತಿಳಿಯಲಿ ಎಂಬುದು ನಮ್ಮ ಆಶಯ. ಈ ಅಪ್ಲಿಕೇಶನ್ ಕೇವಲ ಟೊಮ್ಯಾಟೊ ಎಲೆಗಳ ಮೇಲೆ ಗಮನ ಹರಿಸುತ್ತದೆ.',
    whatTitle: 'ಟೊಮ್ಯಾಟೊಕೇರ್ ಎಐ ಏನು ಮಾಡುತ್ತದೆ',
    what: [
      { Icon: Camera, title: 'ಫೋಟೋ ತೆಗೆಯಿರಿ ಅಥವಾ ಆಯ್ಕೆಮಾಡಿ', text: 'ಫೋನ್ ಕ್ಯಾಮರಾ ಬಳಸಿ ಅಥವಾ ಗ್ಯಾಲರಿಯಿಂದ JPG, JPEG, PNG ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ.' },
      { Icon: ScanSearch, title: 'ನಿಜವಾದ ಎಐ ವಿಶ್ಲೇಷಣೆ', text: 'ತರಬೇತಿ ಪಡೆದ TensorFlow ಮಾದರಿ ಎಲೆಯನ್ನು ಹತ್ತು ಬೆಂಬಲಿತ ಸ್ಥಿತಿಗಳಲ್ಲಿ ಒಂದಾಗಿ ಗುರುತಿಸುತ್ತದೆ.' },
      { Icon: BookOpen, title: 'ಸ್ಪಷ್ಟ ಮಾಹಿತಿ', text: 'ಲಕ್ಷಣಗಳು, ಕಾರಣಗಳು, ಚಿಕಿತ್ಸೆ, ಸಾವಯವ ಆಯ್ಕೆಗಳು ಮತ್ತು ತಡೆಗಟ್ಟುವಿಕೆಯನ್ನು ಸರಳ ಭಾಷೆಯಲ್ಲಿ ನೋಡಿ.' },
      { Icon: Volume2, title: 'ಧ್ವನಿ ಸಹಾಯ', text: 'ಸಾಧನದ ಧ್ವನಿ ವ್ಯವಸ್ಥೆಯಿಂದ ಫಲಿತಾಂಶವನ್ನು ಕನ್ನಡ ಅಥವಾ ಇಂಗ್ಲಿಷ್‍ನಲ್ಲಿ ಕೇಳಿ.' },
      { Icon: ShieldCheck, title: 'ಸಂಗ್ರಹಿತ ಇತಿಹಾಸ', text: 'ಹಳೆಯ ಪರೀಕ್ಷೆಗಳನ್ನು ನೋಡಿ, ಹೋಲಿಕೆ ಮಾಡಿ, ಮುದ್ರಿಸಬಹುದಾದ ಪಿಡಿಎಫ್ ವರದಿ ಡೌನ್‍ಲೋಡ್ ಮಾಡಿ.' },
      { Icon: Globe2, title: 'ಸ್ಥಳೀಯ ಹವಾಮಾನ', text: 'ತಾಪಮಾನ, ಆರ್ದ್ರತೆ ಮತ್ತು ಮಳೆಯನ್ನು ನೋಡಿ ಗಿಡಗಳ ಸುತ್ತಮುತ್ತಲಿನ ಪರಿಸ್ಥಿತಿಯನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳಿ.' },
    ],
    honestyTitle: 'ಪ್ರಾಮಾಣಿಕತೆಯಿಂದ ವಿನ್ಯಾಸ',
    honesty: [
      'ನಿಜವಾದ ತರಬೇತಿ ಪಡೆದ ಮಾದರಿ ಲೋಡ್ ಆದಾಗ ಮಾತ್ರ ಫಲಿತಾಂಶ ತೋರಿಸಲಾಗುತ್ತದೆ. ಯಾವುದೇ ನಕಲಿ ವಿಶ್ವಾಸದ ಅಂಕಿ ಇಲ್ಲ.',
      'ಬೆಂಬಲಿತ ಟೊಮ್ಯಾಟೊ ಎಲೆ ಎಂದು ಸ್ಪಷ್ಟವಾಗಿ ಕಾಣದ ಫೋಟೋಗಳನ್ನು ಅನಿಶ್ಚಿತ ಎಂದು ತೋರಿಸಲಾಗುತ್ತದೆ; ರೋಗದ ಹೆಸರನ್ನು ಹೇಳಲಾಗುವುದಿಲ್ಲ.',
      'ರಾಸಾಯನಿಕ ಸಲಹೆ ಸಾಮಾನ್ಯ ಮಾಹಿತಿ. ಸಿಂಪಡಿಸುವ ಮೊದಲು ಉತ್ಪನ್ನದ ಲೇಬಲ್ ಓದಿ ಸ್ಥಳೀಯ ಕೃಷಿ ತಜ್ಞರನ್ನು ಕೇಳಿ.',
      'ಪೀಡಿತ ಪ್ರದೇಶ, ತೀವ್ರತೆ ಮತ್ತು ಆರೋಗ್ಯ ಅಂಕ ತೋರಿಸಲಾಗುವುದಿಲ್ಲ; ಅಳತೆ ವ್ಯವಸ್ಥೆ ಸಂಪರ್ಕಗೊಂಡಿಲ್ಲ.',
    ],
    builtTitle: 'ಅದನ್ನು ಹೇಗೆ ನಿರ್ಮಿಸಿದ್ದೇವೆ',
    built: [
      { Icon: Cpu, title: 'ಎಐ ಮಾದರಿ', text: 'TensorFlow / Keras ಕನ್ವಲ್ಯೂಷನಲ್ ನ್ಯೂರಲ್ ನೆಟ್‍ವರ್ಕ್ ಮತ್ತು OpenCV ಚಿತ್ರ ಸಂಸ್ಕರಣೆ.' },
      { Icon: Sprout, title: 'ಬ್ಯಾಕೆಂಡ್', text: 'FastAPI ಮತ್ತು ಡೇಟಾಬೇಸ್; ನಿಮ್ಮ ವಿಶ್ಲೇಷಣೆಗಳು ಮಾತ್ರ ಸಂಗ್ರಹವಾಗುತ್ತವೆ.' },
      { Icon: Leaf, title: 'ಫ್ರಂಟೆಂಡ್', text: 'ಫೋನ್, ಟ್ಯಾಬ್ಲೆಟ್ ಮತ್ತು ಕಂಪ್ಯೂಟರ್‍ಗಳಿಗೆ ಹಸಿರು-ಬಿಳಿ React ವಿನ್ಯಾಸ.' },
    ],
    futureTitle: 'ನಾಳೆಗಾಗಿ ಸಿದ್ಧ',
    future:
      'ರೈತ ಪ್ರೊಫೈಲ್‍ಗಳು, ಪ್ರಾದೇಶಿಕ ಹವಾಮಾನ ಎಚ್ಚರಿಕೆಗಳು, ಸಾಪ್ತಾಹಿಕ ಆರೋಗ್ಯ ವರದಿಗಳು, ಆಫ್‍ಲೈನ್ ರೋಗ ಮಾಹಿತಿ ಮತ್ತು ಭವಿಷ್ಯದಲ್ಲಿ ಇನ್ನಷ್ಟು ಬೆಳೆಗಳಿಗೆ ವ್ಯವಸ್ಥೆ ಸಿದ್ಧವಾಗಿದೆ. ಇಂದು ಗಮನ ಕೇವಲ ಟೊಮ್ಯಾಟೊ ಎಲೆ ರೋಗ ಪತ್ತೆಯಲ್ಲಿದೆ.',
    faqTitle: 'ಸಾಮಾನ್ಯ ಪ್ರಶ್ನೆಗಳು',
    faqs: [
      { q: 'ಯಾವುದೇ ಗಿಡದ ಫೋಟೋ ಬಳಸಬಹುದೇ?', a: 'ಇಲ್ಲ. ಈ ಆವೃತ್ತಿ ಕೇವಲ ಟೊಮ್ಯಾಟೊ ಎಲೆಗಳನ್ನು ಮಾತ್ರ ಸ್ವೀಕರಿಸುತ್ತದೆ. ಇತರ ಎಲೆಗಳನ್ನು ಅನಿಶ್ಚಿತ ಎಂದು ತಿರಸ್ಕರಿಸಲಾಗುತ್ತದೆ.' },
      { q: 'ಇಂಟರ್ನೆಟ್ ಅಗತ್ಯವಿದೆಯೇ?', a: 'ಎಐ ವಿಶ್ಲೇಷಣೆ ಮತ್ತು ಲೈವ್ ಹವಾಮಾನಕ್ಕೆ ಹೌದು. ಈಗಾಗಲೇ ಲೋಡ್ ಆಗಿರುವ ರೋಗ ಮಾಹಿತಿಯನ್ನು ಬ್ರೌಸರ್ ಕ್ಯಾಶ್‍ನಿಂದ ಓದಬಹುದು.' },
      { q: 'ಎಐ ನೂರು ಪ್ರತಿಶತ ನಿಖರವೇ?', a: 'ಇಲ್ಲ. ಇದು ನಿರ್ಧಾರ ಬೆಂಬಲ ಸಾಧನ. ಅಸಾಮಾನ್ಯ ಫಲಿತಾಂಶಗಳನ್ನು ಸ್ಥಳೀಯ ಕೃಷಿ ತಜ್ಞರಿಂದ ದೃಢಪಡಿಸಿ.' },
      { q: 'ನನ್ನ ಡೇಟಾ ಖಾಸಗಿಯೇ?', a: 'ವಿಶ್ಲೇಷಣೆಗಳು ನಿಮ್ಮ ಖಾತೆಯಡಿಯಲ್ಲಿ ಸಂಗ್ರಹವಾಗುತ್ತವೆ ಮತ್ತು ಇತರ ರೈತರೊಂದಿಗೆ ಹಂಚಲಾಗುවුದಿಲ್ಲ.' },
    ],
    ctaTitle: 'ನಿಮ್ಮ ಬೆಳೆಯನ್ನು ಪರೀಕ್ಷಿಸಲು ಸಿದ್ಧರೇ?',
    ctaText: 'ಎಲೆಯ ಸ್ಪಷ್ಟ ಫೋಟೋ ತೆಗೆಯಿರಿ ಮತ್ತು ಎಐ ಸಹಾಯದಿಂದ ಮುಂದಿನ ಹೆಜ್ಜೆ ನಿರ್ಧರಿಸಿ.',
    ctaButton: 'ರೋಗ ಪತ್ತೆ ಮಾಡಿ',
    contactTitle: 'ಯೋಜನೆಯ ಸಂಪರ್ಕ',
    contact: 'ಈ ಯೋಜನೆಯ ಬಗ್ಗೆ ಪ್ರಶ್ನೆಗಳಿಗೆ ಸಂಪರ್ಕ ಪುಟ ಬಳಸಿ ಅಥವಾ ಸ್ಥಳೀಯ ಕೃಷಿ ವಿಸ್ತರಣಾಧಿಕಾರಿಯನ್ನು ಭೇಟಿಯಾಗಿ.',
    contactButton: 'ಸಂಪರ್ಕ ಪುಟ ತೆರೆಯಿರಿ',
  },
};

export default function About() {
  const { language } = useI18n();
  const c = COPY[language] || COPY.en;
  const L = (en, kn) => localText(en, kn, language);

  return (
    <div className="about-page" data-i18n-skip>
      <PageHeader eyebrow={c.eyebrow} title={c.title} description={c.description} icon={HeartHandshake} />

      <section className="card about-hero-card">
        <div className="about-hero-icon" aria-hidden="true">
          <Leaf size={34} />
        </div>
        <div>
          <h2>{c.missionTitle}</h2>
          <p>{c.mission}</p>
        </div>
      </section>

      <section className="about-section">
        <div className="section-head">
          <p className="eyebrow">{L('Farmer first', 'ರೈತರು ಮೊದಲು')}</p>
          <h2 className="section-title">{c.whatTitle}</h2>
        </div>
        <div className="grid grid-3 about-feature-grid">
          {c.what.map(({ Icon, title, text }) => (
            <article className="card card-hover about-feature" key={title}>
              <span className="about-icon" aria-hidden="true"><Icon size={22} /></span>
              <h3>{title}</h3>
              <p className="muted">{text}</p>
            </article>
          ))}
        </div>
      </section>

      <div className="about-two-col">
        <section className="card about-list-card">
          <div className="card-header">
            <h2 className="card-title">
              <ShieldCheck size={18} aria-hidden="true" />
              {c.honestyTitle}
            </h2>
          </div>
          <div className="card-body">
            <ul className="about-check-list">
              {c.honesty.map((item) => (
                <li key={item}>
                  <CheckCircle2 size={17} aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="card about-list-card">
          <div className="card-header">
            <h2 className="card-title">
              <Cpu size={18} aria-hidden="true" />
              {c.builtTitle}
            </h2>
          </div>
          <div className="card-body">
            <ul className="about-built-list">
              {c.built.map(({ Icon, title, text }) => (
                <li key={title}>
                  <span className="about-icon" aria-hidden="true"><Icon size={19} /></span>
                  <div>
                    <strong>{title}</strong>
                    <p className="muted text-sm">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <section className="card about-future-card">
        <span className="about-icon" aria-hidden="true"><Sprout size={24} /></span>
        <div>
          <h2>{c.futureTitle}</h2>
          <p>{c.future}</p>
        </div>
      </section>

      <section className="about-section">
        <div className="section-head">
          <p className="eyebrow">{L('Learn more', 'ಇನ್ನಷ್ಟು ತಿಳಿಯಿರಿ')}</p>
          <h2 className="section-title">{c.faqTitle}</h2>
        </div>
        <div className="about-faq-grid">
          {c.faqs.map(({ q, a }) => (
            <details className="card about-faq" key={q}>
              <summary>{q}</summary>
              <p className="muted">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="cta-band about-cta">
        <div className="container cta-inner">
          <div>
            <h2 className="cta-title">{c.ctaTitle}</h2>
            <p className="cta-copy">{c.ctaText}</p>
          </div>
          <div className="cta-actions">
            <Link className="btn btn-primary btn-lg" to="/detect">
              <ScanSearch size={18} aria-hidden="true" />
              {c.ctaButton}
            </Link>
            <Link className="btn btn-outline btn-lg" to="/contact">
              {c.contactButton}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <p className="about-contact-note muted text-sm">
        <BookOpen size={14} aria-hidden="true" />
        {c.contactTitle}: {c.contact}
      </p>
    </div>
  );
}
