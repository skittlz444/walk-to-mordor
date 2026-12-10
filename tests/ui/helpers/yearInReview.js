// @ts-check
/**
 * Shared fixture and navigation helpers for the year-in-review Playwright specs.
 *
 * The API fixture keeps the data-dependent cards deterministic (the local D1
 * has no community aggregate and no curated journal/verse history for a fresh
 * test user). The /journey banner and /stats entry are exercised as real pages.
 */
const { navigateAuthenticated } = require('./common');

const POSTER_DIR = require('node:path').resolve(process.cwd(), 'test-results', 'year-in-review');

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

function milestone(id, title, distance, imageId, isMajor = false) {
  return { id, title, distance, special: isMajor ? title : null, imageId, isMajor };
}

// Curated art ids from YEAR_IN_ART_GROUPS; six distinct groups keep the card in
// the story, so every share target is reachable without seeded D1 data.
const ART_MILESTONES = [
  milestone(10, 'Mount Doom — Ring destroyed', 2863, 'destroy-ring-in-mount-doom', true),
  milestone(9, 'The Argonath', 2072, 'the-argonath', true),
  milestone(8, 'Cerin Amroth, Lórien', 1458, 'hill-of-cerin-amroth', false),
  milestone(7, "Helm's Deep", 3827, 'reach-helms-deep', true),
  milestone(6, 'Gollum, Dead Marshes', 1931, '86', false),
  milestone(5, 'Bag End', 6422, 'home', true),
  milestone(4, 'The Old Forest', 300, 'not-a-curated-image', false),
];

/** Deterministic API fixture with every optional section present. */
const FIXTURE = {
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
        {
          slug: 'through-khazad-dum',
          name: 'Through Khazad-dûm',
          imageSlug: 'journey-frodo-sam-through-khazad-dum',
          rankLabel: null,
          count: 1,
        },
        {
          slug: 'faithful-walker',
          name: 'Faithful Walker',
          imageSlug: 'habit-faithful-walker--silver',
          rankLabel: 'silver',
          count: 2,
        },
        {
          slug: 'nazgul-outrun',
          name: 'Nazgûl Outrun',
          imageSlug: 'challenge-nazgul-outrun--gold',
          rankLabel: 'gold',
          count: 1,
        },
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
  community: { totalKm: 1200000, walkers: 1284, percentile: 78 },
};

/** Deep-copy the fixture and apply a mutation for a state variant. */
function makeFixture(mutate) {
  const data = JSON.parse(JSON.stringify(FIXTURE));
  if (mutate) mutate(data);
  return data;
}

/**
 * Install browser hooks once per document:
 * - force the download fallback so Playwright can capture a real file;
 * - record every canvas string so poster copy can be asserted.
 */
async function installTestHooks(page) {
  await page.addInitScript(() => {
    if (window.__yirHooksInstalled) return;
    window.__yirHooksInstalled = true;

    try {
      Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true });
      Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined, configurable: true });
    } catch (_error) {
      // Some engines expose these as non-configurable; headless Chromium does not.
    }

    window.__yirFillText = [];
    const original = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function fillText(text, ...rest) {
      window.__yirFillText.push(String(text));
      return original.call(this, text, ...rest);
    };

    window.__yirFillRect = [];
    const originalFillRect = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function fillRect(x, y, width, height) {
      window.__yirFillRect.push({ x, y, width, height, fill: String(this.fillStyle) });
      return originalFillRect.call(this, x, y, width, height);
    };
  });
}

/** Serve the fixture for every year-in-review API request on this page. */
async function routeYearInReview(page, fixture = FIXTURE) {
  await page.route('**/api/year-in-review*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(fixture),
    });
  });
}

async function openStory(page, authToken, { fixture = FIXTURE, year = 2026 } = {}) {
  await installTestHooks(page);
  await routeYearInReview(page, fixture);
  await navigateAuthenticated(page, authToken, `/year-in-review?year=${year}`);
  await page.locator('.yir-title-card').waitFor({ state: 'visible', timeout: 15000 });
}

function activeSlide(page) {
  return page.locator('.yir-slide--active');
}

async function activeLabel(page) {
  return await activeSlide(page).getAttribute('aria-label');
}

/**
 * Advance with whichever control is rendered: desktop hides the bottom
 * Prev/Next buttons and shows the side arrows; mobile does the reverse.
 */
async function advance(page) {
  const arrow = page.locator('.yir-arrow--next');
  if (await arrow.isVisible()) {
    await arrow.click();
    return;
  }
  await page.locator('.yir-control--next').click();
}

async function goToStoryPage(page, title) {
  // The all-optional story has thirteen cards; leave room for slow mobile
  // projects to settle one transition per advance.
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const label = await activeLabel(page);
    if (label && label.includes(title)) return label;
    await advance(page);
    await page.waitForTimeout(80);
  }
  throw new Error(`Could not reach story page: ${title}`);
}

module.exports = {
  POSTER_DIR,
  FIXTURE,
  makeFixture,
  installTestHooks,
  routeYearInReview,
  openStory,
  activeSlide,
  activeLabel,
  goToStoryPage,
};
