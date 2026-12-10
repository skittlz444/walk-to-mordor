/**
 * Full-screen painting viewer for The Year in Art.
 *
 * The modal is rendered outside the `.yir-card`, so the share poster (which
 * clones only the card) can never contain the overlay. It is a standard
 * accessible dialog: labelled by the painting title, Escape or the backdrop
 * closes it, Tab is trapped inside, focus lands on the close button on open and
 * returns to the painting button that opened it.
 *
 * Keyboard handling is attached to `document` while the dialog is open, so
 * Escape and the Tab trap keep working even after a click moves focus to
 * `<body>` or to the dialog container — the painting, caption and padding are
 * not focusable. A `focusin` guard pulls any escaped focus back to the close
 * button.
 */
import { useEffect, useRef } from 'preact/hooks';
import type { YearInArtImage } from './cards';

export interface ArtLightboxProps {
  image: YearInArtImage;
  onClose: () => void;
  /** The grid button to focus again when the dialog closes. */
  returnFocusTo?: HTMLElement | null;
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function ArtLightbox({ image, onClose, returnFocusTo }: ArtLightboxProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    let open = true;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;

      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE))
        .filter((element) => !element.hasAttribute('disabled'));
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !dialog.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialog.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    }

    /**
     * A click on a non-focusable part of the dialog can blur the close button
     * to `<body>` (or focus the `tabindex="-1"` dialog itself). Redirect
     * either case back to the close control so Tab and Escape keep working.
     */
    function handleFocusIn() {
      const dialog = dialogRef.current;
      if (!open || !dialog) return;
      const active = document.activeElement;
      if (!dialog.contains(active) || active === dialog) closeRef.current?.focus();
    }

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('focusin', handleFocusIn);

    return () => {
      open = false;
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('focusin', handleFocusIn);
      document.body.style.overflow = previousOverflow;
      if (returnFocusTo?.isConnected) returnFocusTo.focus();
    };
  }, [returnFocusTo]);

  function handleBackdropClick(event: MouseEvent) {
    if (event.target === event.currentTarget) onClose();
  }

  return (
    <div
      class="yir-lightbox"
      onClick={handleBackdropClick}
    >
      <div
        ref={dialogRef}
        class="yir-lightbox-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="yir-lightbox-title"
        tabIndex={-1}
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
