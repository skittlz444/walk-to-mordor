import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  POSTER_HEIGHT,
  POSTER_SCALE,
  POSTER_URL,
  POSTER_WIDTH,
  captureCardPoster,
  inlineCssAssets,
  inlineElementAssets,
  posterViewportWidth,
  prepareCardClone,
  serializeCardSvg,
} from './cardPoster';

function makeCard(): HTMLElement {
  const card = document.createElement('div');
  card.className = 'yir-card yir-card--parchment-a';
  card.innerHTML = `
    <div class="yir-card-topline">
      <p class="yir-eyebrow">I · The Road</p>
      <button type="button" class="yir-share" aria-label="Share The Road"><svg></svg></button>
    </div>
    <h3 class="yir-title">The Road</h3>
    <img src="/img/year-in-review/book-cover.webp" loading="lazy" decoding="async" alt="" />
    <svg viewBox="0 0 10 10"><image href="/img/map/tiles/0/1/2.webp" width="10" height="10" /></svg>
    <img src="data:image/png;base64,AAAA" alt="" />
    <a class="yir-state-cta" href="/journey">Return to the journey</a>
  `;
  document.body.appendChild(card);
  return card;
}

function fakeResponse(body: string | Blob): Response {
  return {
    ok: true,
    text: async () => (typeof body === 'string' ? body : ''),
    blob: async () => (typeof body === 'string' ? new Blob([body]) : body),
  } as unknown as Response;
}

beforeEach(() => {
  document.body.innerHTML = '';
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('poster geometry', () => {
  it('keeps the 9:16 ratio at the fixed card width', () => {
    expect(POSTER_WIDTH).toBe(1080);
    expect(POSTER_HEIGHT).toBe(1920);
    expect(CARD_WIDTH).toBe(390);
    expect(CARD_HEIGHT).toBeCloseTo(693.333, 3);
    expect(POSTER_SCALE).toBeCloseTo(1080 / 390, 6);
    expect(CARD_HEIGHT).toBeCloseTo(CARD_WIDTH * (POSTER_HEIGHT / POSTER_WIDTH), 6);
  });
});

describe('prepareCardClone', () => {
  it('replaces the share button with the small URL in the top line', () => {
    const card = makeCard();
    const frame = prepareCardClone(card);

    expect(frame.querySelector('.yir-share')).toBeNull();
    const url = frame.querySelector('.yir-poster-url');
    expect(url?.textContent).toBe(POSTER_URL);
    expect(url?.parentElement?.classList.contains('yir-card-topline')).toBe(true);
    // The URL occupies the same trailing slot the button held.
    expect(url?.parentElement?.lastElementChild).toBe(url);
  });

  it('does not mutate the live card', () => {
    const card = makeCard();
    prepareCardClone(card);

    expect(card.querySelectorAll('.yir-share')).toHaveLength(1);
    expect(card.querySelector('.yir-poster-url')).toBeNull();
  });

  it('removes the return-to-journey CTA but keeps the poster URL', () => {
    const card = makeCard();
    const frame = prepareCardClone(card);

    expect(frame.querySelector('.yir-state-cta')).toBeNull();
    expect(frame.textContent).not.toContain('Return to the journey');
    expect(frame.querySelector('.yir-poster-url')?.textContent).toBe(POSTER_URL);
  });

  it('removes the return-to-map CTA when the default view is the map', () => {
    const card = makeCard();
    const cta = card.querySelector('.yir-state-cta') as HTMLAnchorElement;
    cta.setAttribute('href', '/map');
    cta.textContent = 'Return to the map';

    const frame = prepareCardClone(card);

    expect(frame.querySelector('.yir-state-cta')).toBeNull();
    expect(frame.textContent).not.toContain('Return to the map');
    expect(frame.querySelector('.yir-poster-url')?.textContent).toBe(POSTER_URL);
  });

  it('frames the clone at 390 × 693.333 with hidden overflow', () => {
    const frame = prepareCardClone(makeCard());
    const clone = frame.querySelector('.yir-card') as HTMLElement;

    expect(frame.style.width).toBe('390px');
    expect(Number.parseFloat(frame.style.height)).toBeCloseTo(CARD_HEIGHT, 3);
    expect(frame.style.display).toBe('flex');
    expect(frame.style.overflow).toBe('hidden');
    expect(clone.style.width).toBe('100%');
    expect(clone.style.height).toBe('100%');
    expect(clone.style.overflow).toBe('hidden');
    expect(clone.style.overflowY).toBe('hidden');
  });

  it('strips lazy-loading hints from every image', () => {
    const clone = prepareCardClone(makeCard()).querySelector('.yir-card') as HTMLElement;
    const image = clone.querySelector('img[src^="/img"]') as HTMLImageElement;

    expect(image.getAttribute('loading')).toBeNull();
    expect(image.getAttribute('decoding')).toBeNull();
  });
});

describe('inlineCssAssets', () => {
  it('inlines fonts and parchment textures but leaves data URIs alone', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('.woff2')) return fakeResponse(new Blob(['font'], { type: 'font/woff2' }));
      return fakeResponse(new Blob(['parchment'], { type: 'image/webp' }));
    });
    vi.stubGlobal('fetch', fetchMock);

    const css = [
      '@font-face{src:url("/fonts/eb-garamond-normal.woff2") format("woff2");}',
      '.yir{--a: url("/img/year-in-review/parchment.webp");}',
      '.noise{background:url("data:image/svg+xml;base64,AAAA");}',
    ].join('\n');

    const inlined = await inlineCssAssets(css, 'https://wtm.test/css/year-in-review.css');

    expect(inlined).toContain('url("data:font/woff2;base64,');
    expect(inlined).toContain('url("data:image/webp;base64,');
    expect(inlined).toContain('url("data:image/svg+xml;base64,AAAA")');
    expect(fetchMock).toHaveBeenCalledWith('https://wtm.test/fonts/eb-garamond-normal.woff2');
    expect(fetchMock).toHaveBeenCalledWith('https://wtm.test/img/year-in-review/parchment.webp');
  });

  it('fails loudly when an asset cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }));

    await expect(inlineCssAssets(
      '.yir{--a: url("/img/parchment.webp");}',
      'https://wtm.test/css/main.css',
    )).rejects.toThrow('Could not load https://wtm.test/img/parchment.webp (404)');
  });
});

describe('inlineElementAssets', () => {
  it('inlines card images and route-map SVG tiles', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse(
      new Blob(['asset'], { type: 'image/webp' }),
    )));
    const card = makeCard();
    const frame = prepareCardClone(card);

    await inlineElementAssets(frame);

    const image = frame.querySelector('img[alt=""]') as HTMLImageElement;
    expect(image.getAttribute('src')).toMatch(/^data:image\/webp;base64,/);
    const tile = frame.querySelector('image') as SVGImageElement;
    expect(tile.getAttribute('href')).toMatch(/^data:image\/webp;base64,/);
    // A source that was already a data URI is not fetched again.
    const existing = Array.from(frame.querySelectorAll('img'))
      .find((node) => node.getAttribute('src')?.startsWith('data:image/png'));
    expect(existing?.getAttribute('src')).toBe('data:image/png;base64,AAAA');
  });

  it('fails loudly when a route-map tile cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/map/tiles/')) return { ok: false, status: 500 } as Response;
      return fakeResponse(new Blob(['asset'], { type: 'image/webp' }));
    }));
    const frame = prepareCardClone(makeCard());

    await expect(inlineElementAssets(frame)).rejects.toThrow('Could not load http://');
  });
});

describe('serializeCardSvg', () => {
  it('builds the SVG at the page viewport so media queries match the card on screen', () => {
    const frame = prepareCardClone(makeCard());
    const viewportWidth = 1440;
    const svg = serializeCardSvg(frame, '.yir-card { color: #2b1d12; }', viewportWidth);

    // 16:9 at the page viewport, not the fixed 1080 × 1920 canvas.
    const svgHeight = (viewportWidth * POSTER_HEIGHT) / POSTER_WIDTH;
    expect(svg).toContain(`width="${viewportWidth}" height="${svgHeight}"`);
    expect(svg).toContain(`viewBox="0 0 ${viewportWidth} ${svgHeight}"`);
    // The card keeps its own 390-wide layout and is scaled to fill the viewport.
    expect(svg).toContain(`<g transform="scale(${viewportWidth / CARD_WIDTH})">`);
    expect(svg).toContain('<foreignObject x="0" y="0" width="390" height="693.333');
    expect(svg).toContain('.yir-card { color: #2b1d12; }');
    expect(svg).toContain(POSTER_URL);
    expect(svg).toContain('xmlns="http://www.w3.org/1999/xhtml"');
  });

  it('defaults the media context to the current viewport width', () => {
    const svg = serializeCardSvg(prepareCardClone(makeCard()), '');
    const viewportWidth = posterViewportWidth();
    const svgHeight = (viewportWidth * POSTER_HEIGHT) / POSTER_WIDTH;

    expect(viewportWidth).toBeGreaterThan(0);
    expect(svg).toContain(`width="${viewportWidth}" height="${svgHeight}"`);
    expect(svg).toContain(`viewBox="0 0 ${viewportWidth} ${svgHeight}"`);
  });

  it('escapes XML-significant characters in the stylesheet', () => {
    const frame = prepareCardClone(makeCard());
    const svg = serializeCardSvg(frame, '.a > .b { content: "&"; }');

    expect(svg).toContain('.a &gt; .b { content: "&amp;"; }');
  });

  it('escapes `]]>` so it cannot close the stylesheet text early', () => {
    const svg = serializeCardSvg(prepareCardClone(makeCard()), '.a { content: "]]>"; }');

    expect(svg).toContain('.a { content: "]]&gt;"; }');
  });
});

describe('captureCardPoster', () => {
  it('rasterises the inlined card at 1080 × 1920 and returns a PNG blob', async () => {
    const css = [
      '@font-face{src:url("/fonts/eb-garamond-normal.woff2") format("woff2");font-display:swap;}',
      '.yir-card{background-image:url("/img/year-in-review/parchment.webp");}',
    ].join('\n');
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('/css/')) return fakeResponse(css);
      if (url.endsWith('.woff2')) return fakeResponse(new Blob(['font'], { type: 'font/woff2' }));
      return fakeResponse(new Blob(['image'], { type: 'image/webp' }));
    });
    vi.stubGlobal('fetch', fetchMock);

    class FakeImage {
      static sources: string[] = [];
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      naturalWidth = POSTER_WIDTH;
      naturalHeight = POSTER_HEIGHT;

      set src(value: string) {
        FakeImage.sources.push(value);
        Promise.resolve().then(() => this.onload?.());
      }
    }
    vi.stubGlobal('Image', FakeImage);

    const context = {
      fillStyle: '',
      fillRect: vi.fn(),
      drawImage: vi.fn(),
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(context as unknown as CanvasRenderingContext2D);
    const png = new Blob(['png'], { type: 'image/png' });
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob')
      .mockImplementation((callback: BlobCallback) => callback(png));

    const result = await captureCardPoster(makeCard());

    expect(result).toBe(png);
    expect(context.fillRect).toHaveBeenCalledWith(0, 0, POSTER_WIDTH, POSTER_HEIGHT);
    expect(context.drawImage).toHaveBeenCalledWith(
      expect.any(FakeImage),
      0,
      0,
      POSTER_WIDTH,
      POSTER_HEIGHT,
    );

    // The card SVG is a data URL so Chromium keeps the canvas origin-clean.
    expect(FakeImage.sources[0]).toMatch(/^data:image\/svg\+xml;base64,/);
    const markup = Buffer.from(FakeImage.sources[0].split(',')[1], 'base64').toString('utf8');
    // The raster is built in the page's media context, not a fixed 1080px one.
    expect(markup).toContain(`width="${posterViewportWidth()}"`);
    expect(markup).toContain('<foreignObject');
    expect(markup).toContain(POSTER_URL);
    expect(markup).toContain('data:font/woff2');
    expect(markup).toContain('data:image/webp');
    // `swap` is disabled so the poster never captures the fallback face.
    expect(markup).toContain('font-display: block');
    expect(markup).not.toContain('font-display:swap');
    // Both stylesheets are fetched, not just the card-specific one.
    expect(fetchMock.mock.calls.map((call) => String(call[0])))
      .toEqual(expect.arrayContaining([expect.stringContaining('/css/main.css'), expect.stringContaining('/css/year-in-review.css')]));
  });

  it('rejects when the card has no drawable canvas context', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse('')));
    class FakeImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        Promise.resolve().then(() => this.onload?.());
      }
    }
    vi.stubGlobal('Image', FakeImage);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

    await expect(captureCardPoster(makeCard())).rejects.toThrow('Canvas rendering is unavailable');
  });
});
