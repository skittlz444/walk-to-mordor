import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';import { ArtLightbox } from './ArtLightbox';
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
});

describe('ArtLightbox', () => {
  it('renders an accessible dialog labelled by the painting title', () => {
    const { container, getByRole } = renderLightbox();

    const dialog = getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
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
