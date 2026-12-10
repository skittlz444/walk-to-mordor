import {
  YEAR_IN_REVIEW_MAX_YEAR,
  YEAR_IN_REVIEW_MIN_YEAR,
  handleYearInReview,
  parseRequestedYear,
  resolveDefaultYear,
  type YearInReviewResponse,
} from '../../src/year-in-review-handlers';
import { YEAR_IN_REVIEW_VERSES } from '../../src/year-in-review-quotes';
import { validateSession } from '../../src/auth-handlers';
import type { DbClient } from '../../src/db';

jest.mock('../../src/auth-handlers');

interface ProgressRow {
  date: string;
  distance: number;
}

interface GoalSeed {
  id: number;
  title: string;
  distance: number;
  special?: string | null;
  image_id?: string | null;
}

interface MockData {
  user?: { username: string; created_at: string | null } | null;
  progress?: ProgressRow[];
  rawBefore?: number;
  offset?: number;
  storyline?: { id: number; slug: string; title: string; path_key: string };
  goals?: GoalSeed[];
  badges?: unknown[];
  fellowships?: unknown[];
  wordsCount?: number;
  wordsExcerpt?: { body: string; goal_title: string } | null;
  authoredSong?: { id: number; body: string; author_attribution: string | null } | null;
  trials?: {
    encounters_completed: number | null;
    campaigns_joined: number | null;
    campaigns_completed: number | null;
  };
  community?: { total_km: number | null; walkers: number | null } | null;
  walkedFurther?: number;
  thresholds?: Array<{ metadata: string | null }>;
  failures?: string[];
}

interface CapturedCall {
  sql: string;
  args: unknown[];
  mode: 'first' | 'all';
}

function createMockDb(overrides: MockData = {}) {
  const data: MockData = {
    user: { username: 'sam', created_at: '2024-01-02 03:04:05' },
    progress: [],
    rawBefore: 0,
    offset: 0,
    storyline: { id: 1, slug: 'frodo-sam', title: 'Frodo & Sam', path_key: 'fellowship' },
    goals: defaultGoals(),
    badges: [],
    fellowships: [],
    wordsCount: 0,
    wordsExcerpt: null,
    authoredSong: null,
    trials: { encounters_completed: 0, campaigns_joined: 0, campaigns_completed: 0 },
    community: { total_km: 0, walkers: 0 },
    walkedFurther: 0,
    thresholds: [],
    failures: [],
    ...overrides,
  };

  const calls: CapturedCall[] = [];
  const failures = new Set(data.failures ?? []);

  const maybeFail = (label: string) => {
    if (failures.has(label)) throw new Error(`${label} failed`);
  };

  function query(sql: string, args: unknown[], mode: 'first' | 'all'): unknown {
    calls.push({ sql, args, mode });
    const a = args.map((value) => String(value));

    if (sql.includes('storyline_distance_offset') && sql.includes('LEFT JOIN storylines')) {
      maybeFail('storyline');
      const storyline = data.storyline ?? { id: 1, slug: 'frodo-sam', title: 'Frodo & Sam', path_key: 'fellowship' };
      return {
        ...storyline,
        description: null,
        sort_order: 0,
        is_active: 1,
        admin_only: 0,
        storyline_distance_offset: data.offset ?? 0,
      };
    }

    if (sql.includes('FROM storyline_goals sg')) {
      maybeFail('goals');
      return {
        results: (data.goals ?? []).map((goal, index) => ({
          storyline_goal_id: index + 1,
          id: goal.id,
          title: goal.title,
          distance: goal.distance,
          description: null,
          image_id: goal.image_id ?? null,
          special: goal.special ?? null,
          sort_order: index + 1,
          has_content: 0,
        })),
      };
    }

    if (sql.includes('FROM users WHERE id = ?')) {
      maybeFail('user');
      return data.user ?? null;
    }

    if (sql.includes('SELECT date, distance') && sql.includes('FROM progress')) {
      maybeFail('progress');
      const start = a[1];
      const end = a[2];
      return {
        results: (data.progress ?? []).filter((row) => row.date >= start && row.date <= end),
      };
    }

    if (sql.includes('SUM(distance)') && sql.includes('date < ?')) {
      maybeFail('beforeYear');
      const start = a[1];
      const computed = (data.progress ?? [])
        .filter((row) => row.date < start)
        .reduce((sum, row) => sum + row.distance, 0);
      return { total: data.rawBefore ?? computed };
    }

    if (sql.includes('year_count')) {
      maybeFail('badges');
      return { results: data.badges ?? [] };
    }

    if (sql.includes('party_progress_log')) {
      maybeFail('fellowships');
      return { results: data.fellowships ?? [] };
    }

    if (sql.includes('milestone_journals') && sql.includes('COUNT(*) AS count')) {
      maybeFail('words');
      return { count: data.wordsCount ?? 0 };
    }

    if (sql.includes('LENGTH(mj.body)')) {
      maybeFail('wordsExcerpt');
      return data.wordsExcerpt ?? null;
    }

    if (sql.includes('FROM goal_content')) {
      maybeFail('songContent');
      return data.authoredSong ?? null;
    }

    if (sql.includes('encounter_occurrences')) {
      maybeFail('trials');
      return data.trials ?? {
        encounters_completed: 0,
        campaigns_joined: 0,
        campaigns_completed: 0,
      };
    }

    if (sql.includes('COUNT(DISTINCT user_id)')) {
      maybeFail('community');
      return data.community ?? null;
    }

    if (sql.includes('walked_further')) {
      maybeFail('percentile');
      return { walked_further: data.walkedFurther ?? 0 };
    }

    if (sql.includes("badge_type = 'journey'")) {
      maybeFail('thresholds');
      return { results: data.thresholds ?? [] };
    }

    throw new Error(`Unrouted query: ${sql}`);
  }

  const prepare = (sql: string) => ({
    bind: (...args: unknown[]) => ({
      first: async () => query(sql, args, 'first'),
      all: async () => query(sql, args, 'all'),
      run: async () => ({ meta: { changes: 1 } }),
    }),
  });

  const db = {
    read: { prepare } as unknown as DbClient['read'],
    write: { prepare } as unknown as DbClient['write'],
  };

  return { db, calls };
}

function defaultGoals(): GoalSeed[] {
  return [
    { id: 1, title: 'Bag End', distance: 0, image_id: 'bag-end' },
    { id: 2, title: 'Reach Stock Road', distance: 24.14 },
    { id: 3, title: 'Reach Imladris (Rivendell)', distance: 737.08 },
    { id: 4, title: 'Gates of Khazad-dûm (Reach the doors of Moria)', distance: 1284.25 },
    {
      id: 5,
      title: 'Destroy the ring in Mount Doom',
      distance: 2863.02,
      special: 'Chasm of Doom - Challenge 4 End',
    },
    {
      id: 6,
      title: 'Sam arrives at Bag End at sunset: Home',
      distance: 6422.88,
      special: 'Closing Credits',
    },
  ];
}

const NOW = new Date('2026-06-15T12:00:00Z');

async function run(
  data: MockData = {},
  options: { url?: string; now?: Date } = {},
): Promise<{ response: Response; body: YearInReviewResponse; calls: CapturedCall[] }> {
  const { db, calls } = createMockDb(data);
  const request = new Request(
    options.url ?? 'https://example.com/api/year-in-review?year=2026',
    { headers: { Authorization: 'Bearer test-token' } },
  );
  const response = await handleYearInReview(request, db, undefined, options.now ?? NOW);
  const body = await response.json() as YearInReviewResponse;
  return { response, body, calls };
}

beforeEach(() => {
  jest.clearAllMocks();
  (validateSession as jest.Mock).mockResolvedValue({ valid: true, userId: 7 });
});

describe('year-in-review year resolution', () => {
  it('returns 401 when the session is invalid', async () => {
    (validateSession as jest.Mock).mockResolvedValue({
      valid: false,
      error: new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }),
    });

    const { response } = await run();
    expect(response.status).toBe(401);
  });

  it('returns 400 for a malformed or out-of-range year', async () => {
    const invalid = ['abc', '26', '20260', '1999', '2101', '', '2026.0'];
    for (const year of invalid) {
      const { response } = await run({}, { url: `https://example.com/api/year-in-review?year=${year}` });
      expect(response.status).toBe(400);
    }

    expect(YEAR_IN_REVIEW_MIN_YEAR).toBe(2000);
    expect(YEAR_IN_REVIEW_MAX_YEAR).toBe(2100);
  });

  it('defaults to the previous year in January and the current year otherwise', async () => {
    expect(resolveDefaultYear(new Date('2026-01-15T00:00:00Z'))).toBe(2025);
    expect(resolveDefaultYear(new Date('2026-02-01T00:00:00Z'))).toBe(2026);
    expect(resolveDefaultYear(new Date('2025-12-31T23:59:59Z'))).toBe(2025);

    expect(parseRequestedYear(null, new Date('2026-01-15T00:00:00Z'))).toBe(2025);
    expect(parseRequestedYear('2023', new Date('2026-01-15T00:00:00Z'))).toBe(2023);

    const { response, body, calls } = await run(
      { progress: [] },
      { url: 'https://example.com/api/year-in-review', now: new Date('2026-01-15T00:00:00Z') },
    );
    expect(response.status).toBe(200);
    expect(body.year).toBe(2025);
    const progressCall = calls.find((call) => call.sql.includes('SELECT date, distance'));
    expect(progressCall?.args.slice(1)).toEqual(['2025-01-01', '2025-12-31']);
  });
});

describe('year-in-review statistics', () => {
  it('computes totals, active days, average, streak bounds, and first/last dates', async () => {
    const { response, body, calls } = await run({
      progress: [
        { date: '2026-01-01', distance: 0 },
        { date: '2026-01-02', distance: 10 },
        { date: '2026-01-03', distance: 5 },
        { date: '2026-01-05', distance: 20 },
        { date: '2026-02-01', distance: 15 },
      ],
      rawBefore: 0,
    });

    expect(response.status).toBe(200);
    expect(body.journey.totalKm).toBe(50);
    expect(body.journey.activeDays).toBe(4);
    expect(body.journey.averageKmPerActiveDay).toBe(12.5);
    expect(body.journey.bestStreak).toBe(2);
    expect(body.journey.bestStreakStart).toBe('2026-01-02');
    expect(body.journey.bestStreakEnd).toBe('2026-01-03');
    expect(body.journey.firstWalkDate).toBe('2026-01-02');
    expect(body.journey.lastWalkDate).toBe('2026-02-01');

    const progressCall = calls.find((call) => call.sql.includes('SELECT date, distance'));
    expect(progressCall?.args.slice(1)).toEqual(['2026-01-01', '2026-06-15']);
  });

  it('excludes future-dated and zero-distance rows from active data', async () => {
    const { body } = await run({
      progress: [
        { date: '2026-01-02', distance: 10 },
        { date: '2026-06-16', distance: 500 }, // future of the fake now
        { date: '2026-07-01', distance: 400 }, // future
        { date: '2026-03-01', distance: 0 },
      ],
    });

    expect(body.journey.totalKm).toBe(10);
    expect(body.journey.activeDays).toBe(1);
    expect(body.journey.lastWalkDate).toBe('2026-01-02');
  });

  it('handles 29 February in a leap year without breaking the streak', async () => {
    const { body } = await run(
      {
        progress: [
          { date: '2024-02-28', distance: 1 },
          { date: '2024-02-29', distance: 1 },
          { date: '2024-03-01', distance: 1 },
        ],
      },
      { url: 'https://example.com/api/year-in-review?year=2024' },
    );

    expect(body.journey.activeDays).toBe(3);
    expect(body.journey.bestStreak).toBe(3);
    expect(body.journey.bestStreakStart).toBe('2024-02-28');
    expect(body.journey.bestStreakEnd).toBe('2024-03-01');
  });

  it('finds the longest walk with its storyline-adjusted end and crossed milestones', async () => {
    const { body } = await run({
      offset: 100,
      rawBefore: 50,
      progress: [
        { date: '2026-01-05', distance: 50 },
        { date: '2026-02-01', distance: 200 },
      ],
      goals: [
        { id: 1, title: 'Bag End', distance: 0 },
        { id: 2, title: 'Waypoint', distance: 300 },
        { id: 3, title: 'Home', distance: 6422.88 },
      ],
    });

    expect(body.route.startKm).toBe(150);
    expect(body.route.endKm).toBe(400);
    expect(body.journey.longestWalk).not.toBeNull();
    expect(body.journey.longestWalk?.date).toBe('2026-02-01');
    expect(body.journey.longestWalk?.km).toBe(200);
    expect(body.journey.longestWalk?.endKm).toBe(400);
    expect(body.journey.longestWalk?.milestones.map((item) => item.title)).toEqual(['Waypoint']);
  });

  it('builds twelve zero-filled monthly buckets and strongest/weakest months', async () => {
    const { body } = await run({
      progress: [
        { date: '2026-01-02', distance: 10 },
        { date: '2026-01-04', distance: 25 },
        { date: '2026-02-01', distance: 15 },
      ],
    });

    expect(body.journey.monthly).toHaveLength(12);
    expect(body.journey.monthly[0]).toEqual({ month: 1, km: 35, activeDays: 2 });
    expect(body.journey.monthly[1]).toEqual({ month: 2, km: 15, activeDays: 1 });
    expect(body.journey.monthly[11]).toEqual({ month: 12, km: 0, activeDays: 0 });
    expect(body.journey.strongestMonth).toEqual({ month: 1, km: 35 });
    expect(body.journey.weakestMonth).toEqual({ month: 2, km: 15 });
  });

  it('reports the same strongest and weakest month when only one month is active', async () => {
    const { body } = await run({
      progress: [{ date: '2026-03-02', distance: 42 }],
    });

    expect(body.journey.strongestMonth).toEqual({ month: 3, km: 42 });
    expect(body.journey.weakestMonth).toEqual({ month: 3, km: 42 });
  });

  it('leaves strongest and weakest null when the year has no active days', async () => {
    const { body } = await run({ progress: [{ date: '2026-01-01', distance: 0 }] });
    expect(body.journey.strongestMonth).toBeNull();
    expect(body.journey.weakestMonth).toBeNull();
  });
});

describe('year-in-review route', () => {
  it('uses the seeded frodo-sam route total and the full-journey percentage', async () => {
    const { body } = await run({
      rawBefore: 1000,
      progress: [{ date: '2026-01-10', distance: 1900 }],
    });

    expect(body.route.storyline).toEqual({ slug: 'frodo-sam', title: 'Frodo & Sam', pathKey: 'fellowship' });
    expect(body.route.routeLengthKm).toBe(6422.88);
    expect(body.route.startKm).toBe(1000);
    expect(body.route.endKm).toBe(2900);
    expect(body.route.percent).toBe(45.2);
    expect(body.route.mountDoomKm).toBe(2863.02);
    expect(body.route.mountDoomPercent).toBe(100);
    expect(body.route.homePercent).toBe(1);
    expect(body.route.startGoal?.title).toBe('Reach Imladris (Rivendell)');
    expect(body.route.endGoal?.title).toBe('Destroy the ring in Mount Doom');
    expect(body.route.nextGoal?.title).toBe('Sam arrives at Bag End at sunset: Home');
    expect(body.route.nextGoal?.kmToGo).toBe(3522.88);
  });

  it('applies the storyline offset to start and end positions', async () => {
    const { body } = await run({
      offset: 500,
      rawBefore: 500,
      progress: [{ date: '2026-01-10', distance: 1000 }],
    });

    expect(body.route.startKm).toBe(1000);
    expect(body.route.endKm).toBe(2000);
  });

  it('limits milestones to the goals crossed inside the year range', async () => {
    const { body } = await run({
      goals: [
        { id: 1, title: 'Before the year', distance: 100 },
        { id: 2, title: 'Inside the year', distance: 300 },
        { id: 3, title: 'After the year', distance: 1000 },
      ],
      rawBefore: 250,
      progress: [{ date: '2026-01-10', distance: 200 }],
    });

    expect(body.route.startKm).toBe(250);
    expect(body.route.endKm).toBe(450);
    expect(body.treasures.milestones.items.map((item) => item.title)).toEqual(['Inside the year']);
  });

  it('omits homePercent before Mount Doom and reports outbound progress', async () => {
    const { body } = await run({
      rawBefore: 0,
      progress: [{ date: '2026-01-10', distance: 2000 }],
    });

    expect(body.route.homePercent).toBeNull();
    expect(body.route.mountDoomPercent).toBe(69.9);
    expect(body.route.startKm).toBe(0);
    expect(body.route.endKm).toBe(2000);
  });

  it('detects a Mount Doom crossing from start and end positions', async () => {
    const { body } = await run({
      rawBefore: 2000,
      progress: [{ date: '2026-01-10', distance: 1000 }],
    });

    expect(body.route.startKm).toBe(2000);
    expect(body.route.endKm).toBe(3000);
    expect(body.route.mountDoomKm).toBe(2863.02);
    expect(body.route.startKm).toBeLessThan(body.route.mountDoomKm!);
    expect(body.route.endKm).toBeGreaterThanOrEqual(body.route.mountDoomKm!);
    expect(body.route.homePercent).not.toBeNull();
  });

  it('supports a goal-less storyline without failing the rest of the response', async () => {
    const { response, body } = await run({
      goals: [],
      progress: [{ date: '2026-01-10', distance: 12 }],
    });

    expect(response.status).toBe(200);
    expect(body.route.routeLengthKm).toBe(0);
    expect(body.route.percent).toBe(0);
    expect(body.route.mountDoomKm).toBeNull();
    expect(body.route.mountDoomPercent).toBeNull();
    expect(body.route.homePercent).toBeNull();
    expect(body.route.startGoal).toBeNull();
    expect(body.route.endGoal).toBeNull();
    expect(body.route.nextGoal).toBeNull();
    expect(body.treasures.milestones.total).toBe(0);
    expect(body.journey.totalKm).toBe(12);
  });

  it('takes routeLengthKm from the active storyline goals, not a constant', async () => {
    const { body } = await run({
      goals: [
        { id: 1, title: 'Start', distance: 0 },
        { id: 2, title: 'End', distance: 123.45 },
      ],
      progress: [{ date: '2026-01-10', distance: 50 }],
    });

    expect(body.route.routeLengthKm).toBe(123.45);
    expect(body.route.percent).toBe(40.5);
  });

  it('classifies major milestones by special and badge threshold, with a special-only fallback', async () => {
    const goals: GoalSeed[] = [
      { id: 1, title: 'Special', distance: 100, special: 'A major moment' },
      { id: 2, title: 'Near threshold', distance: 500 },
      { id: 3, title: 'Far from threshold', distance: 600 },
    ];
    const thresholds = [
      { metadata: '{"storyline":"frodo-sam","threshold_km":500.4}' },
      { metadata: '{"storyline":"other","threshold_km":600}' },
    ];

    const { body } = await run({
      goals,
      thresholds,
      rawBefore: 0,
      progress: [{ date: '2026-01-10', distance: 700 }],
    });

    const items = body.treasures.milestones.items;
    expect(items.map((item) => [item.title, item.isMajor])).toEqual([
      ['Special', true],
      ['Near threshold', true],
      ['Far from threshold', false],
    ]);

    const fallback = await run({
      goals,
      thresholds,
      failures: ['thresholds'],
      rawBefore: 0,
      progress: [{ date: '2026-01-10', distance: 700 }],
    });
    expect(fallback.body.treasures.milestones.items.map((item) => [item.title, item.isMajor])).toEqual([
      ['Special', true],
      ['Near threshold', false],
      ['Far from threshold', false],
    ]);
  });
});

describe('year-in-review optional sections', () => {
  it('counts year-scoped badges and resolves rank labels from all-time counts', async () => {
    const { body, calls } = await run({
      badges: [
        {
          slug: 'habit-faithful-walker',
          name: 'Faithful Walker',
          image_slug: 'habit-faithful-walker',
          metadata: '{"rank_thresholds":[1,4,12,26]}',
          year_count: 5,
          last_earned_at: '2026-03-01 10:00:00',
          total_count: 5,
        },
        {
          slug: 'habit-first-steps',
          name: 'First Steps',
          image_slug: null,
          metadata: '{"rank":1}',
          year_count: 2,
          last_earned_at: '2026-02-01 10:00:00',
          total_count: 2,
        },
      ],
    });

    expect(body.treasures.badges.total).toBe(7);
    expect(body.treasures.badges.items).toEqual([
      {
        slug: 'habit-faithful-walker',
        name: 'Faithful Walker',
        imageSlug: 'habit-faithful-walker',
        rankLabel: 'silver',
        count: 5,
      },
      {
        slug: 'habit-first-steps',
        name: 'First Steps',
        imageSlug: null,
        rankLabel: 'bronze',
        count: 2,
      },
    ]);

    const badgeCall = calls.find((call) => call.sql.includes('year_count'));
    expect(badgeCall?.sql).toContain('earned_at >= ? AND earned_at < ?');
    expect(badgeCall?.args.slice(1, 3)).toEqual(['2026-01-01', '2027-01-01']);
  });

  it('reports fellowship year distance and user contribution without identities', async () => {
    const { body } = await run({
      fellowships: [
        { id: 1, name: 'The Nine Walkers', party_year_km: 100, user_year_km: 40 },
        { id: 2, name: 'Bree-landers', party_year_km: 50, user_year_km: 50 },
      ],
    });

    expect(body.fellowships).toEqual([
      { id: 1, name: 'The Nine Walkers', yearKm: 100, userKm: 40, contributionPct: 40 },
      { id: 2, name: 'Bree-landers', yearKm: 50, userKm: 50, contributionPct: 100 },
    ]);
  });

  it('counts journal entries and trims the longest excerpt at a word boundary', async () => {
    const longBody = `${'word '.repeat(80)}end`;
    const { body } = await run({
      wordsCount: 3,
      wordsExcerpt: { body: longBody, goal_title: 'The Redhorn Pass' },
    });

    expect(body.words?.count).toBe(3);
    expect(body.words?.excerpt?.goalTitle).toBe('The Redhorn Pass');
    expect(body.words?.excerpt?.body.endsWith('…')).toBe(true);
    expect(body.words?.excerpt?.body.length).toBeLessThanOrEqual(280);
    expect(body.words?.excerpt?.body).not.toContain('  ');
  });

  it('returns a null words section when there are no entries', async () => {
    const { body } = await run({ wordsCount: 0 });
    expect(body.words).toEqual({ count: 0, excerpt: null });
  });

  it('keeps the journal count when no excerpt row resolves', async () => {
    const { body } = await run({ wordsCount: 3, wordsExcerpt: null });
    expect(body.words).toEqual({ count: 3, excerpt: null });
  });

  it('selects an eligible verse deterministically from the year range', async () => {
    const first = await run({
      rawBefore: 600,
      progress: [{ date: '2026-01-10', distance: 200 }],
      goals: [
        { id: 1, title: 'Bag End', distance: 0 },
        { id: 3, title: 'Reach Imladris (Rivendell)', distance: 737.08 },
        { id: 4, title: 'Gates of Khazad-dûm (Reach the doors of Moria)', distance: 1284.25 },
      ],
    });
    const second = await run({
      rawBefore: 600,
      progress: [{ date: '2026-01-10', distance: 200 }],
      goals: [
        { id: 1, title: 'Bag End', distance: 0 },
        { id: 3, title: 'Reach Imladris (Rivendell)', distance: 737.08 },
        { id: 4, title: 'Gates of Khazad-dûm (Reach the doors of Moria)', distance: 1284.25 },
      ],
    });

    expect(first.body.song).not.toBeNull();
    expect(first.body.song?.goalTitle).toBe('Reach Imladris (Rivendell)');
    expect(first.body.song?.title).toBe(second.body.song?.title);
    expect(first.body.song?.authorAttribution).toBeTruthy();
  });

  it('reaches both Khazad-dûm verses at the seeded Moria goal title', async () => {
    // Only the seeded Moria goal is in range, so the eligible pool is exactly
    // the two A4 verses (The Song of Durin / Speak, Friend, and Enter). Both
    // must be selectable for some year; a short goalTitle would leave them dead.
    const picked = new Set<string>();
    for (let year = 2000; year <= 2026; year += 1) {
      const { body } = await run(
        {
          rawBefore: 1200,
          progress: [{ date: `${year}-06-15`, distance: 100 }],
          goals: [
            { id: 1, title: 'Bag End', distance: 0 },
            { id: 4, title: 'Gates of Khazad-dûm (Reach the doors of Moria)', distance: 1284.25 },
          ],
        },
        { url: `https://example.com/api/year-in-review?year=${year}` },
      );
      expect(body.song).not.toBeNull();
      expect(body.song?.goalTitle).toBe('Gates of Khazad-dûm (Reach the doors of Moria)');
      if (body.song) picked.add(body.song.title);
    }

    expect(picked).toEqual(new Set(['The Song of Durin', 'Speak, Friend, and Enter']));
  });

  it('omits the song when the year passes only the A2 band with no verse', async () => {
    const { body } = await run({
      rawBefore: 250,
      progress: [{ date: '2026-01-10', distance: 250 }],
      goals: [
        { id: 1, title: 'Bag End', distance: 0 },
        { id: 2, title: 'Camp in the Midgewater Marshes', distance: 400 },
        { id: 4, title: 'Gates of Khazad-dûm (Reach the doors of Moria)', distance: 1284.25 },
      ],
    });

    expect(body.song).toBeNull();
  });

  it('uses authored poetry and trims a long song body to ~600 characters', async () => {
    const authoredBody = `${'verse '.repeat(160)}tail`;
    const { body } = await run({
      rawBefore: 600,
      progress: [{ date: '2026-01-10', distance: 200 }],
      goals: [
        { id: 1, title: 'Bag End', distance: 0 },
        { id: 3, title: 'Reach Imladris (Rivendell)', distance: 737.08 },
      ],
      authoredSong: { id: 99, body: authoredBody, author_attribution: 'Elrond' },
    });

    expect(body.song?.contentId).toBe(99);
    expect(body.song?.authorAttribution).toBe('Elrond');
    expect(body.song?.body.endsWith('…')).toBe(true);
    expect(body.song?.body.length).toBeLessThanOrEqual(600);
  });

  it('falls back to the code-owned body when authored content fails', async () => {
    const { response, body } = await run({
      rawBefore: 600,
      progress: [{ date: '2026-01-10', distance: 200 }],
      goals: [
        { id: 1, title: 'Bag End', distance: 0 },
        { id: 3, title: 'Reach Imladris (Rivendell)', distance: 737.08 },
      ],
      failures: ['songContent'],
    });

    expect(response.status).toBe(200);
    expect(body.song).not.toBeNull();
    expect(body.song?.contentId).toBeGreaterThan(0);
    expect(body.song?.authorAttribution).toBeTruthy();
    expect(body.song?.body.length).toBeGreaterThan(0);
  });

  it('counts completed encounters and joined/completed campaigns', async () => {
    const { body } = await run({
      trials: { encounters_completed: 4, campaigns_joined: 2, campaigns_completed: 1 },
    });

    expect(body.trials).toEqual({
      encountersCompleted: 4,
      campaignsJoined: 2,
      campaignsCompleted: 1,
    });
  });

  it('includes a community percentile only for a large cohort', async () => {
    const large = await run({
      progress: [{ date: '2026-01-10', distance: 100 }],
      community: { total_km: 5000, walkers: 25 },
      walkedFurther: 19,
    });
    expect(large.body.community).toEqual({ totalKm: 5000, walkers: 25, percentile: 76 });

    const small = await run({
      progress: [{ date: '2026-01-10', distance: 100 }],
      community: { total_km: 800, walkers: 10 },
      walkedFurther: 8,
    });
    expect(small.body.community).toEqual({ totalKm: 800, walkers: 10, percentile: null });
  });

  it('keeps community totals when the percentile query fails', async () => {
    const { body } = await run({
      progress: [{ date: '2026-01-10', distance: 100 }],
      community: { total_km: 5000, walkers: 25 },
      failures: ['percentile'],
    });

    expect(body.community).toEqual({ totalKm: 5000, walkers: 25, percentile: null });
  });

  it('omits community when the aggregate is dormant or empty', async () => {
    const dormant = await run({ community: { total_km: 0, walkers: 0 } });
    expect(dormant.body.community).toBeNull();

    const empty = await run({ community: { total_km: 900, walkers: 0 } });
    expect(empty.body.community).toBeNull();
  });

  it('degrades every optional section independently without failing the response', async () => {
    const { response, body } = await run({
      progress: [{ date: '2026-01-10', distance: 100 }],
      failures: ['badges', 'fellowships', 'words', 'trials', 'community', 'thresholds', 'percentile'],
    });

    expect(response.status).toBe(200);
    expect(body.journey.totalKm).toBe(100);
    expect(body.treasures.badges).toEqual({ total: 0, items: [] });
    expect(body.fellowships).toEqual([]);
    expect(body.words).toBeNull();
    expect(body.trials).toEqual({
      encountersCompleted: 0,
      campaignsJoined: 0,
      campaignsCompleted: 0,
    });
    expect(body.community).toBeNull();
    expect(body.route.endKm).toBe(100);
  });
});

describe('year-in-review required failures', () => {
  it('returns 500 when required journey data fails', async () => {
    const { response } = await run({ failures: ['progress'] });
    expect(response.status).toBe(500);
  });

  it('returns 500 when the storyline query fails', async () => {
    const { response } = await run({ failures: ['storyline'] });
    expect(response.status).toBe(500);
  });

  it('returns 500 when the authenticated user row is missing', async () => {
    const { response } = await run({ user: null });
    expect(response.status).toBe(500);
  });
});

describe('year-in-review verse set fidelity', () => {
  it('matches the 30 approved placements and verified distances', () => {
    const expected: Array<[string, string, number, string, string]> = [
      ['The Road Goes Ever On and On', 'Reach Stock Road', 24.14, 'A1', 'outbound'],
      ['The Song of Elbereth Gilthoniel', 'Meet Elves', 65.98, 'A1', 'outbound'],
      ['Hey! Come Derry Dol! Hop Along, My Hearties!', 'See Old Man Willow', 152.89, 'A1', 'outbound'],
      ['Ho! Tom Bombadil', "Tom Bombadil's House", 157.72, 'A1', 'outbound'],
      ['Hey Dol! Merry Dol! Ring a Dong Dillo!', "Tom Bombadil's House", 157.72, 'A1', 'outbound'],
      ['The Man in the Moon Stayed Up Too Late', 'Reach Bree and meet Strider', 217.26, 'A1', 'outbound'],
      ['The Stone Troll', "Meet Mr. Bilbo's Trolls", 630.86, 'A3', 'outbound'],
      ['Sing Hey! for the Bath at Close of Day', 'Reach Imladris (Rivendell)', 737.08, 'A3', 'outbound'],
      ['I Sit Beside the Fire and Think', 'Reach Imladris (Rivendell)', 737.08, 'A3', 'outbound'],
      ['All That Is Gold Does Not Glitter', 'Reach Imladris (Rivendell)', 737.08, 'A3', 'outbound'],
      ['The Song of Durin', 'Gates of Khazad-dûm (Reach the doors of Moria)', 1284.25, 'A4', 'outbound'],
      ['Speak, Friend, and Enter', 'Gates of Khazad-dûm (Reach the doors of Moria)', 1284.25, 'A4', 'outbound'],
      ['A Elbereth Gilthoniel', 'Enter woods of Lothlorien', 1375.99, 'A4', 'outbound'],
      [
        'O! Wanderers in the Shadowed Land',
        'Reach Cerin Amroth and meet Celeborn and Galadriel',
        1480.59,
        'A5',
        'outbound',
      ],
      ['The Old Walking Song (Anduin)', 'Camp on west bank of river', 1588.42, 'A5', 'outbound'],
      ['Tall Ships and Tall Kings', 'Enter the heart of the Dead Marshes', 2286.87, 'A6', 'outbound'],
      [
        'The Oliphaunt Rhyme (Grey as a Mouse)',
        'Camp under the holm-oaks in Ithilien',
        2502.52,
        'A6',
        'outbound',
      ],
      ['In Western Lands Beneath the Sun', 'Stagnant pool of water', 2657.02, 'A6', 'outbound'],
      ['When the Black Breath Blows', 'Camp near Henneth Annûn', 2953.14, 'A7', 'return'],
      ['Sing Now, Ye People of the Tower of Anor', 'Reach the Gates of Minas Tirith', 3056.14, 'A7', 'return'],
      ['Long Live the Halflings', 'Reach the Gates of Minas Tirith', 3056.14, 'A7', 'return'],
      ['The Old Walking Song (Return)', 'Camp in the Westfold', 3693.44, 'A8', 'return'],
      ['The Ent and the Entwife', 'Treegarth of Orthanc, Isengard is no more', 3917.13, 'A8', 'return'],
      ['Far over the Misty Mountains Cold', 'Camp in the shadow of the Three Peaks', 4807.10, 'A8', 'return'],
      ['Eärendil Was a Mariner', 'Reach the Last Homely House', 5032.41, 'A9', 'return'],
      ['Still Round the Corner', 'Reach pathway to Stone Trolls', 5125.75, 'A9', 'return'],
      ['Roads Go Ever Ever On', 'Travel through the Green Hill Country', 5774.31, 'A9', 'return'],
      ['To the Sea, to the Sea!', 'Say farewell. The White Ship sails Into the West', 6089.74, 'A9', 'return'],
      ['Upon the Hearth the Fire is Red', 'Sam arrives at Bag End at sunset: Home', 6422.88, 'A9', 'return'],
      ['The Road Goes Ever On', 'Sam arrives at Bag End at sunset: Home', 6422.88, 'A9', 'return'],
    ];

    expect(YEAR_IN_REVIEW_VERSES).toHaveLength(30);
    expect(
      YEAR_IN_REVIEW_VERSES.map((verse) => [
        verse.title,
        verse.goalTitle,
        verse.goalDistance,
        verse.area,
        verse.phase,
      ]),
    ).toEqual(expected);

    const areaCounts = YEAR_IN_REVIEW_VERSES.reduce<Record<string, number>>((counts, verse) => {
      counts[verse.area] = (counts[verse.area] ?? 0) + 1;
      return counts;
    }, {});
    expect(areaCounts).toEqual({
      A1: 6,
      A3: 4,
      A4: 3,
      A5: 2,
      A6: 3,
      A7: 3,
      A8: 3,
      A9: 6,
    });
    expect(YEAR_IN_REVIEW_VERSES.some((verse) => verse.area === 'A2')).toBe(false);
    expect(new Set(YEAR_IN_REVIEW_VERSES.map((verse) => verse.key)).size).toBe(30);
    expect(new Set(YEAR_IN_REVIEW_VERSES.map((verse) => verse.id)).size).toBe(30);
  });

  it('omits the four rejected entries', () => {
    const rejected = [
      'The Fall of Gil-galad',
      'The Lay of Lúthien',
      'The Song of Nimrodel',
      'The Song of the Mounds of Mundburg',
    ];
    for (const title of rejected) {
      expect(YEAR_IN_REVIEW_VERSES.some((verse) => verse.title === title)).toBe(false);
    }
  });
});
