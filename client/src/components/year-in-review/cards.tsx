/**
 * The Red Book card model.
 *
 * `buildYearInReviewCards(data)` returns the ordered story descriptors. Each
 * descriptor owns both its visible renderer and its share-shape text/visual, so
 * a poster is always laid out from the same source as the card. The title page
 * is built separately and is not counted in story progress.
 */
import { useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { assetUrl } from '../../utils/assetUrl';
import type {
  FellowshipSummary,
  MilestoneSummary,
  YearInReviewResponse,
} from '../../utils/yearInReview';
import type {
  YearInReviewShareDescriptor,
  YearInReviewShareVisual,
} from '../../utils/yearInReviewShare';
import { RouteMap } from './RouteMap';

export type YearInReviewCardId =
  | 'where-began'
  | 'road'
  | 'shape'
  | 'rhythm'
  | 'big-day'
  | 'year-in-art'
  | 'treasures'
  | 'fellowship'
  | 'words'
  | 'song'
  | 'community'
  | 'road-ahead';

export interface YearInReviewCard {
  id: YearInReviewCardId;
  title: string;
  eyebrow: string;
  theme: 'parchment' | 'dark';
  share: YearInReviewShareDescriptor;
  render: (onAdvance: () => void, options?: { reducedMotion?: boolean }) => ComponentChildren;
}

export interface YearInReviewTitlePage {
  id: 'title';
  title: 'The Red Book';
  eyebrow: string;
  theme: 'parchment';
  share: YearInReviewShareDescriptor;
  render: (onAdvance: () => void, options?: { reducedMotion?: boolean }) => ComponentChildren;
}

export type YearInReviewPage = YearInReviewTitlePage | YearInReviewCard;

type CardWithoutEyebrow = Omit<YearInReviewCard, 'eyebrow'>;

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

const RED_BOOK_COVER = 'year-in-review/book-cover.webp';
const RED_BOOK_COVER_SHARE = 'year-in-review/book-cover-share.webp';
const WAX_SEAL = 'year-in-review/wax-seal.webp';
const LONE_WALKER = 'year-in-review/lone-walker.webp';

const MOUNT_DOOM_ROUTE_KM = 2863.02;

/** Curated visual groups from `year-in-art-candidates.md`; one per group. */
const YEAR_IN_ART_GROUPS: Record<string, string> = {
  'destroy-ring-in-mount-doom': 'climax',
  'the-argonath': 'landmark',
  '93': 'landmark',
  'isengard-is-no-more': 'landmark',
  'beacon-hill-of-minrimmon': 'landmark',
  'reach-helms-deep': 'fortress',
  'hill-of-cerin-amroth': 'forest',
  'holm-oaks-in-ithilien': 'forest',
  '86': 'character',
  '61': 'character',
  '27': 'character',
  '28': 'character',
  '29': 'character',
  '92': 'character',
  'barrow-wights-capture': 'character',
  'stone-trolls': 'character',
  'crebain-fly-over': 'battle',
  '53': 'battle',
  '80': 'battle',
  '56': 'hall',
  'guardroom-passages-junction': 'hall',
  '12': 'hall',
  '41': 'mountain-pass',
  '49': 'mountain-pass',
  'land-drops-steeply': 'mountain-pass',
  '0': 'landscape',
  'camp-atop-hollin-ridge': 'landscape',
  '75': 'landscape',
  'say-farewell': 'landscape',
  home: 'home',
  'buckleberry-ferry': 'water-crossing',
  'cross-small-stream': 'water-crossing',
  'cross-small-stream-2': 'water-crossing',
  'cross-small-stream-3': 'water-crossing',
  'eastern-south-undeep': 'water-crossing',
  'western-south-undeep': 'water-crossing',
  'camp-day-21': 'water-crossing',
  'camp-day-22': 'water-crossing',
  'flats-north-celebrant': 'water-crossing',
  'weathertop-camp': 'weathertop-variants',
  'weathertop-immediately-north-of-road': 'weathertop-variants',
  'amon-din-due-west': 'weathertop-variants',
  'amon-hen': 'weathertop-variants',
  'pippin-minas-tirith-arrival': 'pippin',
  'pippin-shadowfax-night-ride': 'pippin',
  'pippin-treebeard-fangorn': 'pippin',
  'pippin-orcs-quarrel-over-captives': 'pippin',
};

// ── Formatting ─────────────────────────────────────────────────────────────

/** Locale distance for card copy; at most one decimal, no trailing `.0`. */
export function formatKm(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return rounded.toLocaleString('en-US', { maximumFractionDigits: 1 });
}

export function formatPercent(value: number): string {
  return `${Number(value.toFixed(1))}%`;
}

export function monthName(month: number): string {
  return MONTHS[month - 1] ?? '';
}

/** Format a `YYYY-MM-DD` date without local-time drift. */
export function formatDate(value: string | null, includeYear = false): string {
  if (!value) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const base = `${day} ${monthName(month)}`;
  return includeYear ? `${base} ${year}` : base;
}

/** Compact date for stat tiles where "29 December" would overflow the column. */
function formatShortDate(value: string | null): string {
  if (!value) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const month = Number(match[2]);
  return `${Number(match[3])} ${monthName(month).slice(0, 3)}`;
}

function compactDistance(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  return formatKm(value);
}

function publicImage(path: string): string {
  return assetUrl(`/img/${path}`);
}

function milestoneArt(imageId: string | null): string | null {
  return imageId ? assetUrl(`/img/highres/${imageId}.webp`) : null;
}

export function badgeArt(imageSlug: string | null): string | null {
  return imageSlug ? assetUrl(`/img/achievements/${imageSlug}.webp`) : null;
}

// ── Small shared renderers ────────────────────────────────────────────────

export function ArtImage({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} />;
}

function CardArt({
  src,
  label,
  alt,
  variant,
  className,
}: {
  src: string | null;
  label?: string;
  alt: string;
  variant?: 'parchment' | 'map' | 'map-return';
  className?: string;
}) {
  const variantClass = variant === 'parchment'
    ? ' yir-art--parchment'
    : variant === 'map'
      ? ' yir-art--map'
      : variant === 'map-return'
        ? ' yir-art--map-return'
        : '';
  return (
    <div class={`yir-art${variantClass}${className ? ` ${className}` : ''}`}>
      <ArtImage src={src} alt={alt} />
      {label && <span class="yir-art-label">{label}</span>}
    </div>
  );
}

function sanitizeSongBody(body: string): string {
  const sanitized = DOMPurify.sanitize(marked.parse(body) as string, {
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
  });
  // DOMPurify's sanitiser is unavailable in some non-browser test runtimes;
  // strip forbidden nodes and handlers again before rendering.
  const template = document.createElement('template');
  template.innerHTML = sanitized;
  template.content
    .querySelectorAll('script, style, iframe, object, embed, form')
    .forEach((element) => element.remove());
  template.content.querySelectorAll('*').forEach((element) => {
    Array.from(element.attributes).forEach((attr) => {
      if (/^on/i.test(attr.name) || /^\s*javascript:/i.test(attr.value)) {
        element.removeAttribute(attr.name);
      }
    });
  });
  return template.innerHTML;
}

export function songPlainText(body: string): string {
  // Markdown line breaks become <br>; a space keeps wrapped verse lines from
  // running together in the quote and share poster.
  const template = document.createElement('template');
  template.innerHTML = sanitizeSongBody(body).replace(/<br\s*\/?>/gi, ' ');
  return (template.content.textContent ?? '').replace(/\s+/g, ' ').trim();
}

interface ShareInput {
  id: string;
  title: string;
  theme: 'parchment' | 'dark';
  year: number;
  hero?: string;
  heroUnit?: string;
  supporting?: string[];
  visual?: YearInReviewShareVisual;
}

function shareDescriptor(input: ShareInput): YearInReviewShareDescriptor {
  return {
    id: input.id,
    title: input.title,
    hero: input.hero,
    heroUnit: input.heroUnit,
    supporting: input.supporting ?? [],
    visual: input.visual,
    theme: input.theme,
    year: input.year,
  };
}

// ── Curated art selection ─────────────────────────────────────────────────

export interface YearInArtImage {
  imageId: string;
  label: string;
  src: string;
  group: string;
}

/** Editorial primary pool from `year-in-art-candidates.md`, in reading order. */
const PRIMARY_ART_ORDER = [
  'destroy-ring-in-mount-doom',
  'the-argonath',
  'hill-of-cerin-amroth',
  'reach-helms-deep',
  '86',
  'home',
];

interface ArtCandidate {
  item: MilestoneSummary;
  imageId: string;
  group: string;
}

function artRank(candidate: ArtCandidate): [number, number, number] {
  const primary = PRIMARY_ART_ORDER.indexOf(candidate.imageId);
  return [
    primary === -1 ? Number.MAX_SAFE_INTEGER : primary,
    candidate.item.isMajor ? 0 : 1,
    candidate.item.distance,
  ];
}

function compareArt(a: ArtCandidate, b: ArtCandidate): number {
  const [aPrimary, aMajor, aDistance] = artRank(a);
  const [bPrimary, bMajor, bDistance] = artRank(b);
  return aPrimary - bPrimary || aMajor - bMajor || aDistance - bDistance;
}

interface TraversedRange {
  startKm: number;
  endKm: number;
}

/** Which third of the user's traversed distance a milestone falls in. */
function thirdOf(distanceKm: number, range: TraversedRange): number {
  const span = range.endKm - range.startKm;
  if (span <= 0) return 0;
  const clamped = Math.min(range.endKm, Math.max(range.startKm, distanceKm));
  return Math.min(2, Math.floor(((clamped - range.startKm) / span) * 3));
}

/**
 * Select at most six curated paintings, ordered by the approved primary pool,
 * then major-first, one per visual group, balanced across the thirds of the
 * user's traversed distance. Four or five images still render (2×2); fewer
 * than four omit the card.
 */
export function selectYearInArtImages(
  items: MilestoneSummary[],
  range?: TraversedRange,
): YearInArtImage[] {
  const candidates: ArtCandidate[] = items
    .filter((item) => item.imageId !== null && YEAR_IN_ART_GROUPS[item.imageId] !== undefined)
    .map((item) => ({
      item,
      imageId: item.imageId as string,
      group: YEAR_IN_ART_GROUPS[item.imageId as string],
    }))
    .sort(compareArt);

  const picked: ArtCandidate[] = [];
  const groups = new Set<string>();
  const add = (candidate: ArtCandidate) => {
    picked.push(candidate);
    groups.add(candidate.group);
  };

  for (const candidate of candidates) {
    if (groups.has(candidate.group)) continue;
    add(candidate);
    if (picked.length === 6) break;
  }

  // Rule 3: each third of the traversed distance should contribute one image.
  // Replace the lowest-priority image from an over-represented third only when
  // the empty third has a group-distinct candidate.
  if (range && range.endKm > range.startKm && picked.length > 0) {
    for (let third = 0; third < 3; third += 1) {
      if (picked.some((candidate) => thirdOf(candidate.item.distance, range) === third)) continue;
      const replacement = candidates.find((candidate) => (
        thirdOf(candidate.item.distance, range) === third && !groups.has(candidate.group)
      ));
      if (!replacement) continue;

      if (picked.length < 6) {
        add(replacement);
        continue;
      }

      const thirdCounts = [0, 1, 2].map((slot) => (
        picked.filter((candidate) => thirdOf(candidate.item.distance, range) === slot).length
      ));
      let victim: ArtCandidate | null = null;
      for (let index = picked.length - 1; index >= 0; index -= 1) {
        const slot = thirdOf(picked[index].item.distance, range);
        if (thirdCounts[slot] <= 1) continue;
        thirdCounts[slot] -= 1;
        victim = picked[index];
        break;
      }
      if (!victim) continue;

      groups.delete(victim.group);
      picked.splice(picked.indexOf(victim), 1);
      add(replacement);
    }
  }

  return [...picked]
    .sort(compareArt)
    .map((candidate) => ({
      imageId: candidate.imageId,
      label: candidate.item.title,
      src: assetUrl(`/img/highres/${candidate.imageId}.webp`),
      group: candidate.group,
    }));
}

// ── Card builders ─────────────────────────────────────────────────────────

function buildWhereBegan(data: YearInReviewResponse): CardWithoutEyebrow {
  const { route, journey, year, user } = data;
  const firstYear = journey.firstWalkDate !== null
    && journey.firstWalkDate >= `${year}-01-01`
    && (user.joinedAt === null ? route.startKm <= 0 : user.joinedAt >= `${year}-01-01`);
  const startTitle = route.startGoal?.title ?? null;
  const art = milestoneArt(route.startGoal?.imageId ?? null);
  const title = firstYear
    ? 'Every road begins with a first step.'
    : startTitle
      ? `You began at ${startTitle}.`
      : 'You began on the road.';
  const firstChapterLine = 'This is the first chapter of your journey.';
  const preYearLine = `You already had ${formatKm(route.startKm)} km on your feet.`;
  const aheadLine = route.endGoal
    ? `The road to ${route.endGoal.title} still lay ahead.`
    : 'The road still lay ahead.';
  const firstStepLine = journey.firstWalkDate
    ? `Your first step of the year: ${formatDate(journey.firstWalkDate)}.`
    : null;
  const supporting = firstYear ? [firstChapterLine] : [preYearLine, aheadLine];
  if (firstStepLine) supporting.push(firstStepLine);

  return {
    id: 'where-began',
    title: 'Where the Road Began',
    theme: 'dark',
    share: shareDescriptor({
      id: 'where-began',
      title: 'Where the Road Began',
      theme: 'dark',
      year,
      hero: `${formatKm(route.startKm)}`,
      heroUnit: 'km',
      supporting,
      visual: art ? { kind: 'image', src: art, label: startTitle ?? undefined } : undefined,
    }),
    render: () => (
      <>
        <h3 class="yir-title">{title}</h3>
        <div class="yir-hero yir-count">
          {formatKm(route.startKm)}
          <span class="yir-hero-unit"> km</span>
        </div>
        {!firstYear && <p class="yir-body">{preYearLine} {aheadLine}</p>}
        {firstYear && <p class="yir-body">{firstChapterLine}</p>}
        <CardArt
          src={art}
          label={startTitle ?? undefined}
          alt={startTitle ?? 'Where the road began'}
          className="yir-art--feature"
        />
        {firstStepLine && (
          <>
            <div class="yir-rule" />
            <p class="yir-body">{firstStepLine}</p>
          </>
        )}
        <div class="yir-footer">
          <span>Where the Road Began</span>
          <span>{year}</span>
        </div>
      </>
    ),
  };
}

function buildRoad(data: YearInReviewResponse): CardWithoutEyebrow {
  const { route, journey, year } = data;
  const goalLess = route.routeLengthKm <= 0;
  const crossedMountDoom = route.mountDoomKm !== null
    && route.startKm < route.mountDoomKm
    && route.endKm >= route.mountDoomKm;
  const returnPhase = route.homePercent !== null;
  const sinceMountDoom = route.mountDoomKm !== null ? Math.max(0, route.endKm - route.mountDoomKm) : 0;

  const secondary = returnPhase
    ? `${formatPercent(route.homePercent ?? 0)} of the way home`
    : route.mountDoomPercent !== null
      ? `${formatPercent(route.mountDoomPercent)} of the way to Mount Doom`
      : null;

  const journeyLine = `You began at ${route.startGoal?.title ?? 'the road'} and ended at ${route.endGoal?.title ?? 'the road'}.`;
  const emptyRoadLine = 'This storyline has no milestones yet. The Red Book is still blank on this road.';
  // The poster must mirror the card's full-journey percentage and phase line.
  const journeyFraming = `${formatPercent(route.percent)} of the full journey${secondary ? ` · ${secondary}` : ''}`;
  const supporting = goalLess ? [emptyRoadLine] : [journeyLine, journeyFraming];

  return {
    id: 'road',
    title: 'The Road',
    theme: 'dark',
    share: shareDescriptor({
      id: 'road',
      title: 'The Road',
      theme: 'dark',
      year,
      hero: formatKm(journey.totalKm),
      heroUnit: 'km',
      supporting,
      visual: goalLess
        ? undefined
        : {
            kind: 'map',
            pathKey: route.storyline.pathKey,
            startKm: route.startKm,
            endKm: route.endKm,
            returnPhase,
          },
    }),
    render: () => (
      <>
        <h3 class="yir-title">{goalLess ? 'The road is not charted yet.' : 'The year you walked'}</h3>
        <div class="yir-hero yir-count">
          {formatKm(journey.totalKm)}
          <span class="yir-hero-unit"> km</span>
        </div>
        <p class="yir-body">{goalLess ? emptyRoadLine : journeyLine}</p>

        {!goalLess && (
          <>
            <RouteMap
              pathKey={route.storyline.pathKey}
              startKm={route.startKm}
              endKm={route.endKm}
              startTitle={route.startGoal?.title}
              endTitle={route.endGoal?.title}
              returnPhase={returnPhase}
            />
            <div class="yir-route-labels">
              <div>
                <strong>{route.startGoal?.title ?? 'Start'}</strong>
                <span class="yir-route-km">Start · {formatKm(route.startKm)} km</span>
              </div>
              <div class="yir-route-goal--end">
                <strong>{route.endGoal?.title ?? 'End'}</strong>
                <span class="yir-route-km">End · {formatKm(route.endKm)} km</span>
              </div>
            </div>
          </>
        )}

        {crossedMountDoom && (
          <div class="yir-percentile">Mount Doom reached this year. The Ring was destroyed.</div>
        )}

        {!goalLess && (
          <div class="yir-percent-row">
            <div class="yir-percent-value">{formatPercent(route.percent)}</div>
            <div class="yir-percent-label">
              of the full journey
              {secondary && (
                <>
                  <br />
                  <span class="yir-gold-text">{secondary}</span>
                </>
              )}
            </div>
          </div>
        )}

        {goalLess && (
          <p class="yir-body">When the road is charted, your steps will appear here.</p>
        )}

        <div class="yir-footer">
          <span>{crossedMountDoom ? `${formatKm(sinceMountDoom)} km since Mount Doom` : 'Walk to Mordor'}</span>
          <span>{year}</span>
        </div>
      </>
    ),
  };
}

function buildShape(data: YearInReviewResponse): CardWithoutEyebrow {
  const { journey, year } = data;
  const monthly = Array.from({ length: 12 }, (_, index) => {
    const match = journey.monthly.find((item) => item.month === index + 1);
    return match ?? { month: index + 1, km: 0, activeDays: 0 };
  });
  const maxKm = Math.max(0, ...monthly.map((item) => item.km));
  const hasData = maxKm > 0;
  const strongest = journey.strongestMonth;
  const quietest = journey.weakestMonth;
  const singleMonth = strongest !== null && quietest !== null && strongest.month === quietest.month;

  const title = hasData && strongest
    ? `${monthName(strongest.month)} was your longest march`
    : 'The year has no shape yet.';

  const supporting = hasData && quietest && !singleMonth
    ? [`${monthName(quietest.month)} was a quiet close to a loud year.`]
    : hasData && singleMonth
      ? ['One month carried the whole year.']
      : ['No days on the road yet. The months are still blank.'];

  return {
    id: 'shape',
    title: 'The Shape',
    theme: 'parchment',
    share: shareDescriptor({
      id: 'shape',
      title: 'The Shape',
      theme: 'parchment',
      year,
      hero: hasData && strongest ? formatKm(strongest.km) : '0',
      heroUnit: 'km',
      supporting: [
        hasData && strongest ? `${monthName(strongest.month)} was your strongest month of ${year}.` : 'No months have been walked yet.',
        ...supporting,
      ],
    }),
    render: () => (
      <>
        <h3 class="yir-title">{title}</h3>
        {hasData && strongest ? (
          <>
            <div class="yir-big-stat">
              {formatKm(strongest.km)}
              <span class="yir-stat-caption"> km</span>
            </div>
            <div class="yir-stat-caption">Your strongest month of {year}</div>
          </>
        ) : null}

        <div class="yir-month-bars" aria-hidden="true">
          {monthly.map((item) => {
            const height = maxKm > 0 ? Math.max(item.km > 0 ? 4 : 0, Math.round((item.km / maxKm) * 100)) : 4;
            const peak = strongest !== null && strongest.month === item.month;
            return (
              <div
                key={item.month}
                class={`yir-month-bar${peak ? ' yir-month-bar--peak' : ''}`}
                style={{ height: `${height}%` }}
              />
            );
          })}
        </div>
        <div class="yir-month-labels" aria-hidden="true">
          {monthly.map((item) => <span key={item.month}>{monthName(item.month).slice(0, 1)}</span>)}
        </div>

        <div class="yir-rule" />
        <p class="yir-body">{supporting[supporting.length - 1]}</p>
        {hasData && strongest && (
          <div class="yir-footer">
            <span>Strongest · {monthName(strongest.month)}</span>
            <span>{singleMonth || !quietest ? 'One month, one road' : `Quietest · ${monthName(quietest.month)}`}</span>
          </div>
        )}
      </>
    ),
  };
}

function buildRhythm(data: YearInReviewResponse): CardWithoutEyebrow {
  const { journey, year } = data;
  const hasData = journey.activeDays > 0;
  const streakLine = journey.bestStreakStart && journey.bestStreakEnd
    ? journey.bestStreakStart === journey.bestStreakEnd
      ? `Your longest streak was a single day on ${formatDate(journey.bestStreakStart)}.`
      : `Your longest streak began on ${formatDate(journey.bestStreakStart)} and ended on ${formatDate(journey.bestStreakEnd)}.`
    : 'Your longest streak is still ahead of you.';

  return {
    id: 'rhythm',
    title: 'Rhythm',
    theme: 'dark',
    share: shareDescriptor({
      id: 'rhythm',
      title: 'Rhythm',
      theme: 'dark',
      year,
      hero: String(journey.activeDays),
      heroUnit: 'days on the road',
      supporting: [
        `You averaged ${formatKm(journey.averageKmPerActiveDay)} km on every active day.`,
        streakLine,
      ],
      visual: {
        kind: 'stats',
        items: [
          { value: String(journey.activeDays), label: 'Days on the road' },
          { value: String(journey.bestStreak), label: 'Best streak' },
          { value: formatKm(journey.averageKmPerActiveDay), label: 'Average day · km' },
          { value: formatDate(journey.firstWalkDate) || '—', label: 'First step' },
        ],
      },
    }),
    render: () => (
      <>
        <h3 class="yir-title">{hasData ? `${journey.activeDays} days on the road` : 'No days on the road yet.'}</h3>
        <div class="yir-hero yir-count">
          {journey.activeDays}
          <span class="yir-hero-unit"> days</span>
        </div>
        <p class="yir-body">
          {hasData
            ? `You averaged ${formatKm(journey.averageKmPerActiveDay)} km on every active day.`
            : 'Your first step will set the rhythm.'}
        </p>
        <div class="yir-stat-grid">
          <div class="yir-stat">
            <div class="yir-stat-value yir-gold-text">{journey.bestStreak}</div>
            <div class="yir-stat-label">Best streak</div>
          </div>
          <div class="yir-stat">
            <div class="yir-stat-value yir-gold-text">{formatKm(journey.averageKmPerActiveDay)}</div>
            <div class="yir-stat-label">Average day · km</div>
          </div>
          <div class="yir-stat">
            <div class="yir-stat-value yir-stat-value--date">{formatShortDate(journey.firstWalkDate) || '—'}</div>
            <div class="yir-stat-label">First step</div>
          </div>
          <div class="yir-stat">
            <div class="yir-stat-value yir-stat-value--date">{formatShortDate(journey.lastWalkDate) || '—'}</div>
            <div class="yir-stat-label">Last step</div>
          </div>
        </div>
        <div class="yir-rule" />
        <p class="yir-body">{streakLine}</p>
        <div class="yir-footer">
          <span>Every step counts</span>
          <span>{year}</span>
        </div>
      </>
    ),
  };
}

function buildBigDay(data: YearInReviewResponse): CardWithoutEyebrow {
  const { journey, year } = data;
  const longest = journey.longestWalk;
  const lastMilestone = longest && longest.milestones.length > 0
    ? longest.milestones[longest.milestones.length - 1]
    : null;
  const art = milestoneArt(lastMilestone?.imageId ?? null);

  return {
    id: 'big-day',
    title: 'The Big Day',
    theme: 'parchment',
    share: shareDescriptor({
      id: 'big-day',
      title: 'The Big Day',
      theme: 'parchment',
      year,
      hero: longest ? formatKm(longest.km) : '—',
      heroUnit: longest ? 'km' : undefined,
      supporting: longest
        ? [
            `${formatDate(longest.date, true)} was your longest day of the year.`,
            lastMilestone ? `It carried you past ${lastMilestone.title}.` : 'No milestone fell on that day.',
          ]
        : ['No single day stands out yet.'],
      visual: art ? { kind: 'image', src: art, label: lastMilestone?.title } : undefined,
    }),
    render: () => (
      <>
        {longest ? (
          <>
            <div class="yir-date-line">{formatDate(longest.date, true)}</div>
            <div class="yir-hero yir-red-text yir-count">
              {formatKm(longest.km)}
              <span class="yir-hero-unit"> km</span>
            </div>
            <p class="yir-body">
              Your longest day of the year.
              {lastMilestone ? ` It carried you past ${lastMilestone.title}.` : ''}
            </p>
            {lastMilestone && (
              <CardArt
                src={art}
                label={lastMilestone.title}
                alt={lastMilestone.title}
                variant="parchment"
                className="yir-art--feature"
              />
            )}
            <div class="yir-rule" />
            <p class="yir-body">Not every day is a chapter. Some are a whole page.</p>
            <div class="yir-footer">
              <span>One for the Red Book</span>
              <span>{year}</span>
            </div>
          </>
        ) : (
          <>
            <h3 class="yir-title">The year has no big day yet.</h3>
            <p class="yir-body">No single day stands out yet. The next one could be yours.</p>
            <div class="yir-footer">
              <span>One for the Red Book</span>
              <span>{year}</span>
            </div>
          </>
        )}
      </>
    ),
  };
}

function buildYearInArt(data: YearInReviewResponse, images: YearInArtImage[]): CardWithoutEyebrow {
  const { year } = data;
  const gridClass = images.length <= 5 ? 'yir-art-grid yir-art-grid--2x2' : 'yir-art-grid';
  const majorFirstSupporting = [`${images.length} paintings from the road this year.`];

  return {
    id: 'year-in-art',
    title: 'The Year in Art',
    theme: 'dark',
    share: shareDescriptor({
      id: 'year-in-art',
      title: 'The Year in Art',
      theme: 'dark',
      year,
      supporting: majorFirstSupporting,
      visual: {
        kind: 'grid',
        images: images.map((image) => ({ src: image.src, label: image.label })),
      },
    }),
    render: () => (
      <>
        <h3 class="yir-title">Places you passed.</h3>
        <p class="yir-body">{images.length} paintings from the road this year.</p>
        <div class={gridClass}>
          {images.map((image) => (
            <CardArt
              key={image.imageId}
              src={image.src}
              label={image.label}
              alt={image.label}
            />
          ))}
        </div>
        <div class="yir-footer">
          <span>The Year in Art</span>
          <span>{images.length} of {data.treasures.milestones.total}</span>
        </div>
      </>
    ),
  };
}

function buildTreasures(data: YearInReviewResponse): CardWithoutEyebrow {
  const { treasures, trials, year } = data;
  const hasTrials = trials.encountersCompleted > 0
    || trials.campaignsJoined > 0
    || trials.campaignsCompleted > 0;
  const hasTreasures = treasures.badges.total > 0
    || treasures.milestones.total > 0
    || hasTrials;
  const trialParts: string[] = [];
  if (trials.encountersCompleted > 0) {
    const label = trials.encountersCompleted === 1 ? 'encounter' : 'encounters';
    trialParts.push(`${trials.encountersCompleted} ${label} completed`);
  }
  if (trials.campaignsCompleted > 0) {
    const label = trials.campaignsCompleted === 1 ? 'campaign' : 'campaigns';
    trialParts.push(`${trials.campaignsCompleted} ${label} completed`);
  } else if (trials.campaignsJoined > 0) {
    const label = trials.campaignsJoined === 1 ? 'campaign' : 'campaigns';
    trialParts.push(`${trials.campaignsJoined} ${label} joined`);
  }
  const trialsTouched = trials.encountersCompleted + trials.campaignsJoined;

  const badgeNames = treasures.badges.items.slice(0, 3).map((badge) => badge.name);

  return {
    id: 'treasures',
    title: 'Treasures',
    theme: 'dark',
    share: shareDescriptor({
      id: 'treasures',
      title: 'Treasures',
      theme: 'dark',
      year,
      hero: hasTreasures ? String(treasures.badges.total) : undefined,
      heroUnit: hasTreasures ? 'badges' : undefined,
      supporting: hasTreasures
        ? [
            `${treasures.milestones.total} milestones reached.`,
            ...(hasTrials ? [trialParts.join(' · ')] : []),
            ...(badgeNames.length > 0 ? [`Badges: ${badgeNames.join(', ')}`] : []),
          ]
        : ['A quiet year in the margins. Your next treasure is still ahead.'],
      visual: hasTreasures
        ? {
            kind: 'stats',
            items: [
              { value: String(treasures.badges.total), label: 'Badges' },
              { value: String(treasures.milestones.total), label: 'Milestones' },
              { value: hasTrials ? String(trialsTouched) : '—', label: 'Trials' },
            ],
          }
        : undefined,
    }),
    render: () => (
      <>
        <h3 class="yir-title">{hasTreasures ? 'A year of small victories.' : 'A quiet year in the margins.'}</h3>
        <p class="yir-body">
          {hasTreasures ? 'Badges, milestones, and the trials you survived.' : 'Your next treasure is still ahead.'}
        </p>

        {hasTreasures ? (
          <div class="yir-treasure-body">
            {treasures.badges.items.length > 0 && (
              <div class="yir-badge-row">
                {treasures.badges.items.slice(0, 3).map((badge) => {
                  const art = badgeArt(badge.imageSlug);
                  return (
                    <div class="yir-badge" key={badge.slug}>
                      <div class={`yir-badge-disc${badge.rankLabel ? ` yir-badge-disc--${badge.rankLabel.toLowerCase()}` : ''}`}>
                        {art ? <ArtImage src={art} alt="" /> : badge.name.slice(0, 1)}
                      </div>
                      <span>{badge.name}</span>
                    </div>
                  );
                })}
              </div>
            )}

            <div class="yir-stat-grid yir-stat-grid--three">
              <div class="yir-stat">
                <div class="yir-stat-value yir-gold-text">{treasures.badges.total}</div>
                <div class="yir-stat-label">Badges</div>
              </div>
              <div class="yir-stat">
                <div class="yir-stat-value yir-gold-text">{treasures.milestones.total}</div>
                <div class="yir-stat-label">Milestones</div>
              </div>
              <div class="yir-stat">
                <div class="yir-stat-value yir-gold-text">
                  {hasTrials ? trialsTouched : '—'}
                </div>
                <div class="yir-stat-label">Trials</div>
              </div>
            </div>
            {hasTrials && (
              <div class="yir-trials-line">
                {trialParts.join(' · ')}
              </div>
            )}
          </div>
        ) : (
          <div class="yir-card-fill">
            <p class="yir-body">Every treasure begins with a single step.</p>
          </div>
        )}

        <div class="yir-card-tail">
          {hasTreasures && (
            <p class="yir-treasure-note">Every badge a memory. Every milestone a step.</p>
          )}
          <div class="yir-footer">
            <span>Treasures of {year}</span>
            <span>{year}</span>
          </div>
        </div>
      </>
    ),
  };
}

function fellowshipTotals(fellowships: FellowshipSummary[]) {
  const totalKm = fellowships.reduce((sum, fellowship) => sum + fellowship.yearKm, 0);
  const userKm = fellowships.reduce((sum, fellowship) => sum + fellowship.userKm, 0);
  const contributionPct = totalKm > 0 ? Math.round((userKm / totalKm) * 100) : 0;
  return { totalKm, userKm, contributionPct };
}

function buildFellowship(data: YearInReviewResponse): CardWithoutEyebrow {
  const { fellowships, year } = data;
  const { totalKm, contributionPct } = fellowshipTotals(fellowships);
  const names = fellowships.map((fellowship) => fellowship.name).join(' · ');

  return {
    id: 'fellowship',
    title: 'Fellowship',
    theme: 'parchment',
    share: shareDescriptor({
      id: 'fellowship',
      title: 'Fellowship',
      theme: 'parchment',
      year,
      hero: formatKm(totalKm),
      heroUnit: 'km',
      supporting: [
        `${names} walked ${formatKm(totalKm)} km together.`,
        `You carried ${contributionPct}% of the company's distance this year.`,
      ],
      visual: {
        kind: 'stats',
        items: [
          { value: formatKm(totalKm), label: 'Walked together · km' },
          { value: `${contributionPct}%`, label: 'Your share' },
          { value: String(fellowships.length), label: fellowships.length === 1 ? 'Fellowship' : 'Fellowships' },
        ],
      },
    }),
    render: () => (
      <>
        <h3 class="yir-title">The road is easier shared.</h3>
        <div class="yir-party-name">{names}</div>
        <div class="yir-contribution">
          <span class="yir-contribution-value">{formatKm(totalKm)}</span>
          <span class="yir-contribution-label">km walked together</span>
        </div>
        <div class="yir-contribution-bar">
          <span style={{ width: `${contributionPct}%` }} />
        </div>
        <div class="yir-contribution-caption">{contributionPct}% of the company's distance</div>
        <p class="yir-body">
          You carried {contributionPct}% of the company's distance this year. The road remembers the ones who shared it.
        </p>
        <div class="yir-rule" />
        <div class="yir-card-fill">
          <p class="yir-body">One company, one road, one year.</p>
        </div>
        <div class="yir-footer">
          <span>{fellowships.length} {fellowships.length === 1 ? 'fellowship' : 'fellowships'}</span>
          <span>{contributionPct}% of the company</span>
        </div>
      </>
    ),
  };
}

function buildWords(data: YearInReviewResponse): CardWithoutEyebrow {
  const { words, year } = data;
  const count = words?.count ?? 0;
  const excerpt = words?.excerpt ?? null;

  return {
    id: 'words',
    title: 'Words',
    theme: 'parchment',
    share: shareDescriptor({
      id: 'words',
      title: 'Words',
      theme: 'parchment',
      year,
      hero: String(count),
      heroUnit: count === 1 ? 'entry' : 'entries',
      supporting: ['The Red Book remembers what the road forgets.'],
      visual: excerpt
        ? { kind: 'quote', body: excerpt.body, source: `Journal · ${excerpt.goalTitle}` }
        : undefined,
    }),
    render: () => (
      <>
        <h3 class="yir-title">
          You left {count} {count === 1 ? 'entry' : 'entries'} in the margins.
        </h3>
        {excerpt ? (
          <div class="yir-card-fill">
            <div class="yir-quote">“{excerpt.body}”</div>
            <div class="yir-quote-source">Journal · {excerpt.goalTitle}</div>
          </div>
        ) : (
          <div class="yir-card-fill">
            <p class="yir-body">The Red Book remembers what the road forgets.</p>
          </div>
        )}
        {excerpt && <div class="yir-rule" />}
        {excerpt && <p class="yir-body">The Red Book remembers what the road forgets.</p>}
        <div class="yir-footer">
          <span>Words · {count}</span>
          <span>{year}</span>
        </div>
      </>
    ),
  };
}

function buildSong(data: YearInReviewResponse): CardWithoutEyebrow | null {
  const { song, year } = data;
  if (!song) return null;
  const plain = songPlainText(song.body);
  const attribution = song.authorAttribution ?? song.goalTitle;

  return {
    id: 'song',
    title: 'A Song for the Road',
    theme: 'parchment',
    share: shareDescriptor({
      id: 'song',
      title: song.title,
      theme: 'parchment',
      year,
      supporting: [`${attribution} · ${song.goalTitle}`],
      visual: { kind: 'quote', body: plain, source: attribution },
    }),
    render: () => (
      <>
        <h3 class="yir-title">{song.title}</h3>
        <div class="yir-card-fill">
          <div class="yir-quote" dangerouslySetInnerHTML={{ __html: sanitizeSongBody(song.body) }} />
          <div class="yir-quote-source">{attribution}</div>
        </div>
        <div class="yir-rule" />
        <p class="yir-body">A verse from a road you walked this year.</p>
        <div class="yir-footer">
          <span>{song.goalTitle}</span>
          <span>{year}</span>
        </div>
      </>
    ),
  };
}

function buildCommunity(data: YearInReviewResponse): CardWithoutEyebrow {
  const { community, year } = data;
  if (!community) {
    // Callers only build this card when community is present; the guard keeps
    // the null contract obvious to TypeScript.
    throw new Error('Community card requires aggregate data');
  }

  const roads = Math.round(community.totalKm / MOUNT_DOOM_ROUTE_KM);
  const distance = compactDistance(community.totalKm);

  return {
    id: 'community',
    title: 'Community',
    theme: 'dark',
    share: shareDescriptor({
      id: 'community',
      title: 'Community',
      theme: 'dark',
      year,
      hero: distance,
      heroUnit: 'kilometres',
      supporting: [
        `${community.walkers.toLocaleString('en-US')} walkers. ${roads} roads to Mordor.`,
        ...(community.percentile !== null
          ? [`You walked farther than ${community.percentile}% of them.`]
          : []),
      ],
      visual: {
        kind: 'stats',
        items: [
          { value: distance, label: 'Community km' },
          { value: community.walkers.toLocaleString('en-US'), label: 'Walkers' },
          { value: String(roads), label: 'Roads to Mordor' },
        ],
      },
    }),
    render: () => (
      <>
        <h3 class="yir-title">Together, we covered {distance} km.</h3>
        <div class="yir-community" role="img" aria-label={`${distance} community kilometres`}>
          <span class="yir-community-ring yir-community-ring--one" aria-hidden="true" />
          <span class="yir-community-ring yir-community-ring--two" aria-hidden="true" />
          <span class="yir-community-ring yir-community-ring--three" aria-hidden="true" />
          <span class="yir-community-dot" aria-hidden="true" />
          <span class="yir-community-dot" aria-hidden="true" />
          <span class="yir-community-dot" aria-hidden="true" />
          <span class="yir-community-dot" aria-hidden="true" />
          <span class="yir-community-dot" aria-hidden="true" />
          <div class="yir-community-center">
            {distance}
            <small>kilometres</small>
          </div>
        </div>
        <p class="yir-body">
          {community.walkers.toLocaleString('en-US')} walkers. {roads} roads to Mordor.
        </p>
        {community.percentile !== null && (
          <div class="yir-percentile">You walked farther than {community.percentile}% of them</div>
        )}
        <div class="yir-rule" />
        <p class="yir-body">Every one of those steps was yours too.</p>
        <div class="yir-footer">
          <span>The Fellowship of Walkers</span>
          <span>{year}</span>
        </div>
      </>
    ),
  };
}

function buildRoadAhead(data: YearInReviewResponse): CardWithoutEyebrow {
  const { route, year } = data;
  const goalLess = route.routeLengthKm <= 0;
  const finishedRoute = !goalLess && route.nextGoal === null;
  const nextGoal = route.nextGoal;
  const walker = publicImage(LONE_WALKER);

  const title = goalLess
    ? 'The road ahead is unwritten.'
    : 'The road goes ever on.';

  const supporting = goalLess
    ? ['This storyline has no next milestone yet. The page is yours to fill.']
    : nextGoal
      ? [`${nextGoal.title} waits ${formatKm(nextGoal.kmToGo)} km ahead.`]
      : ['You have walked the whole road. The page is yours to fill.'];

  return {
    id: 'road-ahead',
    title: 'The Road Ahead',
    theme: 'dark',
    share: shareDescriptor({
      id: 'road-ahead',
      title: 'The Road Ahead',
      theme: 'dark',
      year,
      hero: nextGoal ? formatKm(nextGoal.kmToGo) : '—',
      heroUnit: nextGoal ? 'km to go' : undefined,
      supporting,
      visual: { kind: 'image', src: walker },
    }),
    render: () => (
      <>
        <h3 class="yir-title">{title}</h3>
        <div class="yir-sunrise" role="img" aria-label="A lone walker on the road at sunrise">
          <ArtImage src={walker} alt="" />
        </div>
        {!goalLess && (
          <div class="yir-next-goal">
            {finishedRoute ? 'You have walked the whole road.' : nextGoal?.title}
          </div>
        )}
        {nextGoal && (
          <div class="yir-km-to-go">
            <span class="yir-km-value">{formatKm(nextGoal.kmToGo)}</span>
            <span class="yir-km-label">km to go</span>
          </div>
        )}
        <p class="yir-body">
          {goalLess
            ? 'This storyline has no next milestone yet. The page is yours to fill.'
            : finishedRoute
              ? 'The road goes ever on. Here is to the next chapter.'
              : 'Your next milestone waits just beyond the riverbank.'}
        </p>
        <div class="yir-rule" />
        <p class="yir-body">Return to the journey and keep walking.</p>
        <a class="yir-state-cta" href="/journey">Return to the journey</a>
        <div class="yir-footer">
          <span>Keep walking</span>
          <span>{year}</span>
        </div>
      </>
    ),
  };
}

// ── Public builders ───────────────────────────────────────────────────────

export function buildYearInReviewTitle(data: YearInReviewResponse): YearInReviewTitlePage {
  const { year, user } = data;
  return {
    id: 'title',
    title: 'The Red Book',
    eyebrow: 'The Red Book of Westmarch',
    theme: 'parchment',
    share: shareDescriptor({
      id: 'title',
      title: 'The Red Book',
      theme: 'parchment',
      year,
      hero: `Chapter ${year}`,
      supporting: [`Being an account of the road walked by ${user.username}.`],
      visual: { kind: 'cover', src: publicImage(RED_BOOK_COVER_SHARE) },
    }),
    render: (onAdvance) => (
      <>
        <h2 class="yir-page-title">The Red Book</h2>
        <div class="yir-stat-caption">Chapter {year}</div>
        <CardArt
          src={publicImage(RED_BOOK_COVER)}
          alt={`The Red Book, Chapter ${year}`}
          variant="parchment"
          className="yir-cover"
        />
        <p class="yir-body">
          Being an account of the road walked by <strong>{user.username}</strong>.
        </p>
        <div class="yir-rule" />
        <p class="yir-stat-caption">Tap to open</p>
        <button
          type="button"
          class="yir-title-seal"
          aria-label={`Open Chapter ${year}`}
          onClick={onAdvance}
        >
          <ArtImage src={publicImage(WAX_SEAL)} alt="" />
        </button>
      </>
    ),
  };
}

export function buildYearInReviewCards(data: YearInReviewResponse): YearInReviewCard[] {
  const artImages = selectYearInArtImages(data.treasures.milestones.items, {
    startKm: data.route.startKm,
    endKm: data.route.endKm,
  });
  const builders: CardWithoutEyebrow[] = [
    buildWhereBegan(data),
    buildRoad(data),
    buildShape(data),
    buildRhythm(data),
    buildBigDay(data),
  ];

  if (artImages.length >= 4) {
    builders.push(buildYearInArt(data, artImages));
  }

  builders.push(buildTreasures(data));

  if (data.fellowships.length > 0) {
    builders.push(buildFellowship(data));
  }

  if (data.words !== null && data.words.count > 0) {
    builders.push(buildWords(data));
  }

  const song = buildSong(data);
  if (song) builders.push(song);

  if (data.community !== null) {
    builders.push(buildCommunity(data));
  }

  builders.push(buildRoadAhead(data));

  return builders.map((card, index) => ({
    ...card,
    eyebrow: `${ROMAN[index] ?? String(index + 1)} · ${card.title}`,
  }));
}

/** The full page list: cover first, story cards after. */
export function buildYearInReviewPages(data: YearInReviewResponse): YearInReviewPage[] {
  return [buildYearInReviewTitle(data), ...buildYearInReviewCards(data)];
}
