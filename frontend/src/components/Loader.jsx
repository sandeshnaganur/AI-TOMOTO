export default function Loader({ page = false, label = 'Loading…' }) {
  return (
    <div
      className={page ? 'loader-page' : 'loader-inline'}
      role="status"
      aria-live="polite"
    >
      <span className="spinner" aria-hidden="true" />
      <span className="loader-label">{label}</span>
    </div>
  );
}
