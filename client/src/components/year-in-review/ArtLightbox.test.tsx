import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ArtLightbox } from './ArtLightbox';
import type { YearInArtImage } from './cards';

const IMAGE: YearInArtImage = {
  imageId: 'home',
  label: 'Bag End',
  src: '/img/highres/home.webp',
  group: 'home',
};

function renderLightbox(onClose = vi.fn(), returnFocusTo: HTMLElement | null = null) {
  return render(<ArtLightbox image={IMAGE} onClose={onClose} returnFocusTo={returnFocusTo} />);
}

afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
  document.body.removeAttribute('tabindex');
});

describe('ArtLightbox', () => {
  it('renders an accessible dialog labelled by the painting title', () => {
    const { container, getByRole } = renderLightbox();

    const dialog = getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('tabindex')).toBe('-1');
    const labelledBy = dialog.getAttribute('aria-labelledby');
    expect(labelledBy).toBeTruthy();
    expect(container.querySelector(`#${labelledBy}`)?.textContent).toBe('Bag End');

    const image = container.querySelector<HTMLImageElement>('.yir-lightbox-image');
    expect(image?.getAttribute('src')).toBe(IMAGE.src);
    expect(image?.getAttribute('alt')).toBe('Bag End');
    expect(container.querySelector('.yir-lightbox-caption')?.textContent).toBe('Bag End');
    expect(container.querySelectorAll('.yir-art')).toHaveLength(0);
  });

  it('focuses the close button, traps Tab and locks body scroll', () => {
    const { container, getByRole } = renderLightbox();

    const close = getByRole('button', { name: 'Close painting' });
    expect(document.activeElement).toBe(close);
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(container.querySelector('.yir-lightbox') as HTMLElement, { key: 'Tab' });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(container.querySelector('.yir-lightbox') as HTMLElement, {
      key: 'Tab',
      shiftKey: true,
    });
    expect(document.activeElement).toBe(close);
  });

  it('closes on Escape, the close button and a backdrop click only', () => {
    const onEscape = vi.fn();
    const escape = renderLightbox(onEscape);
    fireEvent.keyDown(escape.container.querySelector('.yir-lightbox') as HTMLElement, { key: 'Escape' });
    expect(onEscape).toHaveBeenCalledTimes(1);
    escape.unmount();

    const onButton = vi.fn();
    const button = renderLightbox(onButton);
    fireEvent.click(button.getByRole('button', { name: 'Close painting' }));
    expect(onButton).toHaveBeenCalledTimes(1);
    button.unmount();

    const onBackdrop = vi.fn();
    const backdrop = renderLightbox(onBackdrop);
    fireEvent.click(backdrop.container.querySelector('.yir-lightbox-dialog') as HTMLElement);
    expect(onBackdrop).not.toHaveBeenCalled();
    fireEvent.click(backdrop.container.querySelector('.yir-lightbox') as HTMLElement);
    expect(onBackdrop).toHaveBeenCalledTimes(1);
  });

  it('keeps focus and keyboard control after clicking the painting', () => {
    const onClose = vi.fn();
    const { container, getByRole } = renderLightbox(onClose);
    const close = getByRole('button', { name: 'Close painting' });
    const dialog = getByRole('dialog');

    expect(document.activeElement).toBe(close);

    // The painting and caption are not focusable, so a real click blurs the
    // close button to <body>. Reproduce that focus loss explicitly.
    fireEvent.click(container.querySelector('.yir-lightbox-image') as HTMLElement);
    expect(onClose, 'clicking the painting closed the dialog').not.toHaveBeenCalled();
    document.body.setAttribute('tabindex', '-1');
    document.body.focus();
    fireEvent.focusIn(document.body);

    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(close);

    // Chromium focuses the tabindex="-1" dialog itself in some click paths;
    // that must also land on the close control.
    (dialog as HTMLElement).focus();
    fireEvent.focusIn(dialog);
    expect(document.activeElement).toBe(close);

    // Escape is handled on document, so it works from the restored focus.
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    // Tab and Shift+Tab still cycle inside the dialog.
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(close);
  });

  it('returns focus to the triggering button on close and unlocks body scroll', async () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();

    const view = renderLightbox(vi.fn(), trigger);
    expect(document.body.style.overflow).toBe('hidden');

    view.unmount();
    await waitFor(() => expect(document.body.style.overflow).not.toBe('hidden'));
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });
});
