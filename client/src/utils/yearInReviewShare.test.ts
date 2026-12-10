import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  POSTER_HEIGHT,
  YEAR_IN_REVIEW_COLORS,
  canvasToBlob,
  downloadBlob,
  layoutSummaryBody,
  loadImageWithTimeout,
  renderYearInReviewPoster,
  shareYearInReviewPoster,
  summaryBodyTop,
  type SummaryPosterContent,
  type YearInReviewShareDescriptor,
} from './yearInReviewShare';

interface FakeContext extends Record<string, unknown> {
  measureText: (text: string) => { width: number };
}

function fakeContext(): FakeContext {
  const gradient = { addColorStop: vi.fn() };
  return {
    fillStyle: '',
    strokeStyle: '',
    font: '',
    textAlign: 'left',
    lineWidth: 1,
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    fillText: vi.fn(),
    strokeText: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 10 })),
    createLinearGradient: vi.fn(() => gradient),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    rect: vi.fn(),
    clip: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    drawImage: vi.fn(),
    arc: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    setLineDash: vi.fn(),
  };
}

function fakeCanvas(
  context: FakeContext,
  toBlob?: (callback: (blob: Blob | null) => void) => void,
): HTMLCanvasElement {
  return {
    width: 0,
    height: 0,
    getContext: () => context,
    toBlob,
  } as unknown as HTMLCanvasElement;
}

function baseDescriptor(overrides: Partial<YearInReviewShareDescriptor> = {}): YearInReviewShareDescriptor {
  return {
    id: 'road',
    title: 'The Road',
    theme: 'dark',
    year: 2026,
    hero: '1,204.6',
    heroUnit: 'km',
    supporting: ['You began at Weathertop.'],
    ...overrides,
  };
}

describe('loadImageWithTimeout', () => {
  class FakeImage {
    static instances: FakeImage[] = [];
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    src = '';

    constructor() {
      FakeImage.instances.push(this);
    }
  }

  beforeEach(() => {
    FakeImage.instances = [];
    vi.stubGlobal('Image', FakeImage);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('resolves with the image once it loads', async () => {
    const promise = loadImageWithTimeout('/img/cover.webp', 1000);
    const image = FakeImage.instances[0];

    image.onload?.();

    await expect(promise).resolves.toBe(image);
    expect(image.src).toBe('/img/cover.webp');
  });

  it('rejects when the image never settles before the timeout', async () => {
    vi.useFakeTimers();
    const promise = loadImageWithTimeout('/img/slow.webp', 1000);
    const assertion = expect(promise).rejects.toThrow('Image timed out: /img/slow.webp');

    await vi.advanceTimersByTimeAsync(1000);
    await assertion;
  });

  it('rejects when the image errors', async () => {
    const promise = loadImageWithTimeout('/img/missing.webp', 1000);
    const assertion = expect(promise).rejects.toThrow('Image failed: /img/missing.webp');

    FakeImage.instances[0].onerror?.();
    await assertion;
  });
});

describe('YEAR_IN_REVIEW_COLORS', () => {  it('mirrors the --yir-* tokens in main.css', () => {
    const candidates = [
      resolve(process.cwd(), 'public/css/main.css'),
      resolve(process.cwd(), '../public/css/main.css'),
    ];
    const mainCss = candidates.find((path) => existsSync(path));
    if (!mainCss) throw new Error('main.css not found');
    const css = readFileSync(mainCss, 'utf8');
    expect(css).toContain(`--yir-bg: ${YEAR_IN_REVIEW_COLORS.bg};`);
    expect(css).toContain(`--yir-parchment: ${YEAR_IN_REVIEW_COLORS.parchment};`);
    expect(css).toContain(`--yir-gold: ${YEAR_IN_REVIEW_COLORS.gold};`);
    expect(css).toContain(`--yir-ink: ${YEAR_IN_REVIEW_COLORS.ink};`);
    expect(css).toContain(`--yir-parchment-ink: ${YEAR_IN_REVIEW_COLORS.parchmentInk};`);
    expect(css).toContain(`--yir-gold-ink: ${YEAR_IN_REVIEW_COLORS.goldInk};`);
  });
});

describe('renderYearInReviewPoster', () => {
  it('lays out a 1080×1920 title poster with the cover and brand', async () => {
    const context = fakeContext();
    const canvas = fakeCanvas(context);
    const loadImage = vi.fn().mockResolvedValue({ width: 1152, height: 2048 });

    await renderYearInReviewPoster(
      baseDescriptor({
        id: 'title',
        title: 'The Red Book',
        theme: 'parchment',
        hero: 'Chapter 2026',
        supporting: ['Being an account of the road walked by Samwise.'],
        visual: { kind: 'cover', src: '/img/year-in-review/book-cover-share.webp' },
      }),
      { canvas, loadImage },
    );

    expect(canvas.width).toBe(1080);
    expect(canvas.height).toBe(1920);
    expect(loadImage).toHaveBeenCalledWith('/img/year-in-review/book-cover-share.webp');
    expect(context.drawImage).toHaveBeenCalled();
    expect(context.fillText).toHaveBeenCalledWith('WALK TO MORDOR', expect.any(Number), expect.any(Number));
    expect(context.fillText).toHaveBeenCalledWith('wtm.haydencarson.com', expect.any(Number), expect.any(Number));
  });

  it.each([
    ['image', { kind: 'image', src: '/img/highres/41.webp', label: 'The Snowy Pass' } as const],
    [
      'route map',
      { kind: 'map', pathKey: 'fellowship', startKm: 388, endKm: 1592.6, returnPhase: false } as const,
    ],
    ['quote', { kind: 'quote', body: 'Sing hey! for the bath at close of day.', source: 'Bilbo' } as const],
    ['stats', { kind: 'stats', items: [{ value: '142', label: 'Days' }, { value: '23', label: 'Streak' }] } as const],
    ['empty visual', { kind: 'none' } as const],
  ])('renders the %s visual type', async (_name, visual) => {
    const context = fakeContext();
    const canvas = fakeCanvas(context);

    await renderYearInReviewPoster(baseDescriptor({ visual }), {
      canvas,
      loadImage: vi.fn().mockResolvedValue({ width: 800, height: 600 }),
    });

    expect(canvas.width).toBe(1080);
  });

  it('renders a 2×2 art grid for four images and a 2×3 grid for six', async () => {
    for (const count of [4, 6]) {
      const context = fakeContext();
      const canvas = fakeCanvas(context);
      const images = Array.from({ length: count }, (_, index) => ({
        src: `/img/highres/${index}.webp`,
        label: `Place ${index}`,
      }));

      await renderYearInReviewPoster(baseDescriptor({ visual: { kind: 'grid', images } }), {
        canvas,
        loadImage: vi.fn().mockResolvedValue({ width: 800, height: 600 }),
      });

      expect(context.drawImage).toHaveBeenCalledTimes(count);
    }
  });

  it('skips missing art instead of failing the poster', async () => {
    const context = fakeContext();
    const canvas = fakeCanvas(context);

    await expect(renderYearInReviewPoster(
      baseDescriptor({ visual: { kind: 'image', src: '/img/highres/missing.webp' } }),
      { canvas, loadImage: vi.fn().mockRejectedValue(new Error('missing')) },
    )).resolves.toBe(canvas);

    expect(context.drawImage).not.toHaveBeenCalled();
  });

  it('draws the walked route over the intersecting map tiles', async () => {
    const context = fakeContext();
    const canvas = fakeCanvas(context);
    const loadImage = vi.fn().mockResolvedValue({ width: 512, height: 512 });

    await renderYearInReviewPoster(
      baseDescriptor({
        visual: { kind: 'map', pathKey: 'fellowship', startKm: 388, endKm: 1592.6, returnPhase: false },
      }),
      { canvas, loadImage },
    );

    const urls = loadImage.mock.calls.map((call) => String(call[0]));
    expect(urls.length).toBeGreaterThan(1);
    expect(urls.every((src) => src.startsWith('/img/map/tiles/0/'))).toBe(true);
    expect(context.drawImage).toHaveBeenCalledTimes(urls.length);
    expect(context.stroke).toHaveBeenCalled();
    // Start and end markers.
    expect(context.arc).toHaveBeenCalledTimes(2);
    expect(canvas.width).toBe(1080);
    expect(canvas.height).toBe(1920);
  });

  it('falls back to the static map fragment when every tile fails', async () => {
    const context = fakeContext();
    const canvas = fakeCanvas(context);
    const loadImage = vi.fn(async (src: string) => {
      if (src.includes('/img/map/tiles/')) throw new Error('tile missing');
      return { width: 800, height: 600 };
    });

    await renderYearInReviewPoster(
      baseDescriptor({
        visual: { kind: 'map', pathKey: 'fellowship', startKm: 388, endKm: 1592.6, returnPhase: false },
      }),
      { canvas, loadImage },
    );

    const urls = loadImage.mock.calls.map((call) => String(call[0]));
    expect(urls).toContain('/img/year-in-review/map-fragment.webp');
    expect(context.drawImage).toHaveBeenCalledTimes(1);
  });

  it('versions route tiles from the generated tile-set metadata', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ version: '82c61e0bcb82' }),
    }));
    const context = fakeContext();
    const canvas = fakeCanvas(context);
    const loadImage = vi.fn().mockResolvedValue({ width: 512, height: 512 });

    try {
      await renderYearInReviewPoster(
        baseDescriptor({
          visual: { kind: 'map', pathKey: 'fellowship', startKm: 388, endKm: 1592.6, returnPhase: false },
        }),
        { canvas, loadImage },
      );

      const urls = loadImage.mock.calls.map((call) => String(call[0]));
      expect(urls.length).toBeGreaterThan(1);
      expect(urls.every((src) => src.endsWith('?v=82c61e0bcb82'))).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('falls back to the return fragment for a return-phase route', async () => {
    const context = fakeContext();
    const canvas = fakeCanvas(context);
    const loadImage = vi.fn(async (src: string) => {
      if (src.includes('/img/map/tiles/')) throw new Error('tile missing');
      return { width: 800, height: 600 };
    });

    await renderYearInReviewPoster(
      baseDescriptor({
        visual: { kind: 'map', pathKey: 'fellowship', startKm: 388, endKm: 1592.6, returnPhase: true },
      }),
      { canvas, loadImage },
    );

    const urls = loadImage.mock.calls.map((call) => String(call[0]));
    expect(urls).toContain('/img/year-in-review/map-fragment-return.webp');
    expect(urls).not.toContain('/img/year-in-review/map-fragment.webp');
  });

  it('fails loudly when the canvas has no 2D context', async () => {
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => null,
    } as unknown as HTMLCanvasElement;

    await expect(renderYearInReviewPoster(baseDescriptor(), { canvas })).rejects.toThrow(
      'Canvas rendering is unavailable',
    );
  });
});

describe('summary poster', () => {
  function summaryContent(): SummaryPosterContent {
    return {
      metrics: [
        { value: '142', label: 'Days' },
        { value: '23', label: 'Best streak' },
        { value: '32.4', label: 'Longest day' },
        { value: '12', label: 'Badges' },
        { value: '14', label: 'Milestones' },
        { value: '1', label: 'Fellowship' },
      ],
      badges: [
        { name: 'Through Khazad-dûm', imageSlug: 'journey-through-khazad-dum' },
        { name: 'Faithful Walker', imageSlug: 'challenge-faithful-walker--silver' },
        { name: 'Nazgûl Outrun', imageSlug: 'challenge-nazgul-outrun--gold' },
      ],
      strongestMonth: 'Strongest month · May · 214.3 km',
      verse: {
        body: 'Sing hey! for the bath at close of day, that washes the weary mud away! '
          + 'Long verses are capped so the densest summary poster still keeps its footer on screen. '
          + 'This sentence exists to push the line count to the limit.',
        source: "Bilbo's bath song · Rivendell",
      },
      signOff: "The road goes ever on. Here's to the next chapter.",
    };
  }

  it('fits the densest summary body inside the 1080×1920 poster with the footer visible', () => {
    const context = fakeContext();
    const content = summaryContent();
    const summary = baseDescriptor({
      id: 'summary',
      title: 'The Year, Bound',
      theme: 'parchment',
      hero: '1,204.6',
      heroUnit: 'km',
      supporting: ['24.8% of the full journey · 55.6% to Mount Doom'],
    });

    const layout = layoutSummaryBody(context, content, summaryBodyTop(context, summary));

    expect(layout.metrics).toHaveLength(6);
    expect(layout.badges).toHaveLength(3);
    expect(layout.verse?.lines.length).toBeLessThanOrEqual(5);
    expect(layout.signOff?.lines.length).toBeGreaterThan(0);
    expect(layout.maxY).toBeLessThanOrEqual(POSTER_HEIGHT);
    expect(layout.maxY).toBeLessThanOrEqual(POSTER_HEIGHT - 148);

    // The worst-case header (three-line title plus seven supporting lines)
    // must also keep the footer on screen.
    const worst = layoutSummaryBody(
      context,
      content,
      summaryBodyTop(context, baseDescriptor({
        title: 'The Year, Bound '.repeat(20),
        hero: '1,204.6',
        heroUnit: 'km',
        supporting: Array.from(
          { length: 7 },
          (_, index) => `Supporting line ${index + 1} long enough to wrap onto its own row`,
        ),
      })),
    );
    expect(worst.maxY).toBeLessThanOrEqual(POSTER_HEIGHT - 148);
  });

  it('lays out the six metrics, badges, month and verse on the canvas', async () => {
    const context = fakeContext();
    const canvas = fakeCanvas(context);
    const loadImage = vi.fn().mockResolvedValue({ width: 512, height: 512 });

    await renderYearInReviewPoster(
      baseDescriptor({
        id: 'summary',
        title: 'The Year, Bound',
        theme: 'parchment',
        hero: '1,204.6',
        heroUnit: 'km',
        supporting: ['24.8% of the full journey · 55.6% to Mount Doom'],
        visual: { kind: 'summary', content: summaryContent() },
      }),
      { canvas, loadImage },
    );

    expect(canvas.width).toBe(1080);
    expect(canvas.height).toBe(1920);
    expect(context.drawImage).toHaveBeenCalledTimes(3);
    expect(context.fillText).toHaveBeenCalledWith('142', expect.any(Number), expect.any(Number));
    expect(context.fillText).toHaveBeenCalledWith(
      'Strongest month · May · 214.3 km',
      expect.any(Number),
      expect.any(Number),
    );
    expect(context.fillText).toHaveBeenCalledWith(
      "BILBO'S BATH SONG · RIVENDELL",
      expect.any(Number),
      expect.any(Number),
    );
    expect(context.fillText).toHaveBeenCalledWith(
      "The road goes ever on. Here's to the next chapter.",
      expect.any(Number),
      expect.any(Number),
    );
  });
});

describe('canvasToBlob', () => {
  it('resolves the PNG blob', async () => {
    const blob = new Blob(['png'], { type: 'image/png' });
    const canvas = fakeCanvas(fakeContext(), (callback) => callback(blob));

    await expect(canvasToBlob(canvas)).resolves.toBe(blob);
  });

  it('rejects when the canvas cannot export', async () => {
    const canvas = fakeCanvas(fakeContext(), (callback) => callback(null));

    await expect(canvasToBlob(canvas)).rejects.toThrow('Canvas export failed');
  });
});

describe('shareYearInReviewPoster', () => {
  function canvasWithBlob(): HTMLCanvasElement {
    return fakeCanvas(fakeContext(), (callback) => callback(new Blob(['png'], { type: 'image/png' })));
  }

  it('uses native file sharing when the device supports it', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn().mockReturnValue(true);

    const result = await shareYearInReviewPoster(baseDescriptor(), {
      renderPoster: vi.fn().mockResolvedValue(canvasWithBlob()),
      shareNavigator: { share, canShare },
    });

    expect(result.outcome).toBe('shared');
    expect(result.fileName).toBe('the-red-book-road-2026.png');
    expect(canShare).toHaveBeenCalledWith({ files: [expect.any(File)] });
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ title: 'The Road' }));
  });

  it('downloads when native sharing is unavailable', async () => {
    const download = vi.fn();

    const result = await shareYearInReviewPoster(baseDescriptor(), {
      renderPoster: vi.fn().mockResolvedValue(canvasWithBlob()),
      shareNavigator: null,
      download,
    });

    expect(result.outcome).toBe('downloaded');
    expect(download).toHaveBeenCalledWith(expect.any(Blob), 'the-red-book-road-2026.png');
  });

  it('treats a user cancellation as a cancelled result, not an error', async () => {
    const abort = Object.assign(new Error('cancelled'), { name: 'AbortError' });
    const share = vi.fn().mockRejectedValue(abort);

    const result = await shareYearInReviewPoster(baseDescriptor(), {
      renderPoster: vi.fn().mockResolvedValue(canvasWithBlob()),
      shareNavigator: { share, canShare: () => true },
    });

    expect(result.outcome).toBe('cancelled');
  });

  it('propagates a canvas failure so the island can offer retry', async () => {
    await expect(shareYearInReviewPoster(baseDescriptor(), {
      renderPoster: vi.fn().mockRejectedValue(new Error('canvas exploded')),
    })).rejects.toThrow('canvas exploded');
  });

  it('downloadBlob clicks an object-URL anchor', () => {
    const click = vi.fn();
    const remove = vi.fn();
    const appendChild = vi.fn();
    const createObjectURL = vi.fn().mockReturnValue('blob:test');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
    const documentRef = {
      createElement: () => ({ click, remove, href: '', download: '', rel: '' }),
      body: { appendChild },
    } as unknown as Document;

    downloadBlob(new Blob(['png']), 'poster.png', documentRef);

    expect(appendChild).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    expect(remove).toHaveBeenCalled();
    expect(createObjectURL).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
