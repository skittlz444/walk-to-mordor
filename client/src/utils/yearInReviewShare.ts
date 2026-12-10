/**
 * Canvas sharing for the Red Book experience.
 *
 * Every poster is 1080×1920 (9:16). The visible card and the poster both read
 * one descriptor (`YearInReviewShareDescriptor`), so the two cannot drift:
 * the card builder owns the text, hero value, and visual, and this module only
 * lays that descriptor out on a canvas.
 *
 * Canvas cannot read CSS custom properties reliably, so `YEAR_IN_REVIEW_COLORS`
 * mirrors the `--yir-*` tokens in `public/css/main.css`. Keep the two lists
 * adjacent and update both together.
 */
import { assetUrl } from './assetUrl';
import { getTileSetVersion, MAP_TILE_SIZE, tileUrl } from './mapTiles';
import {
  getRouteSegment,
  getRouteTiles,
  getRouteViewport,
} from '../components/year-in-review/routeMap';

export const POSTER_WIDTH = 1080;
export const POSTER_HEIGHT = 1920;
const POSTER_PADDING = 72;
const POSTER_FOOTER = 148;
const IMAGE_TIMEOUT_MS = 5000;
/** CSS width of the Road card's map at the approved 390 px layout. */
const CARD_MAP_WIDTH = 342;
const BRAND = 'Walk to Mordor';
const BRAND_URL = 'wtm.haydencarson.com';
const MAP_FRAGMENT = 'year-in-review/map-fragment.webp';
const MAP_FRAGMENT_RETURN = 'year-in-review/map-fragment-return.webp';

/** Mirrors the `--yir-*` tokens in `public/css/main.css`. */
export const YEAR_IN_REVIEW_COLORS = {
  bg: '#0a0908',
  bgWarm: '#14100c',
  parchment: '#efe2c4',
  parchmentDeep: '#e3d0a8',
  ink: '#2b1d12',
  gold: '#d4af37',
  goldBright: '#f2d675',
  red: '#8b1e1e',
  redDeep: '#7a1f1f',
  text: '#f5efe2',
  textMuted: '#a89a80',
  line: 'rgba(212, 175, 55, 0.28)',
  lineSoft: 'rgba(212, 175, 55, 0.14)',
  parchmentInk: '#5b4024',
  parchmentMuted: '#7a5b38',
  parchmentAccent: '#7a4b1e',
  parchmentEdge: '#d4bb8b',
  parchmentLine: 'rgba(139, 90, 43, 0.35)',
  cardTop: '#18130d',
  cardBottom: '#0d0a07',
  goldInk: '#1a1208',
  brown: '#8b5a2b',
  badgeWell: '#1b150f',
} as const;

export type YearInReviewShareTheme = 'parchment' | 'dark';

export type YearInReviewShareVisual =
  | { kind: 'cover'; src: string }
  | { kind: 'image'; src: string; label?: string }
  | { kind: 'map'; pathKey: string; startKm: number; endKm: number; returnPhase: boolean }
  | { kind: 'grid'; images: { src: string; label: string }[] }
  | { kind: 'quote'; body: string; source?: string }
  | { kind: 'stats'; items: { value: string; label: string }[] }
  | { kind: 'summary'; content: SummaryPosterContent }
  | { kind: 'none' };

export interface SummaryPosterMetric {
  value: string;
  label: string;
}

export interface SummaryPosterBadge {
  name: string;
  imageSlug: string | null;
}

/** The all-in-one summary body: the same content the summary page renders. */
export interface SummaryPosterContent {
  metrics: SummaryPosterMetric[];
  badges: SummaryPosterBadge[];
  strongestMonth: string | null;
  verse: { body: string; source: string } | null;
  /** Italic closing line; kept on the poster while it fits above the footer. */
  signOff?: string | null;
}

export interface YearInReviewShareDescriptor {
  id: string;
  title: string;
  hero?: string;
  heroUnit?: string;
  supporting: string[];
  visual?: YearInReviewShareVisual;
  theme: YearInReviewShareTheme;
  year: number;
}

export interface PosterRenderOptions {
  canvas?: HTMLCanvasElement;
  loadImage?: (src: string) => Promise<CanvasImageSource>;
  imageTimeoutMs?: number;
}

type PosterContext = CanvasRenderingContext2D;

interface PosterPalette {
  background: string;
  backgroundEnd: string;
  text: string;
  muted: string;
  accent: string;
  line: string;
  hero: string;
}

function paletteFor(theme: YearInReviewShareTheme): PosterPalette {
  if (theme === 'parchment') {
    return {
      background: YEAR_IN_REVIEW_COLORS.parchment,
      backgroundEnd: YEAR_IN_REVIEW_COLORS.parchmentEdge,
      text: YEAR_IN_REVIEW_COLORS.ink,
      muted: YEAR_IN_REVIEW_COLORS.parchmentMuted,
      accent: YEAR_IN_REVIEW_COLORS.parchmentAccent,
      line: YEAR_IN_REVIEW_COLORS.parchmentLine,
      hero: YEAR_IN_REVIEW_COLORS.redDeep,
    };
  }

  return {
    background: YEAR_IN_REVIEW_COLORS.cardTop,
    backgroundEnd: YEAR_IN_REVIEW_COLORS.cardBottom,
    text: YEAR_IN_REVIEW_COLORS.text,
    muted: YEAR_IN_REVIEW_COLORS.textMuted,
    accent: YEAR_IN_REVIEW_COLORS.gold,
    line: YEAR_IN_REVIEW_COLORS.line,
    hero: YEAR_IN_REVIEW_COLORS.goldBright,
  };
}

function font(weight: number | string, size: number, italic = false): string {
  return `${italic ? 'italic ' : ''}${weight} ${size}px "EB Garamond", Georgia, "Times New Roman", serif`;
}

function wrapText(
  ctx: PosterContext,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && ctx.measureText(candidate).width > maxWidth) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }

  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

function drawLines(
  ctx: PosterContext,
  lines: string[],
  x: number,
  y: number,
  lineHeight: number,
  align: CanvasTextAlign = 'left',
): number {
  ctx.textAlign = align;
  let cursor = y;
  for (const line of lines) {
    ctx.fillText(line, x, cursor);
    cursor += lineHeight;
  }
  ctx.textAlign = 'left';
  return cursor;
}

/** Load an image with a hard timeout so a missing asset cannot stall a share. */
export function loadImageWithTimeout(
  src: string,
  timeoutMs: number = IMAGE_TIMEOUT_MS,
): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (typeof Image === 'undefined') {
      reject(new Error('Image loading is unavailable'));
      return;
    }

    const image = new Image();
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`Image timed out: ${src}`));
    }, timeoutMs);

    image.onload = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(image);
    };
    image.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error(`Image failed: ${src}`));
    };
    image.src = src;
  });
}

interface DrawImageOptions {
  mode: 'cover' | 'contain';
  radius?: number;
}

function drawImageInBox(
  ctx: PosterContext,
  image: CanvasImageSource,
  x: number,
  y: number,
  width: number,
  height: number,
  mode: DrawImageOptions['mode'],
): void {
  const source = image as { width?: number; height?: number; naturalWidth?: number; naturalHeight?: number };
  const sourceWidth = source.naturalWidth || source.width || width;
  const sourceHeight = source.naturalHeight || source.height || height;
  if (sourceWidth <= 0 || sourceHeight <= 0) return;

  const scale = mode === 'cover'
    ? Math.max(width / sourceWidth, height / sourceHeight)
    : Math.min(width / sourceWidth, height / sourceHeight);
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  const drawX = x + (width - drawWidth) / 2;
  const drawY = y + (height - drawHeight) / 2;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.drawImage(image, drawX, drawY, drawWidth, drawHeight);
  ctx.restore();
}

interface PosterBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Draw the year's walked route over map tiles, mirroring the Road card.
 *
 * Returns false when no tile loads (or the segment is empty) so the caller can
 * fall back to the static map fragment. Tiles are drawn in map order; a solid
 * parchment backing keeps any gap from showing the dark poster through.
 */
async function drawRouteMap(
  ctx: PosterContext,
  visual: Extract<YearInReviewShareVisual, { kind: 'map' }>,
  box: PosterBox,
  load: (src: string) => Promise<CanvasImageSource | null>,
): Promise<boolean> {
  const points = getRouteSegment(visual.pathKey, visual.startKm, visual.endKm);
  if (points.length < 2) return false;

  const viewport = getRouteViewport(points, box.width / Math.max(1, box.height));
  const tiles = getRouteTiles(viewport);
  const scale = Math.max(box.width / viewport.width, box.height / viewport.height);
  const offsetX = box.x + (box.width - viewport.width * scale) / 2 - viewport.x * scale;
  const offsetY = box.y + (box.height - viewport.height * scale) / 2 - viewport.y * scale;

  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.width, box.height);
  ctx.clip();

  ctx.fillStyle = YEAR_IN_REVIEW_COLORS.parchmentDeep;
  ctx.fillRect(box.x, box.y, box.width, box.height);

  let drewTile = false;
  const tileVersion = await getTileSetVersion();
  const images = await Promise.all(
    tiles.map((tile) => load(tileUrl(0, tile.col, tile.row, tileVersion))),
  );
  images.forEach((image, index) => {
    if (!image) return;
    drewTile = true;
    const tile = tiles[index];
    ctx.drawImage(
      image,
      offsetX + tile.col * MAP_TILE_SIZE * scale,
      offsetY + tile.row * MAP_TILE_SIZE * scale,
      MAP_TILE_SIZE * scale + 0.5,
      MAP_TILE_SIZE * scale + 0.5,
    );
  });

  if (!drewTile) {
    ctx.restore();
    return false;
  }

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  points.forEach((point, index) => {
    const x = offsetX + point.x * scale;
    const y = offsetY + point.y * scale;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });

  // Mirror the card's stroke weight: the card renders ~3 px on a ~342 px map.
  const lineScale = box.width / CARD_MAP_WIDTH;

  ctx.strokeStyle = YEAR_IN_REVIEW_COLORS.parchment;
  ctx.lineWidth = Math.max(4, 6 * lineScale);
  ctx.stroke();
  ctx.strokeStyle = YEAR_IN_REVIEW_COLORS.redDeep;
  ctx.lineWidth = Math.max(2, 3 * lineScale);
  ctx.stroke();

  const radius = Math.max(8, box.width * 0.022);
  const markerStroke = Math.max(2, 3 * lineScale);
  const start = points[0];
  const end = points[points.length - 1];

  ctx.beginPath();
  ctx.arc(offsetX + start.x * scale, offsetY + start.y * scale, radius, 0, Math.PI * 2);
  ctx.fillStyle = YEAR_IN_REVIEW_COLORS.parchment;
  ctx.fill();
  ctx.strokeStyle = YEAR_IN_REVIEW_COLORS.redDeep;
  ctx.lineWidth = markerStroke;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(offsetX + end.x * scale, offsetY + end.y * scale, radius, 0, Math.PI * 2);
  ctx.fillStyle = YEAR_IN_REVIEW_COLORS.redDeep;
  ctx.fill();
  ctx.strokeStyle = YEAR_IN_REVIEW_COLORS.parchment;
  ctx.lineWidth = markerStroke;
  ctx.stroke();

  ctx.restore();
  return true;
}

async function drawVisual(
  ctx: PosterContext,
  visual: YearInReviewShareVisual | undefined,
  top: number,
  bottom: number,
  palette: PosterPalette,
  options: PosterRenderOptions,
): Promise<void> {
  if (!visual || visual.kind === 'none') return;
  const height = Math.max(0, bottom - top);
  const width = POSTER_WIDTH - POSTER_PADDING * 2;
  const load = options.loadImage
    ?? ((src: string) => loadImageWithTimeout(src, options.imageTimeoutMs));

  const tryImage = async (src: string): Promise<CanvasImageSource | null> => {
    try {
      return await load(src);
    } catch {
      // Missing or timed-out art is skipped; the poster still renders.
      return null;
    }
  };

  if (visual.kind === 'image' || visual.kind === 'cover') {
    const image = await tryImage(visual.src);
    if (!image) return;
    drawImageInBox(ctx, image, POSTER_PADDING, top, width, height, 'contain');
    return;
  }

  if (visual.kind === 'map') {
    const drewRoute = await drawRouteMap(
      ctx,
      visual,
      { x: POSTER_PADDING, y: top, width, height },
      tryImage,
    );
    if (drewRoute) return;

    // No tile loaded (or no segment): keep the static fragment so the poster
    // map is never blank.
    const fragment = visual.returnPhase ? MAP_FRAGMENT_RETURN : MAP_FRAGMENT;
    const image = await tryImage(assetUrl(`/img/${fragment}`));
    if (!image) return;
    drawImageInBox(ctx, image, POSTER_PADDING, top, width, height, 'cover');
    return;
  }

  if (visual.kind === 'grid') {
    // Mirror the card: two columns, however many images (three rows for six).
    const columns = 2;
    const rows = Math.ceil(visual.images.length / columns);
    const gap = 16;
    const cellWidth = (width - gap * (columns - 1)) / columns;
    const cellHeight = (height - gap * (rows - 1)) / Math.max(1, rows);

    for (let index = 0; index < visual.images.length; index += 1) {
      const item = visual.images[index];
      const column = index % columns;
      const row = Math.floor(index / columns);
      const x = POSTER_PADDING + column * (cellWidth + gap);
      const y = top + row * (cellHeight + gap);

      ctx.strokeStyle = palette.line;
      ctx.strokeRect(x, y, cellWidth, cellHeight);

      const image = await tryImage(item.src);
      if (image) {
        drawImageInBox(ctx, image, x, y, cellWidth, cellHeight, 'cover');
      }

      if (item.label) {
        ctx.fillStyle = palette.text;
        ctx.font = font(600, 20);
        const labelLines = wrapText(ctx, item.label, cellWidth - 20).slice(0, 2);
        drawLines(ctx, labelLines, x + 10, y + cellHeight - 18 * labelLines.length - 6, 22);
      }
    }
    return;
  }

  if (visual.kind === 'quote') {
    ctx.fillStyle = palette.accent;
    ctx.fillRect(POSTER_PADDING, top + 20, 4, Math.min(height - 40, 360));
    ctx.fillStyle = palette.text;
    ctx.font = font(400, 40, true);
    const lines = wrapText(ctx, visual.body, width - 48).slice(0, 12);
    const bodyEnd = drawLines(ctx, lines, POSTER_PADDING + 36, top + 72, 54);

    if (visual.source) {
      ctx.fillStyle = palette.accent;
      ctx.font = font(700, 22);
      const sourceLines = wrapText(ctx, visual.source.toUpperCase(), width - 48).slice(0, 2);
      drawLines(ctx, sourceLines, POSTER_PADDING + 36, bodyEnd + 24, 28);
    }
    return;
  }

  if (visual.kind === 'summary') {
    await drawSummary(ctx, visual.content, top + 10, palette, tryImage);
    return;
  }

  // Stats
  const columns = visual.items.length <= 2 ? visual.items.length || 1 : 2;
  const rows = Math.ceil(visual.items.length / columns);
  const gap = 18;
  const cellWidth = (width - gap * (columns - 1)) / columns;
  const cellHeight = Math.min(220, (height - gap * (rows - 1)) / Math.max(1, rows));

  visual.items.forEach((item, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const x = POSTER_PADDING + column * (cellWidth + gap);
    const y = top + row * (cellHeight + gap);

    ctx.strokeStyle = palette.line;
    ctx.strokeRect(x, y, cellWidth, cellHeight);
    ctx.fillStyle = palette.hero;
    ctx.font = font(600, 58);
    ctx.textAlign = 'center';
    ctx.fillText(item.value, x + cellWidth / 2, y + cellHeight / 2 + 8);
    ctx.fillStyle = palette.muted;
    ctx.font = font(400, 22);
    ctx.fillText(item.label.toUpperCase(), x + cellWidth / 2, y + cellHeight / 2 + 44);
    ctx.textAlign = 'left';
  });
}

const SUMMARY_METRIC_COLUMNS = 2;
const SUMMARY_METRIC_HEIGHT = 96;
const SUMMARY_METRIC_GAP = 12;
const SUMMARY_BADGE_HEIGHT = 104;
const SUMMARY_BADGE_RADIUS = 30;
const SUMMARY_VERSE_MAX_LINES = 5;
const SUMMARY_VERSE_LINE_HEIGHT = 34;

export interface SummaryBodyLayout {
  metrics: { x: number; y: number; width: number; height: number }[];
  badges: { x: number; y: number; width: number }[];
  monthY: number | null;
  verse: { y: number; lines: string[]; source: string | null } | null;
  signOff: { y: number; lines: string[] } | null;
  /** Bottom of the last drawn body element; the poster footer sits below it. */
  maxY: number;
}

/**
 * Lay out the summary body without drawing it.
 *
 * Exported so a unit test can prove the densest poster fits 1080×1920 before a
 * long verse or a late width change silently pushes the footer off-screen.
 */
export function layoutSummaryBody(
  ctx: PosterContext,
  content: SummaryPosterContent,
  top: number,
): SummaryBodyLayout {
  const width = POSTER_WIDTH - POSTER_PADDING * 2;
  const cellWidth = (width - SUMMARY_METRIC_GAP * (SUMMARY_METRIC_COLUMNS - 1))
    / SUMMARY_METRIC_COLUMNS;
  const rows = Math.max(1, Math.ceil(content.metrics.length / SUMMARY_METRIC_COLUMNS));

  const metrics = content.metrics.map((_item, index) => ({
    x: POSTER_PADDING + (index % SUMMARY_METRIC_COLUMNS) * (cellWidth + SUMMARY_METRIC_GAP),
    y: top + Math.floor(index / SUMMARY_METRIC_COLUMNS) * (SUMMARY_METRIC_HEIGHT + SUMMARY_METRIC_GAP),
    width: cellWidth,
    height: SUMMARY_METRIC_HEIGHT,
  }));

  let cursor = top + rows * SUMMARY_METRIC_HEIGHT + (rows - 1) * SUMMARY_METRIC_GAP;

  const badges: SummaryBodyLayout['badges'] = [];
  if (content.badges.length > 0) {
    cursor += 18;
    const slots = Math.min(3, content.badges.length);
    const slotWidth = width / slots;
    for (let index = 0; index < slots; index += 1) {
      badges.push({ x: POSTER_PADDING + index * slotWidth, y: cursor, width: slotWidth });
    }
    cursor += SUMMARY_BADGE_HEIGHT;
  }

  let monthY: number | null = null;
  if (content.strongestMonth) {
    cursor += 20;
    monthY = cursor;
    cursor += 8;
  }

  let verse: SummaryBodyLayout['verse'] = null;
  if (content.verse) {
    cursor += 20;
    ctx.font = font(400, 28, true);
    const lines = wrapText(ctx, content.verse.body, width - 48).slice(0, SUMMARY_VERSE_MAX_LINES);
    verse = { y: cursor, lines, source: content.verse.source || null };
    cursor += 14 + lines.length * SUMMARY_VERSE_LINE_HEIGHT + (verse.source ? 30 : 0);
  }

  let signOff: SummaryBodyLayout['signOff'] = null;
  if (content.signOff) {
    cursor += 18;
    ctx.font = font(400, 26, true);
    const lines = wrapText(ctx, content.signOff, width - 48).slice(0, 2);
    signOff = { y: cursor, lines };
    cursor += 22 + lines.length * 32;
  }

  return { metrics, badges, monthY, verse, signOff, maxY: cursor };
}

async function drawSummary(
  ctx: PosterContext,
  content: SummaryPosterContent,
  top: number,
  palette: PosterPalette,
  load: (src: string) => Promise<CanvasImageSource | null>,
): Promise<void> {
  const layout = layoutSummaryBody(ctx, content, top);

  layout.metrics.forEach((cell, index) => {
    const item = content.metrics[index];
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 1;
    ctx.strokeRect(cell.x, cell.y, cell.width, cell.height);

    ctx.fillStyle = palette.hero;
    ctx.font = font(600, 54);
    ctx.textAlign = 'center';
    ctx.fillText(item.value, cell.x + cell.width / 2, cell.y + 50);

    ctx.fillStyle = palette.muted;
    ctx.font = font(400, 18);
    ctx.fillText(item.label.toUpperCase(), cell.x + cell.width / 2, cell.y + 79);
  });
  ctx.textAlign = 'left';

  for (let index = 0; index < layout.badges.length; index += 1) {
    const slot = layout.badges[index];
    const badge = content.badges[index];
    if (!badge) continue;
    const centerX = slot.x + slot.width / 2;
    const centerY = slot.y + SUMMARY_BADGE_RADIUS + 4;

    ctx.beginPath();
    ctx.arc(centerX, centerY, SUMMARY_BADGE_RADIUS, 0, Math.PI * 2);
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 2;
    ctx.stroke();

    const src = badge.imageSlug
      ? assetUrl(`/img/achievements/${badge.imageSlug}.webp`)
      : null;
    const image = src ? await load(src) : null;

    if (image) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(centerX, centerY, SUMMARY_BADGE_RADIUS - 2, 0, Math.PI * 2);
      ctx.clip();
      drawImageInBox(
        ctx,
        image,
        centerX - SUMMARY_BADGE_RADIUS,
        centerY - SUMMARY_BADGE_RADIUS,
        SUMMARY_BADGE_RADIUS * 2,
        SUMMARY_BADGE_RADIUS * 2,
        'cover',
      );
      ctx.restore();
    } else {
      ctx.fillStyle = palette.accent;
      ctx.font = font(700, 26);
      ctx.textAlign = 'center';
      ctx.fillText(badge.name.slice(0, 1), centerX, centerY + 9);
      ctx.textAlign = 'left';
    }

    ctx.fillStyle = palette.text;
    ctx.font = font(600, 18);
    const nameLines = wrapText(ctx, badge.name, slot.width - 16).slice(0, 2);
    drawLines(
      ctx,
      nameLines,
      centerX,
      slot.y + SUMMARY_BADGE_RADIUS * 2 + 24,
      20,
      'center',
    );
  }

  if (content.strongestMonth && layout.monthY !== null) {
    ctx.fillStyle = palette.accent;
    ctx.font = font(700, 22);
    ctx.textAlign = 'center';
    ctx.fillText(content.strongestMonth, POSTER_WIDTH / 2, layout.monthY);
    ctx.textAlign = 'left';
  }

  if (layout.verse) {
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(POSTER_PADDING, layout.verse.y - 12);
    ctx.lineTo(POSTER_WIDTH - POSTER_PADDING, layout.verse.y - 12);
    ctx.stroke();

    ctx.fillStyle = palette.text;
    ctx.font = font(400, 28, true);
    const end = drawLines(
      ctx,
      layout.verse.lines,
      POSTER_WIDTH / 2,
      layout.verse.y + 14,
      SUMMARY_VERSE_LINE_HEIGHT,
      'center',
    );

    if (layout.verse.source) {
      ctx.fillStyle = palette.accent;
      ctx.font = font(700, 20);
      ctx.textAlign = 'center';
      ctx.fillText(layout.verse.source.toUpperCase(), POSTER_WIDTH / 2, end + 4);
      ctx.textAlign = 'left';
    }
  }

  if (layout.signOff) {
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(POSTER_PADDING, layout.signOff.y - 10);
    ctx.lineTo(POSTER_WIDTH - POSTER_PADDING, layout.signOff.y - 10);
    ctx.stroke();

    ctx.fillStyle = palette.muted;
    ctx.font = font(400, 26, true);
    drawLines(ctx, layout.signOff.lines, POSTER_WIDTH / 2, layout.signOff.y + 22, 32, 'center');
  }
}

function drawBackground(ctx: PosterContext, palette: PosterPalette): void {
  const gradient = ctx.createLinearGradient(0, 0, POSTER_WIDTH, POSTER_HEIGHT);
  gradient.addColorStop(0, palette.background);
  gradient.addColorStop(1, palette.backgroundEnd);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT);

  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, POSTER_WIDTH - 56, POSTER_HEIGHT - 56);
}

function drawBrand(ctx: PosterContext, descriptor: YearInReviewShareDescriptor, palette: PosterPalette): void {
  ctx.fillStyle = palette.accent;
  ctx.font = font(700, 26);
  ctx.fillText(BRAND.toUpperCase(), POSTER_PADDING, 106);
  ctx.textAlign = 'right';
  ctx.fillText(String(descriptor.year), POSTER_WIDTH - POSTER_PADDING, 106);
  ctx.textAlign = 'left';

  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(POSTER_PADDING, 128);
  ctx.lineTo(POSTER_WIDTH - POSTER_PADDING, 128);
  ctx.stroke();
}

function drawFooter(ctx: PosterContext, descriptor: YearInReviewShareDescriptor, palette: PosterPalette): void {
  const y = POSTER_HEIGHT - POSTER_FOOTER;
  ctx.strokeStyle = palette.line;
  ctx.beginPath();
  ctx.moveTo(POSTER_PADDING, y - 28);
  ctx.lineTo(POSTER_WIDTH - POSTER_PADDING, y - 28);
  ctx.stroke();

  ctx.fillStyle = palette.muted;
  ctx.font = font(400, 24);
  ctx.fillText(`${BRAND} · ${descriptor.year}`, POSTER_PADDING, y + 20);
  ctx.textAlign = 'right';
  ctx.fillText(BRAND_URL, POSTER_WIDTH - POSTER_PADDING, y + 20);
  ctx.textAlign = 'left';
}

export interface PosterHeaderLayout {
  titleLines: string[];
  titleY: number;
  heroY: number | null;
  supportingLines: string[];
  supportingY: number | null;
  /** y coordinate where the visual begins. */
  visualTop: number;
}

/**
 * Measure the poster header without drawing it.
 *
 * The renderer draws from this same layout, and the summary fit test derives
 * the body top from it rather than assuming a fixed offset.
 */
export function layoutPosterHeader(
  ctx: PosterContext,
  descriptor: YearInReviewShareDescriptor,
): PosterHeaderLayout {
  let cursor = 196;

  ctx.font = font(600, 66);
  const titleLines = wrapText(ctx, descriptor.title, POSTER_WIDTH - POSTER_PADDING * 2).slice(0, 3);
  const titleY = cursor + 30;
  cursor = titleY + titleLines.length * 74 + 22;

  let heroY: number | null = null;
  if (descriptor.hero) {
    heroY = cursor;
    cursor += 116 + 26;
  }

  let supportingLines: string[] = [];
  let supportingY: number | null = null;
  if (descriptor.supporting.length > 0) {
    ctx.font = font(400, 32);
    supportingLines = descriptor.supporting
      .flatMap((line) => wrapText(ctx, line, POSTER_WIDTH - POSTER_PADDING * 2))
      .slice(0, 7);
    supportingY = cursor + 34;
    cursor = supportingY + supportingLines.length * 44 + 18;
  }

  return { titleLines, titleY, heroY, supportingLines, supportingY, visualTop: cursor + 30 };
}

/** y coordinate where the summary body starts; shared with the fit test. */
export function summaryBodyTop(
  ctx: PosterContext,
  descriptor: YearInReviewShareDescriptor,
): number {
  return layoutPosterHeader(ctx, descriptor).visualTop + 10;
}

/**
 * Render one descriptor to a 1080×1920 canvas.
 *
 * `options` allows tests and hosts to inject a canvas and image loader.
 * Missing art is skipped rather than failing the whole poster.
 */
export async function renderYearInReviewPoster(
  descriptor: YearInReviewShareDescriptor,
  options: PosterRenderOptions = {},
): Promise<HTMLCanvasElement> {
  const canvas = options.canvas ?? document.createElement('canvas');
  canvas.width = POSTER_WIDTH;
  canvas.height = POSTER_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas rendering is unavailable');

  const palette = paletteFor(descriptor.theme);
  drawBackground(ctx, palette);
  drawBrand(ctx, descriptor, palette);

  const header = layoutPosterHeader(ctx, descriptor);

  ctx.fillStyle = palette.text;
  ctx.font = font(600, 66);
  drawLines(ctx, header.titleLines, POSTER_PADDING, header.titleY, 74);

  if (descriptor.hero && header.heroY !== null) {
    const heroSize = 116;
    ctx.fillStyle = palette.hero;
    ctx.font = font(600, heroSize);
    ctx.fillText(descriptor.hero, POSTER_PADDING, header.heroY + heroSize * 0.72);
    if (descriptor.heroUnit) {
      const heroWidth = ctx.measureText(descriptor.hero).width;
      ctx.fillStyle = palette.muted;
      ctx.font = font(400, 44);
      ctx.fillText(descriptor.heroUnit, POSTER_PADDING + heroWidth + 12, header.heroY + heroSize * 0.72);
    }
  }

  if (header.supportingY !== null) {
    ctx.fillStyle = palette.muted;
    ctx.font = font(400, 32);
    drawLines(ctx, header.supportingLines, POSTER_PADDING, header.supportingY, 44);
  }

  await drawVisual(
    ctx,
    descriptor.visual,
    header.visualTop,
    POSTER_HEIGHT - POSTER_FOOTER - 70,
    palette,
    options,
  );

  drawFooter(ctx, descriptor, palette);
  return canvas;
}

/** Convert a rendered canvas to a PNG blob. */
export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png'): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob !== 'function') {
      reject(new Error('Canvas export is unavailable'));
      return;
    }
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Canvas export failed'));
    }, type);
  });
}

export function posterFileName(descriptor: YearInReviewShareDescriptor): string {
  return `the-red-book-${descriptor.id}-${descriptor.year}.png`;
}

export type YearInReviewShareOutcome = 'shared' | 'downloaded' | 'cancelled';

export interface YearInReviewShareResult {
  outcome: YearInReviewShareOutcome;
  fileName: string;
}

export interface ShareYearInReviewOptions extends PosterRenderOptions {
  shareNavigator?: Pick<Navigator, 'share' | 'canShare'> | null;
  documentRef?: Document;
  download?: (blob: Blob, fileName: string) => void;
  renderPoster?: (
    descriptor: YearInReviewShareDescriptor,
    options: PosterRenderOptions,
  ) => Promise<HTMLCanvasElement>;
}

function isAbortError(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && (error as { name?: unknown }).name === 'AbortError';
}

/** Object-URL download fallback used whenever native file sharing is absent. */
export function downloadBlob(blob: Blob, fileName: string, documentRef: Document = document): void {
  const url = URL.createObjectURL(blob);
  const anchor = documentRef.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  documentRef.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Revoking on the next microtask keeps the click's blob reference alive.
  queueMicrotask(() => URL.revokeObjectURL(url));
}

/**
 * Share one poster via the device's native share sheet when it accepts files,
 * otherwise download it. A user cancelling the native sheet is not an error.
 */
export async function shareYearInReviewPoster(
  descriptor: YearInReviewShareDescriptor,
  options: ShareYearInReviewOptions = {},
): Promise<YearInReviewShareResult> {
  const render = options.renderPoster ?? renderYearInReviewPoster;
  const canvas = await render(descriptor, options);
  const blob = await canvasToBlob(canvas);
  const fileName = posterFileName(descriptor);

  const shareNavigator = options.shareNavigator === undefined
    ? (typeof navigator === 'undefined' ? null : navigator)
    : options.shareNavigator;
  const file = typeof File === 'undefined'
    ? null
    : new File([blob], fileName, { type: 'image/png' });

  if (file && shareNavigator?.share && shareNavigator.canShare?.({ files: [file] })) {
    try {
      // Canvas rendering above is async: on iOS Safari the transient user
      // activation granted by the share tap can expire before this point, so
      // `share()` may reject. That surfaces as the retryable share error; the
      // flow is not restructured around a speculative activation workaround.
      await shareNavigator.share({ files: [file], title: descriptor.title });
      return { outcome: 'shared', fileName };
    } catch (error: unknown) {
      if (isAbortError(error)) return { outcome: 'cancelled', fileName };
      throw error;
    }
  }

  if (options.download) {
    options.download(blob, fileName);
  } else {
    downloadBlob(blob, fileName, options.documentRef);
  }
  return { outcome: 'downloaded', fileName };
}
