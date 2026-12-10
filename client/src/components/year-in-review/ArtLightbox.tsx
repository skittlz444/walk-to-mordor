/**
 * Full-screen painting viewer for The Year in Art.
 *
 * The modal is rendered outside the `.yir-card`, so the share poster (which
 * clones only the card) can never contain the overlay. It is a standard
 * accessible dialog: labelled by the painting title, Escape or the backdrop
 * closes it, Tab is trapped inside, focus lands on the close button on open and
 * returns to the painting button that opened it.
 */
import { useEffect, useRef } from 'preact/hooks';
import type { KeyboardEvent as PreactKeyboardEvent } from 'preact';
import type { YearInArtImage } from './cards';

export interface ArtLightboxProps {
  image: YearInArtImage;
  onClose: () => void;
  /** The grid button to focus again when the dialog closes. */
  returnFocusTo?: HTMLElement | null;
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function ArtLightbox({ image, onClose, returnFocusTo }: ArtLightboxProps) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      if (returnFocusTo?.isConnected) returnFocusTo.focus();
    };
  }, [returnFocusTo]);

  function handleKeyDown(event: PreactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key !== 'Tab') return;

    const dialog = overlayRef.current?.querySelector<HTMLElement>('[role="dialog"]');
    if (!dialog) return;
    const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE))
      .filter((element) => !element.hasAttribute('disabled'));
    if (focusable.length === 0) {
      event.preventDefault();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !dialog.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function handleBackdropClick(event: MouseEvent) {
    if (event.target === event.currentTarget) onClose();
  }

  return (
    <div
      ref={overlayRef}
      class="yir-lightbox"
      onClick={handleBackdropClick}
      onKeyDown={handleKeyDown}
    >
      <div
        class="yir-lightbox-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="yir-lightbox-title"
      >
        <h2 id="yir-lightbox-title" class="yir-visually-hidden">{image.label}</h2>
        <button
          ref={closeRef}
          type="button"
          class="yir-lightbox-close"
          aria-label="Close painting"
          onClick={onClose}
        >
          <span aria-hidden="true">×</span>
        </button>
        <figure class="yir-lightbox-figure">
          <img class="yir-lightbox-image" src={image.src} alt={image.label} />
          <figcaption class="yir-lightbox-caption">{image.label}</figcaption>
        </figure>
      </div>
    </div>
  );
}
