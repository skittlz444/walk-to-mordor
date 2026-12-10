import type {
  MilestoneSummary,
  YearInReviewResponse,
} from '../../../utils/yearInReview';

const MONTHLY = [
  { month: 1, km: 80.1, activeDays: 12 },
  { month: 2, km: 51.4, activeDays: 8 },
  { month: 3, km: 96.2, activeDays: 14 },
  { month: 4, km: 110.8, activeDays: 15 },
  { month: 5, km: 214.3, activeDays: 20 },
  { month: 6, km: 147.9, activeDays: 17 },
  { month: 7, km: 132.5, activeDays: 15 },
  { month: 8, km: 118.1, activeDays: 13 },
  { month: 9, km: 120.4, activeDays: 12 },
  { month: 10, km: 76.6, activeDays: 9 },
  { month: 11, km: 30.7, activeDays: 5 },
  { month: 12, km: 25.6, activeDays: 2 },
];

function milestone(
  id: number,
  title: string,
  distance: number,
  imageId: string | null,
  isMajor = false,
): MilestoneSummary {
  return { id, title, distance, special: isMajor ? title : null, imageId, isMajor };
}

export const ART_MILESTONES: MilestoneSummary[] = [
  milestone(10, 'Mount Doom — Ring destroyed', 2863, 'destroy-ring-in-mount-doom', true),
  milestone(9, 'The Argonath', 2072, 'the-argonath', true),
  milestone(8, 'Cerin Amroth, Lórien', 1458, 'hill-of-cerin-amroth', false),
  milestone(7, "Helm's Deep", 3827, 'reach-helms-deep', true),
  milestone(6, 'Gollum, Dead Marshes', 1931, '86', false),
  milestone(5, 'Bag End', 6422, 'home', true),
  milestone(4, 'The Old Forest', 300, 'not-a-curated-image', false),
];

export function makeYearInReviewData(
  overrides: Partial<YearInReviewResponse> = {},
): YearInReviewResponse {
  const base: YearInReviewResponse = {
    year: 2026,
    user: { username: 'Samwise', joinedAt: '2024-03-01T00:00:00.000Z' },
    journey: {
      totalKm: 1204.6,
      activeDays: 142,
      averageKmPerActiveDay: 8.5,
      bestStreak: 23,
      bestStreakStart: '2026-04-18',
      bestStreakEnd: '2026-05-10',
      longestWalk: {
        date: '2026-09-14',
        km: 32.4,
        endKm: 1592.6,
        milestones: [milestone(8, 'Cerin Amroth, Lórien', 1458, 'hill-of-cerin-amroth', false)],
      },
      firstWalkDate: '2026-01-03',
      lastWalkDate: '2026-12-29',
      monthly: MONTHLY,
      strongestMonth: { month: 5, km: 214.3 },
      weakestMonth: { month: 12, km: 25.6 },
    },
    route: {
      storyline: { slug: 'frodo-sam', title: 'The Road to Mount Doom', pathKey: 'fellowship' },
      startKm: 388,
      endKm: 1592.6,
      routeLengthKm: 6422.88,
      percent: 24.8,
      mountDoomKm: 2863.02,
      mountDoomPercent: 55.6,
      homePercent: null,
      startGoal: { id: 12, title: 'Weathertop', distance: 380, imageId: 'weathertop-camp' },
      endGoal: { id: 15, title: 'The Anduin', distance: 1580, imageId: null },
      nextGoal: { id: 16, title: 'Minas Morgul', distance: 1622.6, imageId: null, kmToGo: 30 },
    },
    treasures: {
      milestones: { total: 14, items: ART_MILESTONES },
      badges: {
        total: 12,
        items: [
          { slug: 'through-khazad-dum', name: 'Through Khazad-dûm', imageSlug: 'journey-through-khazad-dum', rankLabel: null, count: 1 },
          { slug: 'faithful-walker', name: 'Faithful Walker', imageSlug: 'challenge-faithful-walker--silver', rankLabel: 'silver', count: 2 },
          { slug: 'nazgul-outrun', name: 'Nazgûl Outrun', imageSlug: 'challenge-nazgul-outrun--gold', rankLabel: 'gold', count: 1 },
          { slug: 'weathertop-survivor', name: 'Weathertop Survivor', imageSlug: 'journey-frodo-sam-weathertop-survivor', rankLabel: null, count: 1 },
          { slug: 'steady-month', name: 'Steady Month', imageSlug: 'habit-steady-month--gold', rankLabel: 'gold', count: 3 },
          { slug: 'good-company', name: 'Good Company', imageSlug: 'community-good-company', rankLabel: null, count: 1 },
        ],
      },
    },
    fellowships: [
      { id: 1, name: 'The Fellowship of the Ring', yearKm: 640, userKm: 243, contributionPct: 38 },
    ],
    words: {
      count: 7,
      excerpt: {
        goalTitle: 'The Redhorn Pass',
        body: 'The snow on Caradhras was not the worst of it — the mountain itself seemed to be listening.',
      },
    },
    song: {
      contentId: 1,
      title: 'Sing Hey! for the Bath at Close of Day',
      body: "Sing hey! for the bath at close of day,\nthat washes the weary mud away!",
      authorAttribution: "Bilbo's bath song",
      goalTitle: 'Rivendell',
    },
    trials: { encountersCompleted: 2, campaignsJoined: 1, campaignsCompleted: 1 },
    community: { totalKm: 1_200_000, walkers: 1284, percentile: 78 },
  };

  return {
    ...base,
    ...overrides,
    user: { ...base.user, ...overrides.user },
    journey: { ...base.journey, ...overrides.journey },
    route: { ...base.route, ...overrides.route },
    treasures: {
      milestones: {
        ...base.treasures.milestones,
        ...overrides.treasures?.milestones,
      },
      badges: { ...base.treasures.badges, ...overrides.treasures?.badges },
    },
    trials: { ...base.trials, ...overrides.trials },
  };
}
