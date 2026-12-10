import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  POSTER_HEIGHT,
  POSTER_WIDTH,
  YEAR_IN_REVIEW_COLORS,
  canvasToBlob,
  downloadBlob,
  layoutBarChart,
  layoutQuote,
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

/** Strings passed to `fillText`, in draw order. */
function drawnText(context: FakeContext): string[] {
  const spy = context.fillText as unknown as { mock: { calls: unknown[][] } };
  return spy.mock.calls.map((call) => String(call[0]));
}

function callCount(context: FakeContext, method: string): number {
  const spy = context[method] as unknown as { mock: { calls: unknown[] } };
  return spy.mock.calls.length;
}

function baseDescriptor(overrides: Partial<YearInReviewShareDescriptor> = {}): YearInReviewShareDescriptor {
  return {
    id: 'road',
    title: 'The Road',
    theme: 'parchment',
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
    expect(css).toContain(`--yir-parchment-muted: ${YEAR_IN_REVIEW_COLORS.parchmentMuted};`);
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
    [
      'bar chart',
      {
        kind: 'bar-chart',
        monthly: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120],
        labels: ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'],
        peakMonth: 12,
      } as const,
    ],
    [
      'treasures',
      {
        kind: 'treasures',
        badges: [{ src: '/img/achievements/badge.webp', name: 'A Badge' }],
        stats: [{ value: '12', label: 'Badges' }],
        trials: '2 encounters completed',
      } as const,
    ],
    [
      'community',
      {
        kind: 'community',
        distance: '1.2M',
        unit: 'kilometres',
        walkers: '1,284',
        roads: '419',
        percentile: 'You walked farther than 78% of them',
        copy: 'Every one of those steps was yours too.',
      } as const,
    ],
    [
      'fellowship',
      {
        kind: 'fellowship',
        names: 'The Fellowship of the Ring',
        userKm: '243',
        totalKm: '640',
        contributionPct: 38,
      } as const,
    ],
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

describe('share layouts that mirror the card', () => {
  const MONTHLY = [80.1, 51.4, 96.2, 110.8, 214.3, 147.9, 132.5, 118.1, 120.4, 76.6, 30.7, 25.6];
  const LABELS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

  it('lays out twelve bars with the strongest month tallest', () => {
    const layout = layoutBarChart(MONTHLY, 5, 600, 900);

    expect(layout.bars).toHaveLength(12);
    expect(layout.labels).toHaveLength(12);
    const peak = layout.bars[4];
    expect(peak.peak).toBe(true);
    expect(layout.bars.filter((bar) => bar.peak)).toHaveLength(1);
    expect(Math.max(...layout.bars.map((bar) => bar.height))).toBe(peak.height);
    expect(peak.height).toBeGreaterThan(layout.bars[0].height);
    for (const bar of layout.bars) {
      expect(bar.y + bar.height).toBeCloseTo(layout.baselineY, 5);
    }
  });

  it('leaves a zero month flat when other months were walked', () => {
    const monthly = [...MONTHLY];
    monthly[2] = 0;
    const layout = layoutBarChart(monthly, 5, 600, 900);

    expect(layout.bars[2].height).toBe(0);
    expect(layout.bars[2].y).toBeCloseTo(layout.baselineY, 5);
    expect(layout.bars[0].height).toBeGreaterThan(0);
  });

  it('mirrors the card’s 4% stubs when the year has no walked month', () => {
    const layout = layoutBarChart(Array.from({ length: 12 }, () => 0), null, 600, 900);

    expect(layout.bars).toHaveLength(12);
    const chartHeight = 620;
    for (const bar of layout.bars) {
      expect(bar.peak).toBe(false);
      expect(bar.height).toBeCloseTo(chartHeight * 0.04, 5);
      expect(bar.y + bar.height).toBeCloseTo(layout.baselineY, 5);
    }
  });

  it('draws the months, letters and the peak accent on The Shape poster', async () => {
    const context = fakeContext();
    const bars: { width: number; height: number; fill: string }[] = [];
    context.fillRect = vi.fn((_x: number, _y: number, width: number, height: number) => {
      bars.push({ width, height, fill: String(context.fillStyle) });
    });
    const canvas = fakeCanvas(context);

    await renderYearInReviewPoster(
      baseDescriptor({
        id: 'shape',
        title: 'The Shape',
        visual: { kind: 'bar-chart', monthly: MONTHLY, labels: LABELS, peakMonth: 5 },
      }),
      { canvas, loadImage: vi.fn() },
    );

    const letters = drawnText(context);
    for (const letter of LABELS) expect(letters).toContain(letter);

    const monthBars = bars.filter((bar) => bar.height > 0 && bar.width < 100);
    expect(monthBars).toHaveLength(12);
    const accentBars = monthBars.filter((bar) => bar.fill === YEAR_IN_REVIEW_COLORS.parchmentAccent);
    expect(accentBars).toHaveLength(1);
    expect(accentBars[0].height).toBe(Math.max(...monthBars.map((bar) => bar.height)));
  });

  it('loads badge art, draws three stat tiles and keeps the trials line', async () => {
    const context = fakeContext();
    const canvas = fakeCanvas(context);
    const loadImage = vi.fn().mockResolvedValue({ width: 160, height: 160 });

    await renderYearInReviewPoster(
      baseDescriptor({
        id: 'treasures',
        title: 'Treasures',
        hero: '12',
        heroUnit: 'badges',
        visual: {
          kind: 'treasures',
          badges: [
            { src: '/img/achievements/one.webp', name: 'Through Khazad-dûm' },
            { src: '/img/achievements/two.webp', name: 'Faithful Walker' },
            { src: '/img/achievements/three.webp', name: 'Nazgûl Outrun' },
          ],
          stats: [
            { value: '12', label: 'Badges' },
            { value: '14', label: 'Milestones' },
            { value: '3', label: 'Trials' },
          ],
          trials: '2 encounters completed · 1 campaign completed',
        },
      }),
      { canvas, loadImage },
    );

    expect(loadImage).toHaveBeenCalledTimes(3);
    expect(context.drawImage).toHaveBeenCalledTimes(3);
    const labels = drawnText(context);
    expect(labels).toContain('BADGES');
    expect(labels).toContain('MILESTONES');
    expect(labels).toContain('TRIALS');
    expect(labels).toContain('2 encounters completed · 1 campaign completed');
    // The poster border plus the three stat tiles.
    expect(callCount(context, 'strokeRect')).toBe(4);
  });

  it('skips a missing badge image and falls back to the badge initial', async () => {
    const context = fakeContext();
    const canvas = fakeCanvas(context);
    const loadImage = vi.fn(async (src: string) => {
      if (src.includes('missing')) throw new Error('missing art');
      return { width: 160, height: 160 };
    });

    await renderYearInReviewPoster(
      baseDescriptor({
        visual: {
          kind: 'treasures',
          badges: [
            { src: '/img/achievements/missing.webp', name: 'Ghost Badge' },
            { src: '/img/achievements/found.webp', name: 'Found Badge' },
          ],
          stats: [{ value: '2', label: 'Badges' }],
          trials: null,
        },
      }),
      { canvas, loadImage },
    );

    expect(context.drawImage).toHaveBeenCalledTimes(1);
    const labels = drawnText(context);
    expect(labels).toContain('G');
    expect(labels).toContain('Ghost Badge');
  });

  it('draws the community composition without stat boxes', async () => {
    const context = fakeContext();
    const canvas = fakeCanvas(context);

    await renderYearInReviewPoster(
      baseDescriptor({
        id: 'community',
        title: 'Community',
        hero: undefined,
        heroUnit: undefined,
        supporting: ['Together, we covered 1.2M km.'],
        visual: {
          kind: 'community',
          distance: '1.2M',
          unit: 'kilometres',
          walkers: '1,284',
          roads: '419',
          percentile: 'You walked farther than 78% of them',
          copy: 'Every one of those steps was yours too.',
        },
      }),
      { canvas, loadImage: vi.fn() },
    );

    const labels = drawnText(context);
    expect(labels).toContain('1.2M');
    expect(labels).toContain('1,284 walkers · 419 roads to Mordor');
    expect(labels).toContain('You walked farther than 78% of them');
    expect(labels).toContain('Every one of those steps was yours too.');
    // Rings plus dots, no 2×2/3-up stat grid.
    expect(callCount(context, 'arc')).toBe(8);
    expect(labels).not.toContain('COMMUNITY KM');
    expect(labels).not.toContain('WALKERS');
    // Only the poster border and the percentile tag are rectangles.
    expect(callCount(context, 'strokeRect')).toBe(2);
  });

  it('draws the fellowship names, contribution bar and percentage', async () => {
    const context = fakeContext();
    const canvas = fakeCanvas(context);
    const rects: { x: number; width: number; height: number; fill: string }[] = [];
    context.fillRect = vi.fn((x: number, _y: number, width: number, height: number) => {
      rects.push({ x, width, height, fill: String(context.fillStyle) });
    });
    const texts: { text: string; x: number; align: string }[] = [];
    context.fillText = vi.fn((text: string, x: number) => {
      texts.push({ text: String(text), x, align: String(context.textAlign) });
    });

    await renderYearInReviewPoster(
      baseDescriptor({
        id: 'fellowship',
        title: 'Fellowship',
        hero: '640',
        heroUnit: 'km walked together',
        visual: {
          kind: 'fellowship',
          names: 'The Fellowship of the Ring',
          userKm: '243',
          totalKm: '640',
          contributionPct: 38,
        },
      }),
      { canvas, loadImage: vi.fn() },
    );

    const labels = drawnText(context);
    expect(labels).toContain('The Fellowship of the Ring');
    expect(labels).toContain('38%');
    expect(labels).toContain("of the company's distance");
    expect(labels).toContain('You walked 243 km of 640 km.');

    const bar = rects.find((rect) => rect.fill === YEAR_IN_REVIEW_COLORS.parchmentAccent);
    expect(bar).toBeDefined();
    expect(bar?.height).toBeGreaterThan(20);
    expect(bar?.width).toBeCloseTo((38 / 100) * 936, 5);

    // The share block is centred on the poster, not left-aligned from centre.
    for (const text of ['38%', "of the company's distance", 'You walked 243 km of 640 km.']) {
      const drawn = texts.find((entry) => entry.text === text);
      expect(drawn, `${text} was not drawn`).toBeDefined();
      expect(drawn?.align, `${text} is not centre-aligned`).toBe('center');
      expect(drawn?.x, `${text} is not on the poster centre`).toBe(POSTER_WIDTH / 2);
    }
  });

  it('ends truncated fellowship names with an ellipsis instead of clipping', async () => {
    const context = fakeContext();
    const canvas = fakeCanvas(context);
    const texts: string[] = [];
    context.fillText = vi.fn((text: string) => {
      texts.push(String(text));
    });

    await renderYearInReviewPoster(
      baseDescriptor({
        visual: {
          kind: 'fellowship',
          names: Array.from({ length: 60 }, () => 'Longname').join(' '),
          userKm: '243',
          totalKm: '640',
          contributionPct: 38,
        },
      }),
      { canvas, loadImage: vi.fn() },
    );

    const nameLines = texts.filter((text) => text.includes('Longname'));
    expect(nameLines).toHaveLength(3);
    expect(nameLines[nameLines.length - 1].endsWith('…')).toBe(true);
  });

  it('centres a short verse and picks a large dominant type size', () => {
    const context = fakeContext();
    const quote = layoutQuote(context, 'Sing hey! for the bath at close of day.', 'Bilbo', 600, 900);

    expect(quote.size).toBe(68);
    // The block is vertically centred inside the box, not pinned to its top.
    expect(quote.bodyTop).toBeGreaterThan(600 + 300);
    expect(quote.bodyTop + quote.lines.length * quote.lineHeight).toBeLessThan(600 + 900);
    expect(quote.sourceY).not.toBeNull();
  });

  it('keeps the accent rule above the first line’s ascenders', () => {
    const context = fakeContext();
    for (const [body, source] of [
      ['Sing hey! for the bath at close of day.', 'Bilbo'],
      ['The snow on Caradhras was not the worst of it.', undefined],
    ] as const) {
      const quote = layoutQuote(context, body, source, 600, 900);
      // 0.78 em is the italic ascender height used by the layout.
      expect(quote.ruleY).toBeLessThan(quote.bodyTop - quote.size * 0.78);
      expect(quote.ruleY).toBeLessThanOrEqual(quote.blockTop);
    }
  });

  it('draws the source line 40px below the last verse baseline', async () => {
    const context = fakeContext();
    const canvas = fakeCanvas(context);
    const calls: { text: string; y: number }[] = [];
    context.fillText = vi.fn((text: string, _x: number, y: number) => {
      calls.push({ text: String(text), y });
    });

    await renderYearInReviewPoster(
      baseDescriptor({ visual: { kind: 'quote', body: 'Sing hey!', source: 'Bilbo' } }),
      { canvas, loadImage: vi.fn() },
    );

    const verse = calls.find((call) => call.text === 'Sing hey!');
    const source = calls.find((call) => call.text === 'BILBO');
    expect(verse).toBeDefined();
    expect(source).toBeDefined();
    const quote = layoutQuote(context, 'Sing hey!', 'Bilbo', 0, 1000);
    expect(source!.y - verse!.y).toBe(quote.lineHeight + 40);
  });

  it('shrinks long verse to fit instead of overflowing the poster', () => {
    const context = fakeContext();
    const long = Array.from({ length: 40 }, () => 'the mountain itself seemed to be listening').join(' ');
    const quote = layoutQuote(context, long, 'The Redhorn Pass', 600, 400);

    expect(quote.size).toBeLessThan(68);
    expect(quote.lines.length).toBeLessThanOrEqual(16);
    expect(quote.bodyTop).toBeGreaterThanOrEqual(600);
    expect(quote.ruleY).toBeLessThan(quote.bodyTop - quote.size * 0.78);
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
