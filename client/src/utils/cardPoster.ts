/**
 * Rasterise the real Red Book card DOM to a 1080×1920 PNG.
 *
 * The share poster is not a second layout: `captureCardPoster` deep-clones the
 * live `.yir-card`, swaps its share button for a small URL, inlines every asset
 * the card needs (stylesheets, fonts, parchment textures, images and route-map
 * tiles), and renders the clone through an SVG `<foreignObject>` onto a canvas.
 * Because the clone keeps the card's own markup and CSS, the poster and the
 * in-app card cannot drift.
 *
 * The clone is laid out at 390×693.333 (9:16). The SVG that wraps it is built at
 * the page's current viewport width (and 16:9 height), because an SVG image's
 * viewport is the media context its inlined `@media` rules evaluate against: a
 * fixed 1080px SVG would always resolve `min-width: 768px` and hand phones the
 * desktop card. The Playwright share spec asserts the card has no overflow at
 * that size in the page's own media context.
 */
import { assetUrl } from './assetUrl';
import { canvasToBlob } from './yearInReviewShare';

export const POSTER_WIDTH = 1080;
export const POSTER_HEIGHT = 1920;
/** CSS width of the card inside the poster. */
export const CARD_WIDTH = 390;
/** CSS height that preserves 9:16 at `CARD_WIDTH`: 693.333… */
export const CARD_HEIGHT = (CARD_WIDTH * POSTER_HEIGHT) / POSTER_WIDTH;
/** Canvas pixels per CSS pixel. */
export const POSTER_SCALE = POSTER_WIDTH / CARD_WIDTH;
/** Small brand URL that replaces the share control in the poster. */
export const POSTER_URL = 'wtm.haydencarson.com';
/** Matches `--yir-parchment`; only visible if the card leaves a seam. */
const POSTER_BACKGROUND = '#efe2c4';

const CARD_SHARE_SELECTOR = '.yir-share';
/** Navigation actions (the Road Ahead "Return to the journey" link). */
const CARD_CTA_SELECTOR = '.yir-state-cta';
const CARD_TOPLINE_SELECTOR = '.yir-card-topline';
const POSTER_CLASS = 'yir-poster-url';
const POSTER_FRAME_CLASS = 'yir yir-poster-frame';
const SVG_IMAGE_TIMEOUT_MS = 15000;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    // Also escape `>`: a literal `]]>` in the inline stylesheet would end the
    // SVG parser's CDATA-like text handling early.
    .replace(/>/g, '&gt;');
}

/**
 * Width of the page viewport that is about to be rasterised.
 *
 * The SVG's `width`/`height` attributes (not the 390px card) are the media
 * context for the inlined CSS, so this is what makes `@media` rules in the
 * poster match the rules in the card on screen.
 */
export function posterViewportWidth(): number {
  if (typeof document === 'undefined') return CARD_WIDTH;
  const viewport = typeof window === 'undefined' ? 0 : window.innerWidth;
  const width = document.documentElement?.clientWidth || viewport;
  return width > 0 ? width : CARD_WIDTH;
}

function blobToDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      reject(new Error('File reading is unavailable'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read an asset'));
    };
    reader.onerror = () => reject(reader.error ?? new Error('Could not read an asset'));
    reader.readAsDataURL(blob);
  });
}

/** Fetch a same-origin asset and return it as a data URI. */
export async function fetchAsDataUri(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not load ${url} (${response.status})`);
  }
  return blobToDataUri(await response.blob());
}

/**
 * Deep-clone a live card into a fixed 9:16 frame and swap the share control for
 * the small brand URL. The original card is never mutated.
 */
export function prepareCardClone(cardEl: HTMLElement): HTMLDivElement {
  const clone = cardEl.cloneNode(true) as HTMLElement;

  // The poster is a still image: no share control and no navigation action.
  // The Road Ahead card's "Return to the journey" link would invite a tap the
  // poster cannot honour.
  clone.querySelectorAll(`${CARD_SHARE_SELECTOR}, ${CARD_CTA_SELECTOR}`).forEach((node) => node.remove());
  const topline = clone.querySelector(CARD_TOPLINE_SELECTOR);
  if (topline) {
    const url = clone.ownerDocument.createElement('span');
    url.className = POSTER_CLASS;
    url.textContent = POSTER_URL;
    topline.appendChild(url);
  }

  // Lazy/decoding hints are meaningless (and can defer) inside a serialized
  // image; strip them so every inlined image paints before the SVG loads.
  clone.querySelectorAll('img').forEach((image) => {
    image.removeAttribute('loading');
    image.removeAttribute('decoding');
    image.removeAttribute('srcset');
  });

  Object.assign(clone.style, {
    width: '100%',
    height: '100%',
    maxWidth: 'none',
    maxHeight: 'none',
    flex: '1 1 auto',
    overflow: 'hidden',
    overflowY: 'hidden',
  });

  const frame = clone.ownerDocument.createElement('div');
  frame.className = POSTER_FRAME_CLASS;
  Object.assign(frame.style, {
    width: `${CARD_WIDTH}px`,
    height: `${CARD_HEIGHT}px`,
    minHeight: '0',
    maxWidth: 'none',
    display: 'flex',
    overflow: 'hidden',
    margin: '0',
    padding: '0',
    background: POSTER_BACKGROUND,
  });
  frame.appendChild(clone);
  return frame;
}

const CSS_URL_PATTERN = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;

/**
 * Replace every external `url()` in a stylesheet with a data URI.
 *
 * Existing data URIs and fragment references are left alone. A failing
 * font/texture fetch throws: a poster with fallback type or missing parchment
 * is worse than a retryable share error.
 */
export async function inlineCssAssets(css: string, baseHref: string): Promise<string> {
  const matches = Array.from(css.matchAll(CSS_URL_PATTERN));
  const candidates = Array.from(new Set(matches.map((match) => match[2])))
    .filter((raw) => !raw.startsWith('data:') && !raw.startsWith('#'));

  const resolved = new Map<string, string>();
  await Promise.all(candidates.map(async (raw) => {
    const absolute = new URL(raw, baseHref).href;
    resolved.set(raw, await fetchAsDataUri(absolute));
  }));

  return css.replace(CSS_URL_PATTERN, (whole, _quote: string, raw: string) => {
    const dataUri = resolved.get(raw);
    return dataUri ? `url("${dataUri}")` : whole;
  });
}

async function loadCardCss(): Promise<string> {
  // Resolve each stylesheet through `assetUrl` at capture time so the fetched
  // rules match the versioned sheet the page loaded.
  const stylesheets = [
    assetUrl('/css/main.css'),
    assetUrl('/css/year-in-review.css'),
  ];
  const sheets = await Promise.all(stylesheets.map(async (url) => {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Could not load ${url} (${response.status})`);
    }
    const base = new URL(url, document.baseURI).href;
    const css = await inlineCssAssets(await response.text(), base);
    // The poster is a single raster: wait for the embedded font instead of
    // letting `swap` paint the fallback face into the image.
    return css.replace(/font-display:\s*swap\s*;/g, 'font-display: block;');
  }));
  return sheets.join('\n');
}

/**
 * Inline every `<img src>` and SVG `<image href>` in the clone. Route-map tiles
 * are SVG `<image>` children, so they go through the same path.
 */
export async function inlineElementAssets(root: ParentNode): Promise<void> {
  const tasks: Promise<void>[] = [];

  root.querySelectorAll('img[src]').forEach((image) => {
    const raw = image.getAttribute('src');
    if (!raw || raw.startsWith('data:')) return;
    tasks.push((async () => {
      image.setAttribute('src', await fetchAsDataUri(new URL(raw, document.baseURI).href));
    })());
  });

  root.querySelectorAll('image').forEach((image) => {
    const raw = image.getAttribute('href') ?? image.getAttribute('xlink:href');
    if (!raw || raw.startsWith('data:')) return;
    tasks.push((async () => {
      const dataUri = await fetchAsDataUri(new URL(raw, document.baseURI).href);
      image.setAttribute('href', dataUri);
      if (image.hasAttribute('xlink:href')) image.setAttribute('xlink:href', dataUri);
    })());
  });

  await Promise.all(tasks);
}

/**
 * Serialize the framed card into a standalone SVG document string.
 *
 * The root SVG is the raster's media context, so it is sized to the page
 * viewport rather than the poster canvas. The card itself stays 390×693.333 and
 * is scaled up to fill that viewport; the canvas then draws the whole SVG at
 * 1080×1920.
 */
export function serializeCardSvg(
  frame: HTMLElement,
  css: string,
  viewportWidth: number = posterViewportWidth(),
): string {
  const serialized = new XMLSerializer().serializeToString(frame);
  const svgWidth = viewportWidth;
  const svgHeight = (svgWidth * POSTER_HEIGHT) / POSTER_WIDTH;
  const scale = svgWidth / CARD_WIDTH;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${svgWidth}" height="${svgHeight}"`,
    ` viewBox="0 0 ${svgWidth} ${svgHeight}">`,
    `<g transform="scale(${scale})">`,
    `<foreignObject x="0" y="0" width="${CARD_WIDTH}" height="${CARD_HEIGHT}">`,
    '<div xmlns="http://www.w3.org/1999/xhtml">',
    `<style type="text/css">${escapeXml(css)}</style>`,
    serialized,
    '</div>',
    '</foreignObject>',
    '</g>',
    '</svg>',
  ].join('');
}

function loadSvgImage(markup: string, timeoutMs = SVG_IMAGE_TIMEOUT_MS): Promise<HTMLImageElement> {
  if (typeof Image === 'undefined') {
    return Promise.reject(new Error('Image loading is unavailable'));
  }

  // A blob URL with `<foreignObject>` taints the canvas in Chromium, so the
  // serialized card is loaded as a data URL, which stays origin-clean.
  const bytes = new TextEncoder().encode(markup);
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  const src = `data:image/svg+xml;base64,${btoa(binary)}`;

  return new Promise((resolve, reject) => {
    const image = new Image();
    let settled = false;
    const finish = (callback: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      callback();
    };
    const timer = setTimeout(() => {
      finish(() => reject(new Error('Poster rasterisation timed out')));
    }, timeoutMs);

    image.onload = () => finish(() => resolve(image));
    image.onerror = () => finish(() => reject(new Error('Poster rasterisation failed')));
    image.src = src;
  });
}

/**
 * Capture one card as a 1080×1920 PNG blob.
 *
 * Throws on any failed asset or rasterisation step; the island turns that into
 * a retryable status instead of shipping a partial poster.
 */
export async function captureCardPoster(cardEl: HTMLElement): Promise<Blob> {
  if (typeof document === 'undefined') {
    throw new Error('Card capture is unavailable');
  }

  const frame = prepareCardClone(cardEl);
  const css = await loadCardCss();
  await inlineElementAssets(frame);
  const image = await loadSvgImage(serializeCardSvg(frame, css));

  const canvas = document.createElement('canvas');
  canvas.width = POSTER_WIDTH;
  canvas.height = POSTER_HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas rendering is unavailable');

  context.fillStyle = POSTER_BACKGROUND;
  context.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT);
  context.drawImage(image, 0, 0, POSTER_WIDTH, POSTER_HEIGHT);

  return canvasToBlob(canvas);
}
