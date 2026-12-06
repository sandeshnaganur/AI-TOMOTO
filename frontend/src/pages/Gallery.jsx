import { Link } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Images, Leaf } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import GALLERY, { GALLERY_CREDITS } from '../data/gallery';
import { diseaseDisplayName } from '../utils/diseaseDisplay';

const PHOTOS = GALLERY.flatMap((entry) => [
  {
    key: `${entry.slug}-1`,
    canonical: entry.canonical,
    image: entry.image,
  },
  {
    key: `${entry.slug}-2`,
    canonical: entry.canonical,
    image: entry.secondImage,
  },
]);

export default function Gallery() {
  return (
    <div className="gallery-page">
      <PageHeader
        eyebrow="Photo gallery"
        title="Tomato leaf reference gallery"
        description="Real, correctly labelled PlantVillage photos for every condition the AI can recognize. Use them to learn what each problem looks like."
        icon={Images}
        actions={
          <Link className="btn btn-outline" to="/">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to home
          </Link>
        }
      />

      <div className="alert alert-info gallery-note">
        <Leaf size={18} aria-hidden="true" />
        <div>
          These are reference photographs for learning only. The app does not use this gallery to
          make predictions — always submit your own leaf photo for a real analysis.
        </div>
      </div>

      <div className="gallery-grid" data-i18n-skip>
        {PHOTOS.map((photo) => (
          <figure className="gallery-card" key={photo.key}>
            <div className="gallery-image-wrap">
              <img
                src={photo.image}
                alt={`${diseaseDisplayName(photo.canonical)} tomato leaf reference`}
                loading="lazy"
                onError={(event) => {
                  event.currentTarget.style.display = 'none';
                }}
              />
            </div>
            <figcaption>{diseaseDisplayName(photo.canonical)}</figcaption>
          </figure>
        ))}
      </div>

      <section className="card gallery-credits">
        <div className="card-body">
          <h2>Image credits</h2>
          <p>
            Photos come from the{' '}
            <a href={GALLERY_CREDITS.url} target="_blank" rel="noreferrer">
              {GALLERY_CREDITS.title} <ExternalLink size={13} aria-hidden="true" />
            </a>{' '}
            — {GALLERY_CREDITS.authors}. Licence: {GALLERY_CREDITS.license}. Images were selected
            from folders whose labels match the ten classes used by this project.
          </p>
        </div>
      </section>
    </div>
  );
}
