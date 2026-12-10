import { cleanup, render } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FitText, fitTextWithin } from './FitText';

class FakeResizeObserver {
  static instances: FakeResizeObserver[] = [];
  callback: ResizeObserverCallback;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    FakeResizeObserver.instances.push(this);
  }

  observe() {}
  unobserve() {}
  disconnect() {}
}

function mockBoxes(outer: HTMLElement, inner: HTMLElement, initialHeight: number, lines: number) {
  const state = { height: initialHeight };
  Object.defineProperty(outer, 'clientHeight', {
    configurable: true,
    get: () => state.height,
  });
  Object.defineProperty(inner, 'scrollHeight', {
    configurable: true,
    get: () => {
      const size = Number.parseFloat(inner.style.fontSize) || 32;
      return size * 1.4 * lines;
    },
  });
  return state;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  FakeResizeObserver.instances = [];
});

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
});

describe('fitTextWithin', () => {
  it('keeps short text at the design size', () => {
    const outer = document.createElement('div');
    const inner = document.createElement('div');
    let height = 400;
    Object.defineProperty(outer, 'clientHeight', { get: () => height });
    Object.defineProperty(inner, 'scrollHeight', { get: () => 120 });

    expect(fitTextWithin(outer, inner, 32, 14)).toBe(32);
    expect(inner.style.fontSize).toBe('32px');

    height = 120;
    expect(fitTextWithin(outer, inner, 32, 14)).toBe(32);
  });

  it('reduces the size until long text fits', () => {
    const outer = document.createElement('div');
    const inner = document.createElement('div');
    Object.defineProperty(outer, 'clientHeight', { get: () => 200 });
    Object.defineProperty(inner, 'scrollHeight', {
      get: () => (Number.parseFloat(inner.style.fontSize) || 32) * 1.4 * 8,
    });

    const size = fitTextWithin(outer, inner, 32, 14);
    expect(size).toBeLessThan(32);
    expect(size).toBeGreaterThanOrEqual(14);
    expect(inner.style.fontSize).toBe(`${size}px`);
    // 8 lines × 1.4 × size must fit the 200px box.
    expect(size * 1.4 * 8).toBeLessThanOrEqual(200);
    expect(outer.dataset.overflow).toBe('false');
  });

  it('falls back to internal scrolling when the minimum size still overflows', () => {
    const outer = document.createElement('div');
    const inner = document.createElement('div');
    Object.defineProperty(outer, 'clientHeight', { get: () => 40 });
    Object.defineProperty(inner, 'scrollHeight', {
      get: () => (Number.parseFloat(inner.style.fontSize) || 32) * 1.4 * 80,
    });

    const size = fitTextWithin(outer, inner, 32, 14);
    expect(size).toBe(14);
    expect(inner.style.fontSize).toBe('14px');
    expect(outer.dataset.overflow).toBe('true');
  });
});

describe('FitText', () => {
  it('re-fits when the available box is resized', () => {
    const { container } = render(
      <FitText className="yir-quote" max={30}>A verse long enough to need shrinking.</FitText>,
    );
    const outer = container.querySelector<HTMLElement>('.yir-fit');
    const inner = container.querySelector<HTMLElement>('.yir-fit-inner');
    expect(outer).not.toBeNull();
    expect(inner).not.toBeNull();
    expect(outer?.classList.contains('yir-quote')).toBe(true);

    const state = mockBoxes(outer as HTMLElement, inner as HTMLElement, 600, 10);
    const observer = FakeResizeObserver.instances.at(-1);
    expect(observer).toBeTruthy();

    observer?.callback([], observer as unknown as ResizeObserver);
    expect(inner?.style.fontSize).toBe('30px');

    state.height = 200;
    observer?.callback([], observer as unknown as ResizeObserver);
    const fitted = Number.parseFloat(inner?.style.fontSize ?? '0');
    expect(fitted).toBeLessThan(30);
    expect(fitted).toBeGreaterThanOrEqual(14);
  });

  it('renders sanitized HTML through the html prop', () => {
    const { container } = render(
      <FitText className="yir-quote yir-quote--dominant" html={'<p>Sing hey!</p><p>For the bath.</p>'} />,
    );

    const inner = container.querySelector('.yir-fit-inner');
    expect(inner?.querySelectorAll('p')).toHaveLength(2);
    expect(inner?.textContent).toContain('Sing hey!');
  });
});
