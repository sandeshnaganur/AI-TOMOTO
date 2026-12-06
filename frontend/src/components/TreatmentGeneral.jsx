import { AlertTriangle, Droplets, Scissors, ShieldCheck, Sprout, Stethoscope } from 'lucide-react';

const CARE_SECTIONS = [
  {
    Icon: Droplets,
    title: 'Water and soil',
    items: [
      'Water at the base early in the morning with drip or a soaker hose so foliage dries quickly.',
      'Mulch around the base to stop soil splash and conserve moisture.',
      'Keep soil evenly moist but well drained; avoid waterlogging and overhead evening watering.',
      'Rotate tomato crops away from infected beds for 2–4 years where possible.',
    ],
  },
  {
    Icon: Scissors,
    title: 'Remove and isolate affected material',
    items: [
      'Prune badly spotted leaves with clean, disinfected tools and work from the bottom up.',
      'Bag and destroy infected leaves, fruit and debris; do not add them to the compost heap.',
      'Isolate new or suspect plants for a few days before placing them beside healthy crops.',
      'Wash hands and sanitise tools after handling infected plant material.',
    ],
  },
  {
    Icon: Stethoscope,
    title: 'Consult an expert',
    items: [
      'Ask a local agronomist or extension officer to confirm the diagnosis before spraying.',
      'Always read the product label for dose, protective equipment and pre-harvest interval.',
      'Take a clear leaf photo and note recent weather when you contact an expert.',
    ],
  },
];

/**
 * General after-detection care shared by results, history and the disease
 * library. This advice never changes a model prediction; it is educational.
 */
export default function TreatmentGeneral({ compact = false }) {
  return (
    <section className={`card treatment-general${compact ? ' compact' : ''}`} aria-labelledby="general-care-title">
      <div className="card-header">
        <div>
          <p className="eyebrow">After detection</p>
          <h2 className="card-title" id="general-care-title">
            <ShieldCheck size={19} aria-hidden="true" />
            General care and next steps
          </h2>
        </div>
        <Sprout size={24} className="treatment-leaf" aria-hidden="true" />
      </div>
      <div className="card-body treatment-general-grid">
        {CARE_SECTIONS.map(({ Icon, title, items }) => (
          <div className="treatment-block" key={title}>
            <h3>
              <Icon size={17} aria-hidden="true" />
              {title}
            </h3>
            <ul className="info-list">
              {items.map((item) => (
                <li key={item}>
                  <Icon size={14} aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="treatment-safety">
        <AlertTriangle size={17} aria-hidden="true" />
        <p>
          This guidance is educational. Confirm any chemical treatment with a local expert and
          follow the product label and local regulations.
        </p>
      </div>
    </section>
  );
}
