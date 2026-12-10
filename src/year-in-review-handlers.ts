// Year-in-review API handler.
//
// One authenticated endpoint (`GET /api/year-in-review?year=YYYY`) returns the
// storyline-aware, year-scoped data behind the Red Book experience. Required
// journey data (identity, progress, storyline, goals) fails the response;
// badges, fellowships, words, the song, trials, milestones' badge thresholds,
// and the community aggregate are optional and degrade independently.
import { validateSession } from './auth-handlers';
import { parseBadgeMetadataObject, resolveBadgePresentation } from './badge-presentation';
import type { DbClient } from './db';
import {
  applyStorylineOffset,
  listStorylineGoals,
  resolveUserStoryline,
  roundDistance,
  type Storyline,
  type StorylineGoal,
} from './storyline-utils';
import { YEAR_IN_REVIEW_VERSES, type YearInReviewVerse } from './year-in-review-quotes';
import { createErrorResponse, createSuccessResponse } from './validators';

export const YEAR_IN_REVIEW_MIN_YEAR = 2000;
export const YEAR_IN_REVIEW_MAX_YEAR = 2100;

const DAY_MS = 86_400_000;
const MILESTONE_THRESHOLD_TOLERANCE_KM = 0.5;
const WORDS_EXCERPT_LENGTH = 280;
const SONG_EXCERPT_LENGTH = 600;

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
  /**
   * `goal_content.id` when an authored poetry body supplies the song;
   * otherwise the code-owned verse id from `YEAR_IN_REVIEW_VERSES`.
   */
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

// ── Small helpers ──────────────────────────────────────────────────────────

function formatDateUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function round1(value: number): number {
  return Number(value.toFixed(1));
}

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, value));
}

function toIsoUtc(value: string): string {
  const trimmed = value.trim();
  const hasExplicitZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const isoish = trimmed.includes('T') ? trimmed : trimmed.replace(' ', 'T');
  const normalized = hasExplicitZone ? isoish : `${isoish}Z`;
  return new Date(normalized).toISOString();
}

/** Small stable string hash (FNV-1a, 32-bit) for deterministic verse choice. */
function hashYearInReviewKey(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Trim an excerpt to at most `max` characters, cutting on a word boundary when
 * one is reasonably close to the limit. Truncated text ends with an ellipsis;
 * the returned string never exceeds `max`.
 */
function trimExcerpt(text: string, max: number): string {
  if (text.length <= max) return text;
  const candidate = text.slice(0, Math.max(1, max - 1));
  const boundary = candidate.lastIndexOf(' ');
  const body = boundary > max * 0.6 ? candidate.slice(0, boundary) : candidate;
  return `${body.trimEnd()}…`;
}

/**
 * Resolve the default review year: the current UTC year, except in January,
 * when the completed previous year is shown.
 */
export function resolveDefaultYear(now: Date = new Date()): number {
  const year = now.getUTCFullYear();
  return now.getUTCMonth() === 0 ? year - 1 : year;
}

/**
 * Validate an explicit `year` query value. Returns `null` for anything that is
 * not exactly four digits between 2000 and 2100 inclusive.
 */
export function parseRequestedYear(raw: string | null, now: Date = new Date()): number | null {
  if (raw === null) return resolveDefaultYear(now);
  if (!/^\d{4}$/.test(raw)) return null;
  const year = Number(raw);
  if (year < YEAR_IN_REVIEW_MIN_YEAR || year > YEAR_IN_REVIEW_MAX_YEAR) return null;
  return year;
}

interface ProgressRow {
  date: string;
  distance: number;
}

interface UserRow {
  username: string;
  created_at: string | null;
}

interface BadgeRow {
  slug: string;
  name: string;
  image_slug: string | null;
  metadata: string | null;
  year_count: number;
  last_earned_at: string;
  total_count: number;
}

interface FellowshipRow {
  id: number;
  name: string;
  party_year_km: number | null;
  user_year_km: number | null;
}

interface WordsCountRow {
  count: number;
}

interface WordsExcerptRow {
  body: string;
  goal_title: string;
}

interface AuthoredSongRow {
  id: number;
  body: string;
  author_attribution: string | null;
}

interface TrialsRow {
  encounters_completed: number | null;
  campaigns_joined: number | null;
  campaigns_completed: number | null;
}

interface CommunityAggregateRow {
  total_km: number | null;
  walkers: number | null;
}

interface CommunityPercentileRow {
  walked_further: number | null;
}

interface JourneyThresholdRow {
  metadata: string | null;
}

// ── Year-window statistics ─────────────────────────────────────────────────

interface YearWindow {
  start: string;
  end: string;
}

function resolveYearWindow(year: number, now: Date): YearWindow {
  const currentYear = now.getUTCFullYear();
  const today = formatDateUtc(now);
  const lastDay = `${year}-12-31`;
  // Current and future years stop at today so future-dated walks never count.
  // A completed year always uses the full calendar year.
  const end = year >= currentYear && today < lastDay ? today : lastDay;
  return { start: `${year}-01-01`, end };
}

function computeBestStreak(dates: string[]): {
  bestStreak: number;
  bestStreakStart: string | null;
  bestStreakEnd: string | null;
} {
  if (dates.length === 0) {
    return { bestStreak: 0, bestStreakStart: null, bestStreakEnd: null };
  }

  const unique = [...new Set(dates)].sort();
  let current = 1;
  let currentStart = unique[0];
  let best = 1;
  let bestStart = unique[0];
  let bestEnd = unique[0];

  for (let i = 1; i < unique.length; i += 1) {
    const previous = Date.parse(`${unique[i - 1]}T00:00:00Z`);
    const next = Date.parse(`${unique[i]}T00:00:00Z`);
    if (next - previous === DAY_MS) {
      current += 1;
    } else {
      current = 1;
      currentStart = unique[i];
    }

    if (current > best) {
      best = current;
      bestStart = currentStart;
      bestEnd = unique[i];
    }
  }

  return { bestStreak: best, bestStreakStart: bestStart, bestStreakEnd: bestEnd };
}

interface MonthlyBucket {
  month: number;
  km: number;
  activeDays: number;
}

function buildMonthly(rows: ProgressRow[]): MonthlyBucket[] {
  const buckets: MonthlyBucket[] = Array.from({ length: 12 }, (_, index) => ({
    month: index + 1,
    km: 0,
    activeDays: 0,
  }));

  for (const row of rows) {
    if (row.distance <= 0) continue;
    const month = Number(row.date.slice(5, 7));
    if (month < 1 || month > 12) continue;
    buckets[month - 1].km += row.distance;
    buckets[month - 1].activeDays += 1;
  }

  for (const bucket of buckets) bucket.km = roundDistance(bucket.km);
  return buckets;
}

function pickMonth(
  buckets: MonthlyBucket[],
  mode: 'strongest' | 'weakest',
): { month: number; km: number } | null {
  let selected: MonthlyBucket | null = null;
  for (const bucket of buckets) {
    if (bucket.activeDays === 0) continue;
    if (selected === null) {
      selected = bucket;
      continue;
    }
    if (mode === 'strongest' ? bucket.km > selected.km : bucket.km < selected.km) {
      selected = bucket;
    }
  }
  return selected === null ? null : { month: selected.month, km: selected.km };
}

// ── Storyline-aware route and milestones ───────────────────────────────────

function toGoalSummary(goal: StorylineGoal): GoalSummary {
  return {
    id: goal.id,
    title: goal.title,
    distance: roundDistance(goal.distance),
    imageId: goal.image_id,
  };
}

function isMajorMilestone(goal: StorylineGoal, thresholds: number[] | null): boolean {
  if (goal.special !== null) return true;
  if (!thresholds || thresholds.length === 0) return false;
  return thresholds.some(
    (threshold) => Math.abs(goal.distance - threshold) <= MILESTONE_THRESHOLD_TOLERANCE_KM,
  );
}

function toMilestoneSummary(goal: StorylineGoal, thresholds: number[] | null): MilestoneSummary {
  return {
    id: goal.id,
    title: goal.title,
    distance: roundDistance(goal.distance),
    special: goal.special,
    imageId: goal.image_id,
    isMajor: isMajorMilestone(goal, thresholds),
  };
}

function milestonesInRange(
  goals: StorylineGoal[],
  startKm: number,
  endKm: number,
  thresholds: number[] | null,
): MilestoneSummary[] {
  return goals
    .filter((goal) => goal.distance > startKm && goal.distance <= endKm)
    .map((goal) => toMilestoneSummary(goal, thresholds));
}

function lastGoalAtOrBefore(goals: StorylineGoal[], km: number): StorylineGoal | null {
  let selected: StorylineGoal | null = null;
  for (const goal of goals) {
    if (goal.distance <= km) selected = goal;
  }
  return selected;
}

function firstGoalAfter(goals: StorylineGoal[], km: number): StorylineGoal | null {
  return goals.find((goal) => goal.distance > km) ?? null;
}

// ── Optional sections ──────────────────────────────────────────────────────

async function loadBadges(db: DbClient, userId: number, year: number): Promise<TreasureSummary['badges']> {
  const yearStart = `${year}-01-01`;
  const nextYearStart = `${year + 1}-01-01`;
  const { results } = await db.read.prepare(
    `SELECT ad.slug, ad.name, ad.image_slug, ad.metadata,
            ye.year_count, ye.last_earned_at, ae.total_count
     FROM (
       SELECT achievement_id, COUNT(*) AS year_count, MAX(earned_at) AS last_earned_at
       FROM user_achievement_instances
       WHERE user_id = ? AND earned_at >= ? AND earned_at < ?
       GROUP BY achievement_id
     ) ye
     JOIN achievement_definitions ad ON ad.id = ye.achievement_id
     JOIN (
       SELECT achievement_id, COUNT(*) AS total_count
       FROM user_achievement_instances
       WHERE user_id = ?
       GROUP BY achievement_id
     ) ae ON ae.achievement_id = ye.achievement_id
     ORDER BY ye.last_earned_at DESC, ad.id ASC`,
  ).bind(userId, yearStart, nextYearStart, userId).all<BadgeRow>();

  const items = results.map((row) => ({
    slug: row.slug,
    name: row.name,
    imageSlug: row.image_slug ?? null,
    rankLabel: resolveBadgePresentation(row.metadata, row.total_count).rank_label,
    count: Number(row.year_count),
  }));

  return {
    total: items.reduce((sum, item) => sum + item.count, 0),
    items,
  };
}

async function loadFellowships(
  db: DbClient,
  userId: number,
  window: YearWindow,
): Promise<FellowshipSummary[]> {
  const { results } = await db.read.prepare(
    `SELECT p.id AS id, p.name AS name,
            COALESCE(SUM(ppl.distance), 0) AS party_year_km,
            COALESCE(SUM(CASE WHEN ppl.logged_by_user_id = ? THEN ppl.distance ELSE 0 END), 0) AS user_year_km
     FROM party_members pm
     JOIN parties p ON p.id = pm.party_id
     LEFT JOIN party_progress_log ppl ON ppl.party_id = p.id AND ppl.date >= ? AND ppl.date <= ?
     WHERE pm.user_id = ? AND pm.status = 'active' AND p.dissolved_at IS NULL
     GROUP BY p.id, p.name
     HAVING party_year_km > 0
     ORDER BY party_year_km DESC, p.id ASC`,
  ).bind(userId, window.start, window.end, userId).all<FellowshipRow>();

  return results.map((row) => {
    const yearKm = roundDistance(Number(row.party_year_km ?? 0));
    const userKm = roundDistance(Number(row.user_year_km ?? 0));
    return {
      id: row.id,
      name: row.name,
      yearKm,
      userKm,
      contributionPct: yearKm > 0 ? Math.round((userKm / yearKm) * 100) : 0,
    };
  });
}

async function loadWords(db: DbClient, userId: number, year: number): Promise<WordsSummary> {
  const yearStart = `${year}-01-01`;
  const nextYearStart = `${year + 1}-01-01`;

  const countRow = await db.read.prepare(
    `SELECT COUNT(*) AS count
     FROM milestone_journals
     WHERE user_id = ? AND created_at >= ? AND created_at < ?`,
  ).bind(userId, yearStart, nextYearStart).first<WordsCountRow>();
  const count = Number(countRow?.count ?? 0);

  if (count === 0) {
    return { count: 0, excerpt: null };
  }

  const excerptRow = await db.read.prepare(
    `SELECT mj.body AS body, g.title AS goal_title
     FROM milestone_journals mj
     JOIN goals g ON g.id = mj.goal_id
     WHERE mj.user_id = ? AND mj.created_at >= ? AND mj.created_at < ?
     ORDER BY LENGTH(mj.body) DESC, mj.id ASC
     LIMIT 1`,
  ).bind(userId, yearStart, nextYearStart).first<WordsExcerptRow>();

  if (!excerptRow) {
    return { count, excerpt: null };
  }

  const plainText = excerptRow.body.replace(/\s+/g, ' ').trim();
  return {
    count,
    excerpt: {
      goalTitle: excerptRow.goal_title,
      body: trimExcerpt(plainText, WORDS_EXCERPT_LENGTH),
    },
  };
}

function findVerseGoal(goals: StorylineGoal[], verse: YearInReviewVerse): StorylineGoal | null {
  return goals.find(
    (goal) => goal.title === verse.goalTitle && Math.abs(goal.distance - verse.goalDistance) <= 0.01,
  ) ?? null;
}

async function loadSong(
  db: DbClient,
  userId: number,
  year: number,
  goals: StorylineGoal[],
  startKm: number,
  endKm: number,
): Promise<SongSummary | null> {
  const eligible = YEAR_IN_REVIEW_VERSES.filter((verse) => {
    if (verse.goalDistance <= startKm || verse.goalDistance > endKm) return false;
    return findVerseGoal(goals, verse) !== null;
  });

  if (eligible.length === 0) return null;

  const index = hashYearInReviewKey(`${userId}:${year}`) % eligible.length;
  const verse = eligible[index];
  const goal = findVerseGoal(goals, verse);

  if (!goal) return null;

  let authored: AuthoredSongRow | null = null;
  try {
    authored = await db.read.prepare(
      `SELECT id, body, author_attribution
       FROM goal_content
       WHERE goal_id = ? AND type = 'poetry'
       ORDER BY sort_order ASC, id ASC
       LIMIT 1`,
    ).bind(goal.id).first<AuthoredSongRow>();
  } catch (error: unknown) {
    console.error('Year in review: authored song content query failed:', error);
  }

  return {
    // Authored poetry wins: contentId is the goal_content.id. With no authored
    // body, it falls back to the code-owned verse id (see YearInReviewVerse.id).
    contentId: authored?.id ?? verse.id,
    title: verse.title,
    body: trimExcerpt(authored?.body ?? verse.excerpt, SONG_EXCERPT_LENGTH),
    authorAttribution: authored?.author_attribution ?? verse.attribution,
    goalTitle: verse.goalTitle,
  };
}

async function loadTrials(db: DbClient, userId: number, year: number): Promise<TrialsSummary> {
  const yearStart = `${year}-01-01`;
  const nextYearStart = `${year + 1}-01-01`;
  const row = await db.read.prepare(
    `SELECT
       (SELECT COUNT(*)
          FROM encounter_occurrences
         WHERE user_id = ? AND status = 'completed'
           AND completed_at >= ? AND completed_at < ?) AS encounters_completed,
       (SELECT COUNT(*)
          FROM campaign_participants
         WHERE user_id = ? AND joined_at >= ? AND joined_at < ?) AS campaigns_joined,
       (SELECT COUNT(DISTINCT cp.campaign_id)
          FROM campaign_participants cp
          JOIN campaign_runs cr ON cr.id = cp.run_id
         WHERE cp.user_id = ? AND cr.status = 'completed'
           AND cr.completed_at >= ? AND cr.completed_at < ?) AS campaigns_completed`,
  ).bind(
    userId, yearStart, nextYearStart,
    userId, yearStart, nextYearStart,
    userId, yearStart, nextYearStart,
  ).first<TrialsRow>();

  return {
    encountersCompleted: Number(row?.encounters_completed ?? 0),
    campaignsJoined: Number(row?.campaigns_joined ?? 0),
    campaignsCompleted: Number(row?.campaigns_completed ?? 0),
  };
}

async function loadCommunity(
  db: DbClient,
  userId: number,
  totalKm: number,
  window: YearWindow,
): Promise<CommunitySummary | null> {
  const aggregate = await db.read.prepare(
    `SELECT COALESCE(SUM(distance), 0) AS total_km,
            COUNT(DISTINCT user_id) AS walkers
     FROM progress
     WHERE date >= ? AND date <= ? AND distance > 0 AND user_id IS NOT NULL`,
  ).bind(window.start, window.end).first<CommunityAggregateRow>();

  const walkers = Number(aggregate?.walkers ?? 0);
  if (walkers === 0) return null;

  const communityTotalKm = roundDistance(Number(aggregate?.total_km ?? 0));
  if (communityTotalKm === 0) return null;

  let percentile: number | null = null;
  if (walkers >= 20) {
    try {
      const percentileRow = await db.read.prepare(
        `SELECT COUNT(*) AS walked_further
         FROM (
           SELECT user_id, SUM(distance) AS km
           FROM progress
           WHERE date >= ? AND date <= ? AND distance > 0 AND user_id IS NOT NULL
           GROUP BY user_id
         ) per_user
         WHERE per_user.km < ?`,
      ).bind(window.start, window.end, totalKm).first<CommunityPercentileRow>();
      const walkedFurther = Number(percentileRow?.walked_further ?? 0);
      percentile = Math.round((walkedFurther / walkers) * 100);
    } catch (error: unknown) {
      console.error('Year in review: community percentile query failed:', error);
    }
  }

  return {
    totalKm: communityTotalKm,
    walkers,
    percentile,
  };
}

/**
 * Journey badge threshold distances for the active storyline. `null` means the
 * query failed; callers then fall back to `special !== null` only.
 */
async function loadJourneyThresholds(
  db: DbClient,
  storyline: Storyline,
): Promise<number[]> {
  const { results } = await db.read.prepare(
    `SELECT metadata FROM achievement_definitions WHERE badge_type = 'journey'`,
  ).bind().all<JourneyThresholdRow>();

  const thresholds: number[] = [];
  for (const row of results) {
    const metadata = parseBadgeMetadataObject(row.metadata);
    if (metadata.storyline !== storyline.slug) continue;
    const threshold = metadata.threshold_km;
    if (typeof threshold === 'number' && Number.isFinite(threshold)) {
      thresholds.push(threshold);
    }
  }
  return thresholds;
}

function settle<T>(result: PromiseSettledResult<T>, fallback: T, label: string): T {
  if (result.status === 'fulfilled') return result.value;
  console.error(`Year in review: ${label} section failed:`, result.reason);
  return fallback;
}

// ── Handler ────────────────────────────────────────────────────────────────

/**
 * GET /api/year-in-review?year=YYYY — everything the Red Book experience needs
 * for one calendar year. Required journey data is loaded first; optional
 * sections are settled independently so one failure cannot fail the response.
 */
export async function handleYearInReview(
  request: Request,
  db: DbClient,
  allowTestAuth?: string,
  now: Date = new Date(),
): Promise<Response> {
  const sessionValidation = await validateSession(request, db, allowTestAuth);
  if (!sessionValidation.valid) {
    return sessionValidation.error;
  }
  const userId = sessionValidation.userId;

  const url = new URL(request.url);
  const year = parseRequestedYear(url.searchParams.get('year'), now);
  if (year === null) {
    return createErrorResponse(
      `Invalid year: must be a four-digit year between ${YEAR_IN_REVIEW_MIN_YEAR} and ${YEAR_IN_REVIEW_MAX_YEAR}`,
      400,
    );
  }

  const window = resolveYearWindow(year, now);

  try {
    const user = await db.read.prepare(
      `SELECT username, created_at FROM users WHERE id = ? LIMIT 1`,
    ).bind(userId).first<UserRow>();

    if (!user) {
      throw new Error('User not found');
    }

    const { results: progressRows } = await db.read.prepare(
      `SELECT date, distance
       FROM progress
       WHERE user_id = ? AND date >= ? AND date <= ?
       ORDER BY date ASC, id ASC`,
    ).bind(userId, window.start, window.end).all<ProgressRow>();

    const beforeYearRow = await db.read.prepare(
      `SELECT COALESCE(SUM(distance), 0) AS total
       FROM progress
       WHERE user_id = ? AND date < ?`,
    ).bind(userId, window.start).first<{ total: number | null }>();
    const rawBeforeYear = Number(beforeYearRow?.total ?? 0);

    const storylineContext = await resolveUserStoryline(db, userId);
    const storyline = storylineContext.storyline;
    const offset = storylineContext.distanceOffset;
    const goals = await listStorylineGoals(db, storyline.id);

    const activeRows = progressRows.filter((row) => row.distance > 0);
    const rawTotalKm = activeRows.reduce((sum, row) => sum + row.distance, 0);
    const totalKm = roundDistance(rawTotalKm);
    const activeDays = activeRows.length;
    const {
      bestStreak,
      bestStreakStart,
      bestStreakEnd,
    } = computeBestStreak(activeRows.map((row) => row.date));

    const monthly = buildMonthly(activeRows);
    const strongestMonth = pickMonth(monthly, 'strongest');
    const weakestMonth = pickMonth(monthly, 'weakest');

    // Running raw cumulative totals, used for the longest walk's end position.
    let cumulative = rawBeforeYear;
    let longest: {
      date: string;
      km: number;
      rawBefore: number;
      rawAfter: number;
    } | null = null;
    for (const row of progressRows) {
      const rawBefore = cumulative;
      cumulative += row.distance;
      if (row.distance > 0 && (longest === null || row.distance > longest.km)) {
        longest = {
          date: row.date,
          km: row.distance,
          rawBefore,
          rawAfter: cumulative,
        };
      }
    }

    const startKm = applyStorylineOffset(rawBeforeYear, offset);
    const endKm = applyStorylineOffset(rawBeforeYear + rawTotalKm, offset);

    const routeLengthKm = goals.length > 0 ? roundDistance(goals[goals.length - 1].distance) : 0;
    const percent = routeLengthKm > 0
      ? round1(clampPercent((endKm / routeLengthKm) * 100))
      : 0;

    const mountDoomKm = goals.find((goal) => goal.title.includes('Mount Doom'))?.distance ?? null;
    const mountDoomPercent = mountDoomKm !== null && mountDoomKm > 0
      ? round1(clampPercent((endKm / mountDoomKm) * 100))
      : null;
    const homePercent = mountDoomKm !== null
      && endKm >= mountDoomKm
      && routeLengthKm > mountDoomKm
      ? round1(clampPercent(((endKm - mountDoomKm) / (routeLengthKm - mountDoomKm)) * 100))
      : null;

    const startGoal = lastGoalAtOrBefore(goals, startKm);
    const endGoal = lastGoalAtOrBefore(goals, endKm);
    const nextGoal = firstGoalAfter(goals, endKm);

    const route: RouteSummary = {
      storyline: {
        slug: storyline.slug,
        title: storyline.title,
        pathKey: storyline.path_key,
      },
      startKm,
      endKm,
      routeLengthKm,
      percent,
      mountDoomKm: mountDoomKm === null ? null : roundDistance(mountDoomKm),
      mountDoomPercent,
      homePercent,
      startGoal: startGoal ? toGoalSummary(startGoal) : null,
      endGoal: endGoal ? toGoalSummary(endGoal) : null,
      nextGoal: nextGoal
        ? {
            ...toGoalSummary(nextGoal),
            kmToGo: roundDistance(Math.max(0, nextGoal.distance - endKm)),
          }
        : null,
    };

    const [
      badgesResult,
      fellowshipsResult,
      wordsResult,
      songResult,
      trialsResult,
      communityResult,
      thresholdsResult,
    ] = await Promise.allSettled([
      loadBadges(db, userId, year),
      loadFellowships(db, userId, window),
      loadWords(db, userId, year),
      loadSong(db, userId, year, goals, startKm, endKm),
      loadTrials(db, userId, year),
      loadCommunity(db, userId, rawTotalKm, window),
      loadJourneyThresholds(db, storyline),
    ] as const);

    const badges = settle(badgesResult, { total: 0, items: [] }, 'badges');
    const fellowships = settle(fellowshipsResult, [], 'fellowships');
    const words = settle(wordsResult, null, 'words');
    const song = settle(songResult, null, 'song');
    const trials = settle(
      trialsResult,
      { encountersCompleted: 0, campaignsJoined: 0, campaignsCompleted: 0 },
      'trials',
    );
    const community = settle(communityResult, null, 'community');
    const thresholds = settle(thresholdsResult, null, 'milestone threshold');

    const milestoneItems = milestonesInRange(goals, startKm, endKm, thresholds);

    let longestWalk: JourneySummary['longestWalk'] = null;
    if (longest !== null) {
      const dayEndKm = applyStorylineOffset(longest.rawAfter, offset);
      const dayStartKm = applyStorylineOffset(longest.rawBefore, offset);
      longestWalk = {
        date: longest.date,
        km: roundDistance(longest.km),
        endKm: dayEndKm,
        milestones: milestonesInRange(goals, dayStartKm, dayEndKm, thresholds),
      };
    }

    const firstWalkDate = activeRows.length > 0 ? activeRows[0].date : null;
    const lastWalkDate = activeRows.length > 0 ? activeRows[activeRows.length - 1].date : null;

    const response: YearInReviewResponse = {
      year,
      user: {
        username: user.username,
        joinedAt: user.created_at ? toIsoUtc(user.created_at) : null,
      },
      journey: {
        totalKm,
        activeDays,
        averageKmPerActiveDay: activeDays > 0 ? roundDistance(rawTotalKm / activeDays) : 0,
        bestStreak,
        bestStreakStart,
        bestStreakEnd,
        longestWalk,
        firstWalkDate,
        lastWalkDate,
        monthly,
        strongestMonth,
        weakestMonth,
      },
      route,
      treasures: {
        milestones: {
          total: milestoneItems.length,
          items: milestoneItems,
        },
        badges,
      },
      fellowships,
      words,
      song,
      trials,
      community,
    };

    return createSuccessResponse(response);
  } catch (error: unknown) {
    console.error('Error loading year-in-review data:', error);
    return createErrorResponse('Internal server error while loading year in review', 500);
  }
}
