export default function PageHeader({ eyebrow, title, description, icon: Icon, actions }) {
  return (
    <header className="page-header">
      <div className="page-header-main">
        {Icon && (
          <span className="page-header-icon" aria-hidden="true">
            <Icon size={26} strokeWidth={2} />
          </span>
        )}
        <div className="page-header-copy">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1 className="section-title">{title}</h1>
          {description && <p className="section-subtitle">{description}</p>}
        </div>
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  );
}
