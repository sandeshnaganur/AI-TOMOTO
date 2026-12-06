import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function ImageModal({ src, alt = '', onClose }) {
  useEffect(() => {
    if (!onClose) return undefined;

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

  const close = () => {
    if (onClose) onClose();
  };

  return (
    <div
      className="modal-overlay"
      role="presentation"
      onMouseDown={(event) => {
        // Only a click on the backdrop (not the dialog) dismisses the modal.
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-label={alt || 'Image preview'}
      >
        <button type="button" className="modal-close" onClick={close} aria-label="Close preview">
          <X size={20} />
        </button>
        {src && <img src={src} alt={alt} />}
        {alt && <p className="modal-caption">{alt}</p>}
      </div>
    </div>
  );
}
