/**
 * Client-side data access for the Red Book (year-in-review) experience.
 *
 * The response mirrors the API contract in design D3. The client resolves the
 * seasonal review year, loads one year's data with the shared auth headers,
 * and exposes a small loading → loaded | empty | error state machine with a
 * retry. Optional sections can be null; that is normal, not an error.
 */
import { getAuthHeaders } from './auth';

export const YEAR_IN_REVIEW_MIN_YEAR = 2000;
export const YEAR_IN_REVIEW_MAX_YEAR = 2100;
export const YEAR_IN_REVIEW_ENDPOINT = '/api/year-in-review';

// ── Response contract (design D3) ──────────────────────────────────────────

export interface MilestoneSummary {
  id: number;
  title: string;
  distance: number;
  special: string | null;
  imageId: string | null;
  isMajor: boolean;
}

export interface GoalSummary {
  id: number;
  title: string;
  distance: number;
  imageId: string | null;
}

export interface JourneySummary {
  totalKm: number;
  activeDays: number;
  averageKmPerActiveDay: number;
  bestStreak: number;
  bestStreakStart: string | null;
  bestStreakEnd: string | null;
  longestWalk: {
    date: string;
    km: number;
    endKm: number;
    milestones: MilestoneSummary[];
  } | null;
  firstWalkDate: string | null;
  lastWalkDate: string | null;
  monthly: { month: number; km: number; activeDays: number }[];
  strongestMonth: { month: number; km: number } | null;
  weakestMonth: { month: number; km: number } | null;
}

export interface RouteSummary {
  storyline: { slug: string; title: string; pathKey: string };
  startKm: number;
  endKm: number;
  routeLengthKm: number;
  percent: number;
  mountDoomKm: number | null;
  mountDoomPercent: number | null;
  homePercent: number | null;
  startGoal: GoalSummary | null;
  endGoal: GoalSummary | null;
  nextGoal: (GoalSummary & { kmToGo: number }) | null;
}

export interface BadgeSummary {
  slug: string;
  name: string;
  imageSlug: string | null;
  rankLabel: string | null;
  count: number;
}

export interface TreasureSummary {
  milestones: { total: number; items: MilestoneSummary[] };
  badges: { total: number; items: BadgeSummary[] };
}

export interface FellowshipSummary {
  id: number;
  name: string;
  yearKm: number;
  userKm: number;
  contributionPct: number;
}

export interface WordsSummary {
  count: number;
  excerpt: { goalTitle: string; body: string } | null;
}

export interface SongSummary {
  contentId: number;
  title: string;
  body: string;
  authorAttribution: string | null;
  goalTitle: string;
}

export interface TrialsSummary {
  encountersCompleted: number;
  campaignsJoined: number;
  campaignsCompleted: number;
}

export interface CommunitySummary {
  totalKm: number;
  walkers: number;
  percentile: number | null;
}

export interface YearInReviewResponse {
  year: number;
  user: { username: string; joinedAt: string | null };
  journey: JourneySummary;
  route: RouteSummary;
  treasures: TreasureSummary;
  fellowships: FellowshipSummary[];
  words: WordsSummary | null;
  song: SongSummary | null;
  trials: TrialsSummary;
  community: CommunitySummary | null;
}

// ── Year resolution (design D2) ────────────────────────────────────────────

/**
 * Resolve the review year from an optional `?year=YYYY` search string.
 *
 * A valid explicit year (four digits, 2000–2100) wins. Anything else falls
 * back to the current UTC year, or the completed previous year in January so
 * the New Year's Day experience is not an empty page.
 */
export function resolveYear(
  search: string = typeof window === 'undefined' ? '' : window.location.search,
  now: Date = new Date(),
): number {
  const params = new URLSearchParams(search.startsWith('?') ? search : search ? `?${search}` : '');
  const raw = params.get('year');
  if (raw !== null && /^\d{4}$/.test(raw)) {
    const year = Number(raw);
    if (year >= YEAR_IN_REVIEW_MIN_YEAR && year <= YEAR_IN_REVIEW_MAX_YEAR) {
      return year;
    }
  }

  const currentYear = now.getUTCFullYear();
  return now.getUTCMonth() === 0 ? currentYear - 1 : currentYear;
}

// ── Season (design D2/D12) ─────────────────────────────────────────────────

/** December and January are the seasonal window; February–November are not. */
export function isYearInReviewSeason(now: Date = new Date()): boolean {
  const month = now.getUTCMonth();
  return month === 11 || month === 0;
}

/**
 * The year the season is about: December points at the ending year, January at
 * the completed previous year. This is exactly the experience's fallback year,
 * so the banner, the drawer entry, and the experience agree on one rule.
 */
export function resolveSeasonYear(now: Date = new Date()): number {
  return resolveYear('', now);
}

// ── Loading ────────────────────────────────────────────────────────────────

export type YearInReviewErrorKind = 'unauthorized' | 'network' | 'http' | 'invalid';

export class YearInReviewRequestError extends Error {
  readonly kind: YearInReviewErrorKind;
  readonly status: number | null;

  constructor(kind: YearInReviewErrorKind, message: string, status: number | null = null) {
    super(message);
    this.name = 'YearInReviewRequestError';
    this.kind = kind;
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function hasNumberFields(value: Record<string, unknown>, fields: string[]): boolean {
  return fields.every((field) => typeof value[field] === 'number');
}

function isJourneySummary(value: unknown): boolean {
  return isRecord(value)
    && hasNumberFields(value, ['totalKm', 'activeDays', 'averageKmPerActiveDay', 'bestStreak'])
    && Array.isArray(value.monthly);
}

function isGoalLike(value: unknown): boolean {
  return value === null || (isRecord(value) && typeof value.title === 'string');
}

function isNullableNumber(value: unknown): boolean {
  return value === null || typeof value === 'number';
}

function isRouteSummary(value: unknown): boolean {
  return isRecord(value)
    && isRecord(value.storyline)
    && typeof value.storyline.slug === 'string'
    && typeof value.storyline.pathKey === 'string'
    && hasNumberFields(value, ['startKm', 'endKm', 'routeLengthKm', 'percent'])
    // Phase percentages are nullable but must be present: the cards and the
    // summary format them, and an absent key is not the same as a null phase.
    && isNullableNumber(value.mountDoomPercent)
    && isNullableNumber(value.homePercent)
    && isGoalLike(value.startGoal)
    && isGoalLike(value.endGoal)
    && isGoalLike(value.nextGoal);
}

function isTreasureSummary(value: unknown): boolean {
  return isRecord(value)
    && isRecord(value.milestones)
    && typeof value.milestones.total === 'number'
    && Array.isArray(value.milestones.items)
    && isRecord(value.badges)
    && typeof value.badges.total === 'number'
    && Array.isArray(value.badges.items);
}

function isTrialsSummary(value: unknown): boolean {
  return isRecord(value)
    && hasNumberFields(value, ['encountersCompleted', 'campaignsJoined', 'campaignsCompleted']);
}

/** The card builders read these fields unconditionally; a missing one blanks the island. */
function isYearInReviewResponse(data: unknown): data is YearInReviewResponse {
  if (!isRecord(data) || typeof data.year !== 'number') return false;
  if (!isRecord(data.user) || typeof data.user.username !== 'string') return false;
  return isJourneySummary(data.journey)
    && isRouteSummary(data.route)
    && isTreasureSummary(data.treasures)
    && Array.isArray(data.fellowships)
    && isTrialsSummary(data.trials);
}

/** Load one year's Red Book data. Throws a typed error on any failure. */
export async function fetchYearInReview(
  year: number,
  fetchImpl: typeof fetch = fetch,
): Promise<YearInReviewResponse> {
  let response: Response;
  try {
    response = await fetchImpl(`${YEAR_IN_REVIEW_ENDPOINT}?year=${year}`, {
      headers: getAuthHeaders(),
    });
  } catch {
    throw new YearInReviewRequestError(
      'network',
      'Could not reach the server. Check your connection and try again.',
    );
  }

  if (response.status === 401) {
    throw new YearInReviewRequestError(
      'unauthorized',
      'Your session has expired. Sign in again to open the Red Book.',
      401,
    );
  }

  if (!response.ok) {
    throw new YearInReviewRequestError(
      'http',
      'The Red Book could not be opened. Try again in a moment.',
      response.status,
    );
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new YearInReviewRequestError('invalid', 'The Red Book returned an unreadable page.');
  }

  if (!isYearInReviewResponse(data)) {
    throw new YearInReviewRequestError('invalid', 'The Red Book returned an unreadable page.');
  }

  return data;
}

/** Empty means a successful load with no active days and no distance. */
export function isEmptyYear(data: YearInReviewResponse): boolean {
  return data.journey.totalKm <= 0 || data.journey.activeDays <= 0;
}

// ── State machine ──────────────────────────────────────────────────────────

export type YearInReviewStatus = 'idle' | 'loading' | 'loaded' | 'empty' | 'error';

export interface YearInReviewState {
  status: YearInReviewStatus;
  year: number;
  data: YearInReviewResponse | null;
  error: YearInReviewRequestError | null;
  attempts: number;
}

export type YearInReviewListener = (state: YearInReviewState) => void;

export interface YearInReviewController {
  subscribe(listener: YearInReviewListener): () => void;
  load(): Promise<YearInReviewState>;
  retry(): Promise<YearInReviewState>;
}

export function initialYearInReviewState(year: number): YearInReviewState {
  return { status: 'idle', year, data: null, error: null, attempts: 0 };
}

/**
 * Controller for the island. Every load clears stale data, so an error can
 * never render last attempt's statistics. Retry is just another load.
 */
export function createYearInReviewController(
  year: number,
  fetchImpl: typeof fetch = fetch,
): YearInReviewController {
  let state = initialYearInReviewState(year);
  const listeners = new Set<YearInReviewListener>();

  function setState(next: YearInReviewState): YearInReviewState {
    state = next;
    for (const listener of listeners) listener(state);
    return state;
  }

  async function load(): Promise<YearInReviewState> {
    setState({
      status: 'loading',
      year,
      data: null,
      error: null,
      attempts: state.attempts + 1,
    });

    try {
      const data = await fetchYearInReview(year, fetchImpl);
      return setState({
        status: isEmptyYear(data) ? 'empty' : 'loaded',
        year,
        data,
        error: null,
        attempts: state.attempts,
      });
    } catch (error: unknown) {
      const requestError = error instanceof YearInReviewRequestError
        ? error
        : new YearInReviewRequestError('network', 'The Red Book could not be opened.');
      return setState({
        status: 'error',
        year,
        data: null,
        error: requestError,
        attempts: state.attempts,
      });
    }
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      listener(state);
      return () => listeners.delete(listener);
    },
    load,
    retry: load,
  };
}
