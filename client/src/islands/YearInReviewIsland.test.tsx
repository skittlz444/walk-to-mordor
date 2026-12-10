import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  YearInReviewIsland,
  resolveYearInReviewStartPage,
} from './YearInReviewIsland';
import {
  buildYearInReviewCards,
  selectYearInArtImages,
} from '../components/year-in-review/cards';
import { ART_MILESTONES, makeYearInReviewData } from '../components/year-in-review/__tests__/fixtures';
import { shareYearInReviewPoster } from '../utils/yearInReviewShare';
import { captureCardPoster } from '../utils/cardPoster';
import { defaultViewMap } from '../stores/appStore';
import type { YearInReviewResponse } from '../utils/yearInReview';

vi.mock('../utils/yearInReviewShare', () => ({
  shareYearInReviewPoster: vi.fn(),
}));

vi.mock('../utils/cardPoster', () => ({
  captureCardPoster: vi.fn(),
}));

const shareMock = vi.mocked(shareYearInReviewPoster);
const captureMock = vi.mocked(captureCardPoster);

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function stubFetch(...responses: Response[]): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn();
  for (const response of responses) {
    fetchMock.mockResolvedValueOnce(response);
  }
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

async function renderLoaded(data: YearInReviewResponse) {
  stubFetch(jsonResponse(data));
  const view = render(<YearInReviewIsland />);
  await waitFor(() => {
    if (!view.container.querySelector('.yir-title-card')) {
      throw new Error('title card not rendered yet');
    }
  });
  return view;
}

function renderCard(data: YearInReviewResponse, id: ReturnType<typeof buildYearInReviewCards>[number]['id'], reducedMotion = false) {
  const card = buildYearInReviewCards(data).find((entry) => entry.id === id);
  if (!card) throw new Error(`missing card: ${id}`);
  const view = render(<>{card.render(() => {}, { reducedMotion })}</>);
  return { card, ...view };
}

function emptyYear(): YearInReviewResponse {
  const base = makeYearInReviewData();
  return makeYearInReviewData({
    journey: {
      ...base.journey,
      totalKm: 0,
      activeDays: 0,
      averageKmPerActiveDay: 0,
      bestStreak: 0,
      bestStreakStart: null,
      bestStreakEnd: null,
      longestWalk: null,
      firstWalkDate: null,
      lastWalkDate: null,
      monthly: Array.from({ length: 12 }, (_, index) => ({ month: index + 1, km: 0, activeDays: 0 })),
      strongestMonth: null,
      weakestMonth: null,
    },
    treasures: { milestones: { total: 0, items: [] }, badges: { total: 0, items: [] } },
    fellowships: [],
    words: null,
    song: null,
    trials: { encountersCompleted: 0, campaignsJoined: 0, campaignsCompleted: 0 },
    community: null,
  });
}

function activeSlide(container: HTMLElement): Element | null {
  return container.querySelector('.yir-slide--active');
}

beforeEach(() => {
  localStorage.setItem('sessionToken', 'test-token');
  shareMock.mockResolvedValue({ outcome: 'downloaded', fileName: 'poster.png' });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  localStorage.clear();
  defaultViewMap.value = false;
  window.history.pushState({}, '', '/year-in-review');
});

describe('resolveYearInReviewStartPage', () => {
  it('starts the story at the title except for the summary deep link', () => {
    expect(resolveYearInReviewStartPage('/year-in-review')).toBe('title');
    expect(resolveYearInReviewStartPage('/year-in-review/')).toBe('title');
    expect(resolveYearInReviewStartPage('/year-in-review/summary')).toBe('summary');
    expect(resolveYearInReviewStartPage('/year-in-review/summary/')).toBe('summary');
  });

  it('renders the story loading state before the response arrives on the deep link', () => {
    window.history.pushState({}, '', '/year-in-review/summary');
    const { getByText } = render(<YearInReviewIsland />);
    expect(getByText('Opening the Red Book…')).toBeTruthy();
    window.history.pushState({}, '', '/year-in-review');
  });
});

describe('loading, empty and error states', () => {
  it('shows the loading state while the request is in flight', () => {
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise(() => {})));
    const { getByText } = render(<YearInReviewIsland />);
    expect(getByText('Opening the Red Book…')).toBeTruthy();
  });

  it('shows an intentional empty state with no share actions', async () => {
    stubFetch(jsonResponse(emptyYear()));
    const { container, getByText } = render(<YearInReviewIsland />);

    await waitFor(() => expect(getByText('The Red Book has no chapter for 2026 yet.')).toBeTruthy());
    expect(getByText('Your first step writes the first line.')).toBeTruthy();
    expect(container.querySelector('a[href="/journey"]')).toBeTruthy();
    expect(container.querySelectorAll('.yir-share')).toHaveLength(0);
  });

  it('shows a retryable error without fabricated statistics', async () => {
    stubFetch(jsonResponse({ error: 'boom' }, 500));
    const { container, getByText } = render(<YearInReviewIsland />);

    await waitFor(() => expect(getByText('The pages are blank.')).toBeTruthy());
    expect(container.textContent).not.toContain('1,204.6');
    expect(getByText('Try again')).toBeTruthy();
  });

  it('retries a failed request and then renders the story', async () => {
    stubFetch(jsonResponse({ error: 'boom' }, 500), jsonResponse(makeYearInReviewData()));
    const { container, getByText } = render(<YearInReviewIsland />);

    await waitFor(() => expect(getByText('Try again')).toBeTruthy());
    fireEvent.click(getByText('Try again'));

    await waitFor(() => expect(container.querySelector('.yir-title-card')).toBeTruthy());
    expect(getByText('Chapter 2026')).toBeTruthy();
  });

  it('renders a 401 with a sign-in link alongside retry', async () => {
    stubFetch(jsonResponse({ error: 'Unauthorized' }, 401));
    const { container, getByText } = render(<YearInReviewIsland />);

    await waitFor(() => expect(getByText('Your session has expired. Sign in again to open the Red Book.')).toBeTruthy());
    expect(container.querySelector('a[href="/login"]')?.textContent).toBe('Sign in');
    expect(getByText('Try again')).toBeTruthy();
  });

  it('treats a malformed 200 as a retryable error instead of blanking the island', async () => {
    const broken = makeYearInReviewData() as unknown as Record<string, unknown>;
    delete broken.route;
    stubFetch(jsonResponse(broken), jsonResponse(makeYearInReviewData()));
    const { container, getByText } = render(<YearInReviewIsland />);

    await waitFor(() => expect(getByText('The pages are blank.')).toBeTruthy());
    expect(getByText('Try again')).toBeTruthy();
    expect(container.querySelector('a[href="/login"]')).toBeNull();

    fireEvent.click(getByText('Try again'));
    await waitFor(() => expect(container.querySelector('.yir-title-card')).toBeTruthy());
  });

  it('has no separate Summary link: the summary is a story card', async () => {
    const { container } = await renderLoaded(makeYearInReviewData());

    expect(container.querySelector('a[href^="/year-in-review/summary"]')).toBeNull();
    expect(container.querySelector('.yir-topline-actions')?.textContent).not.toContain('Summary');
  });
});

describe('summary deep link', () => {
  function openSummary(data: YearInReviewResponse) {
    window.history.pushState({}, '', '/year-in-review/summary?year=2026');
    const fetchMock = stubFetch(jsonResponse(data));
    const view = render(<YearInReviewIsland />);
    return { ...view, fetchMock };
  }

  it('opens the story with The Year, Bound card active and offers its poster', async () => {
    const { container, getByText, getByLabelText, fetchMock } = openSummary(makeYearInReviewData());

    await waitFor(() => expect(container.querySelector('.yir-slide--active .yir-summary-title')).toBeTruthy());

    expect(fetchMock).toHaveBeenCalledWith('/api/year-in-review?year=2026', expect.anything());
    expect(getByText('The Year, Bound')).toBeTruthy();
    expect(getByLabelText('Share The Year, Bound')).toBeTruthy();
    expect(activeSlide(container)?.getAttribute('aria-label')).toBe('11 of 12: The Year, Bound');
    expect(container.querySelector('.yir-stage .yir-topline .yir-progress')?.textContent).toBe('11 of 12');
    expect(container.querySelectorAll('.yir-card--dark')).toHaveLength(0);
    expect(activeSlide(container)?.querySelector('.yir-card--parchment')).toBeTruthy();
  });

  it('keeps carousel navigation from the deep link', async () => {
    const { container, getByText } = openSummary(makeYearInReviewData());

    await waitFor(() => expect(container.querySelector('.yir-slide--active .yir-summary-title')).toBeTruthy());
    fireEvent.click(getByText('Next'));

    expect(activeSlide(container)?.getAttribute('aria-label')).toBe('12 of 12: The Road Ahead');
    fireEvent.click(getByText('Prev'));
    expect(activeSlide(container)?.getAttribute('aria-label')).toBe('11 of 12: The Year, Bound');
  });

  it('exits to the journey when Escape is pressed', async () => {
    const assign = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        ...originalLocation,
        pathname: '/year-in-review/summary',
        search: '?year=2026',
        assign,
      },
    });
    // Keep the pathname the island reads in sync with the mocked location.
    window.history.pushState({}, '', '/year-in-review/summary?year=2026');

    try {
      stubFetch(jsonResponse(makeYearInReviewData()));
      const { container } = render(<YearInReviewIsland />);
      await waitFor(() => expect(container.querySelector('.yir-slide--active .yir-summary-title')).toBeTruthy());

      const stage = container.querySelector('[role="region"]') as HTMLElement;
      fireEvent.keyDown(stage, { key: 'Escape' });
      expect(assign).toHaveBeenCalledWith('/journey');
    } finally {
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: originalLocation,
      });
    }
  });

  it('exits to the map when the user default view is the map', async () => {
    const assign = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        ...originalLocation,
        pathname: '/year-in-review/summary',
        search: '?year=2026',
        assign,
      },
    });
    window.history.pushState({}, '', '/year-in-review/summary?year=2026');
    defaultViewMap.value = true;

    try {
      stubFetch(jsonResponse(makeYearInReviewData()));
      const { container } = render(<YearInReviewIsland />);
      await waitFor(() => expect(container.querySelector('.yir-slide--active .yir-summary-title')).toBeTruthy());

      const stage = container.querySelector('[role="region"]') as HTMLElement;
      fireEvent.keyDown(stage, { key: 'Escape' });
      expect(assign).toHaveBeenCalledWith('/map');
    } finally {
      defaultViewMap.value = false;
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: originalLocation,
      });
    }
  });

  it('shares the summary descriptor from the card', async () => {
    const { container, getByLabelText } = openSummary(makeYearInReviewData());

    await waitFor(() => expect(container.querySelector('.yir-slide--active .yir-summary-title')).toBeTruthy());
    fireEvent.click(getByLabelText('Share The Year, Bound'));

    await waitFor(() => expect(shareMock).toHaveBeenCalled());
    expect(shareMock.mock.calls[0][0]).toEqual({
      id: 'summary',
      title: 'The Year, Bound',
      year: 2026,
    });
  });

  it('offers no share action on an empty year', async () => {
    const { container, getByText } = openSummary(emptyYear());

    await waitFor(() => expect(getByText('The Red Book has no chapter for 2026 yet.')).toBeTruthy());
    expect(container.querySelectorAll('.yir-share')).toHaveLength(0);
    expect(container.querySelector('.yir-summary-title')).toBeNull();
  });

  it('retries a failed deep-link request and then renders the summary card', async () => {
    window.history.pushState({}, '', '/year-in-review/summary?year=2026');
    stubFetch(jsonResponse({ error: 'boom' }, 500), jsonResponse(makeYearInReviewData()));
    const { container, getByText } = render(<YearInReviewIsland />);

    await waitFor(() => expect(getByText('The pages are blank.')).toBeTruthy());
    fireEvent.click(getByText('Try again'));

    await waitFor(() => expect(container.querySelector('.yir-slide--active .yir-summary-title')).toBeTruthy());
  });
});

describe('title card', () => {
  it('renders the book, chapter, user name, cover art and seal advance', async () => {
    const { container, getByText, getByLabelText } = await renderLoaded(makeYearInReviewData());

    expect(getByText('The Red Book')).toBeTruthy();
    expect(getByText('Chapter 2026')).toBeTruthy();
    expect(container.textContent).toContain('Samwise');
    expect(container.querySelector('.yir-title-card img')?.getAttribute('src')).toContain('book-cover.webp');
    expect(getByLabelText('Open Chapter 2026')).toBeTruthy();
    expect(getByLabelText('Share The Red Book')).toBeTruthy();
    expect(getByText('Tap to open')).toBeTruthy();
  });

  it('uses the wax seal to advance the story', async () => {
    const { container, getByLabelText } = await renderLoaded(makeYearInReviewData());

    fireEvent.click(getByLabelText('Open Chapter 2026'));

    expect(activeSlide(container)?.getAttribute('aria-label')).toBe('1 of 12: Where the Road Began');
  });
});

describe('card sequence and progress', () => {
  it('builds all twelve story cards with renumbered Roman eyebrows', () => {
    const cards = buildYearInReviewCards(makeYearInReviewData());

    expect(cards.map((card) => card.id)).toEqual([
      'where-began', 'road', 'shape', 'rhythm', 'year-in-art',
      'treasures', 'fellowship', 'words', 'song', 'community', 'summary', 'road-ahead',
    ]);
    expect(cards[0].eyebrow).toBe('I · Where the Road Began');
    expect(cards[11].eyebrow).toBe('XII · The Road Ahead');
  });

  it('keeps The Year, Bound immediately before The Road Ahead', () => {
    const cards = buildYearInReviewCards(makeYearInReviewData());
    const summaryIndex = cards.findIndex((card) => card.id === 'summary');
    const roadAheadIndex = cards.findIndex((card) => card.id === 'road-ahead');

    expect(summaryIndex).toBeGreaterThan(-1);
    expect(summaryIndex).toBe(roadAheadIndex - 1);
    expect(cards[summaryIndex].title).toBe('The Year, Bound');
  });

  it('omits optional cards and renumbers without gaps', () => {
    const cards = buildYearInReviewCards(makeYearInReviewData({
      treasures: { milestones: { total: 1, items: [ART_MILESTONES[6]] }, badges: { total: 0, items: [] } },
      fellowships: [],
      words: null,
      song: null,
      community: null,
    }));

    expect(cards.map((card) => card.id)).toEqual([
      'where-began', 'road', 'shape', 'rhythm', 'treasures', 'summary', 'road-ahead',
    ]);
    expect(cards[6].eyebrow).toBe('VII · The Road Ahead');
  });

  it('renders every card on a parchment texture and alternates A/B', async () => {
    const { container } = await renderLoaded(makeYearInReviewData());

    expect(container.querySelectorAll('.yir-card')).toHaveLength(13);
    expect(container.querySelectorAll('.yir-card--parchment')).toHaveLength(13);
    expect(container.querySelectorAll('.yir-card--parchment-a')).toHaveLength(7);
    expect(container.querySelectorAll('.yir-card--parchment-b')).toHaveLength(6);
    expect(container.querySelectorAll('.yir-card--dark')).toHaveLength(0);
    expect(container.querySelector('.yir-title-card')?.classList.contains('yir-card--parchment-a')).toBe(true);
  });

  it('shows story progress as 1 of N, not the title cover', async () => {
    const { container, getByText } = await renderLoaded(makeYearInReviewData());

    expect(getByText('Opening')).toBeTruthy();
    fireEvent.click(getByText('Next'));

    expect(activeSlide(container)?.getAttribute('aria-label')).toBe('1 of 12: Where the Road Began');
    expect(getByText('1 of 12')).toBeTruthy();
  });

  it('renders partial data without an error banner', async () => {
    const data = makeYearInReviewData({
      treasures: { milestones: { total: 1, items: [ART_MILESTONES[6]] }, badges: { total: 0, items: [] } },
      fellowships: [],
      words: null,
      song: null,
      community: null,
    });
    const { container, getByText, queryByText } = await renderLoaded(data);

    fireEvent.click(getByText('Next'));
    expect(container.querySelectorAll('.yir-slide--active')).toHaveLength(1);
    expect(queryByText('The pages are blank.')).toBeNull();
    expect(container.textContent).toContain('1 of 7');
  });
});

describe('Where the Road Began', () => {
  it('names the start-of-year milestone and position', () => {
    const { container, getByText } = renderCard(makeYearInReviewData(), 'where-began');

    expect(getByText('You began at Weathertop.')).toBeTruthy();
    expect(container.textContent).toContain('388');
    expect(container.textContent).toContain('Your first step of the year: 3 January.');
    expect(container.querySelector('img')?.getAttribute('src')).toContain('weathertop-camp.webp');
  });

  it('uses the first-step variant when the reader joined this year', () => {
    const base = makeYearInReviewData();
    const { getByText, queryByText } = renderCard(makeYearInReviewData({
      user: { ...base.user, joinedAt: '2026-01-01T00:00:00.000Z' },
      route: { ...base.route, startKm: 0, startGoal: null },
    }), 'where-began');

    expect(getByText('Every road begins with a first step.')).toBeTruthy();
    expect(getByText('This is the first chapter of your journey.')).toBeTruthy();
    expect(queryByText('You already had 0 km on your feet.')).toBeNull();
  });

  it('does not treat a clamped start offset as a first year for a veteran', () => {
    const base = makeYearInReviewData();
    const { getByText, queryByText } = renderCard(makeYearInReviewData({
      route: { ...base.route, startKm: 0, startGoal: null },
    }), 'where-began');

    expect(getByText('You began on the road.')).toBeTruthy();
    expect(queryByText('This is the first chapter of your journey.')).toBeNull();
    expect(getByText(/You already had 0 km on your feet\./)).toBeTruthy();
  });
});

describe('The Road', () => {
  it('shows raw distance, the full-journey label and the outbound line', () => {
    const { container, getByText } = renderCard(makeYearInReviewData(), 'road');

    expect(container.textContent).toContain('1,204.6');
    expect(getByText('of the full journey')).toBeTruthy();
    expect(getByText('55.6% of the way to Mount Doom')).toBeTruthy();
    expect(container.querySelector('.yir-route-map')).toBeTruthy();
    expect(container.querySelector('.yir-route-line')).toBeTruthy();
    expect(container.querySelector('.yir-art--map')).toBeNull();
    expect(container.querySelector('.yir-art--map-return')).toBeNull();
  });

  it('labels each end of the road with its year position in km, not dates', () => {
    const { container, getByText, queryByText } = renderCard(makeYearInReviewData(), 'road');

    expect(getByText('Weathertop')).toBeTruthy();
    expect(getByText('The Anduin')).toBeTruthy();
    expect(getByText('Start · 388 km')).toBeTruthy();
    expect(getByText('End · 1,592.6 km')).toBeTruthy();
    expect(container.textContent).not.toContain('3 January');
    expect(container.textContent).not.toContain('29 December');
    expect(queryByText(/January|December/)).toBeNull();
    expect(container.querySelector('.yir-route-map svg')).toBeTruthy();
  });

  it('omits the Mount Doom secondary line when the storyline has no Mount Doom goal', () => {
    const base = makeYearInReviewData();
    const { container } = renderCard(makeYearInReviewData({
      route: { ...base.route, mountDoomKm: null, mountDoomPercent: null, homePercent: null },
    }), 'road');

    expect(container.textContent).toContain('of the full journey');
    expect(container.textContent).not.toContain('of the way to Mount Doom');
    expect(container.textContent).not.toContain('of the way home');
  });

  it('switches to the return map and home percentage after Mount Doom', () => {
    const base = makeYearInReviewData();
    const { container, getByText } = renderCard(makeYearInReviewData({
      route: { ...base.route, homePercent: 5.4, mountDoomPercent: 100 },
    }), 'road');

    expect(getByText('5.4% of the way home')).toBeTruthy();
    expect(container.querySelector('.yir-route-map--return')).toBeTruthy();
  });

  it('shows the crossing callout only when Mount Doom is crossed this year', () => {
    const base = makeYearInReviewData();
    const crossed = renderCard(makeYearInReviewData({
      route: {
        ...base.route,
        startKm: 2000,
        endKm: 3000,
        percent: 46.7,
        mountDoomPercent: 100,
        homePercent: 3.9,
      },
    }), 'road');

    expect(crossed.getByText('Mount Doom reached this year. The Ring was destroyed.')).toBeTruthy();
    expect(crossed.container.textContent).toContain('km since Mount Doom');
    cleanup();

    const before = renderCard(makeYearInReviewData({
      route: { ...base.route, startKm: 388, endKm: 1592.6 },
    }), 'road');
    expect(before.queryByText('Mount Doom reached this year. The Ring was destroyed.')).toBeNull();
  });

  it('keeps a charted road when no goal has been reached', () => {
    const base = makeYearInReviewData();
    const { getByText, queryByText } = renderCard(makeYearInReviewData({
      route: { ...base.route, startGoal: null, endGoal: null },
    }), 'road');

    expect(getByText('The year you walked')).toBeTruthy();
    expect(queryByText('The road is not charted yet.')).toBeNull();
    expect(getByText('You began at the road and ended at the road.')).toBeTruthy();
  });

  it('renders the goal-less empty road copy', () => {
    const base = makeYearInReviewData();
    const { container, getByText, queryByText } = renderCard(makeYearInReviewData({
      route: {
        ...base.route,
        routeLengthKm: 0,
        percent: 0,
        mountDoomKm: null,
        mountDoomPercent: null,
        homePercent: null,
        startGoal: null,
        endGoal: null,
        nextGoal: null,
      },
    }), 'road');

    expect(getByText('The road is not charted yet.')).toBeTruthy();
    expect(queryByText('of the full journey')).toBeNull();
    expect(container.textContent).toContain('When the road is charted, your steps will appear here.');
  });
});

describe('The Shape', () => {
  it('renders twelve zero-filled months and the strongest/quietest copy', () => {
    const { container, getByText } = renderCard(makeYearInReviewData(), 'shape');

    expect(container.querySelectorAll('.yir-month-bar')).toHaveLength(12);
    expect(getByText('May was your longest march')).toBeTruthy();
    expect(getByText('December was a quiet close to a loud year.')).toBeTruthy();
    expect(container.textContent).toContain('Strongest · May');
    expect(container.textContent).toContain('Quietest · December');
  });

  it('omits the quietest line when only one month was active', () => {
    const base = makeYearInReviewData();
    const monthly = base.journey.monthly.map((month) => month.month === 5
      ? { month: 5, km: 214.3, activeDays: 20 }
      : { month: month.month, km: 0, activeDays: 0 });
    const { container, getByText, queryByText } = renderCard(makeYearInReviewData({
      journey: {
        ...base.journey,
        monthly,
        strongestMonth: { month: 5, km: 214.3 },
        weakestMonth: { month: 5, km: 214.3 },
      },
    }), 'shape');

    expect(getByText('One month carried the whole year.')).toBeTruthy();
    expect(queryByText(/Quietest/)).toBeNull();
    expect(container.textContent).toContain('One month, one road');
  });

  it('renders the no-data variant', () => {
    const base = makeYearInReviewData();
    const { getByText } = renderCard(makeYearInReviewData({
      journey: {
        ...base.journey,
        monthly: Array.from({ length: 12 }, (_, index) => ({ month: index + 1, km: 0, activeDays: 0 })),
        strongestMonth: null,
        weakestMonth: null,
      },
    }), 'shape');

    expect(getByText('The year has no shape yet.')).toBeTruthy();
    expect(getByText('No days on the road yet. The months are still blank.')).toBeTruthy();
  });
});

describe('Rhythm', () => {
  it('reports the streak, average, longest day and active months', () => {
    const { container, getByText } = renderCard(makeYearInReviewData(), 'rhythm');

    expect(getByText('142 days on the road')).toBeTruthy();
    expect(container.textContent).toContain('8.5');
    expect(container.textContent).toContain('18 April');
    expect(container.textContent).toContain('10 May');

    const labels = Array.from(container.querySelectorAll('.yir-stat-label'))
      .map((label) => label.textContent);
    expect(labels).toEqual(['Best streak', 'Average day · km', 'Longest day · km', 'Active months']);
    const values = Array.from(container.querySelectorAll('.yir-stat-value'))
      .map((value) => value.textContent);
    expect(values).toEqual(['23', '8.5', '32.4', '12']);
    expect(container.textContent).not.toContain('First step');
    expect(container.textContent).not.toContain('Last step');
    expect(container.querySelectorAll('.yir-stat-value--date')).toHaveLength(0);
    expect(container.textContent).not.toMatch(/walks logged/i);
  });

  it('is the single cadence card: the separate Big Day card stays retired', () => {
    const cards = buildYearInReviewCards(makeYearInReviewData());

    expect(cards.some((card) => card.id === 'rhythm')).toBe(true);
    expect(cards.some((card) => (card.id as string) === 'big-day')).toBe(false);
  });

  it('fills the lower half with the longest day date, distance, milestone and art', () => {
    const { container, getByText } = renderCard(makeYearInReviewData(), 'rhythm');

    expect(getByText('14 September 2026 · Longest day')).toBeTruthy();
    expect(container.querySelector('.yir-rhythm-day-km')?.textContent).toContain('32.4');
    expect(container.querySelector('.yir-rhythm-day-title')?.textContent).toBe('Cerin Amroth, Lórien');
    expect(container.querySelector('.yir-art--strip')).toBeTruthy();
    expect(container.querySelector('.yir-art--feature')).toBeNull();
  });

  it('falls back to a typographic lower half when no milestone was crossed', () => {
    const base = makeYearInReviewData();
    const { container, queryByText } = renderCard(makeYearInReviewData({
      journey: {
        ...base.journey,
        longestWalk: { ...base.journey.longestWalk!, milestones: [] },
      },
    }), 'rhythm');

    expect(container.textContent).toContain('14 September 2026');
    expect(container.textContent).toContain('32.4');
    expect(container.querySelector('.yir-rhythm-day--type')).toBeTruthy();
    expect(container.querySelector('.yir-art--strip')).toBeNull();
    expect(queryByText(/carried you past/i)).toBeNull();
  });

  it('renders the no-data cadence and longest-day copy', () => {
    const base = makeYearInReviewData();
    const { container } = renderCard(makeYearInReviewData({
      journey: {
        ...base.journey,
        activeDays: 0,
        bestStreak: 0,
        bestStreakStart: null,
        bestStreakEnd: null,
        longestWalk: null,
      },
    }), 'rhythm');

    expect(container.textContent).toContain('No days on the road yet.');
    expect(container.textContent).toContain('Your first step will set the rhythm.');
    expect(container.textContent).toContain('No single day stands out yet. The next one could be yours.');
    expect(container.querySelector('.yir-rhythm-day--type')).toBeTruthy();
    expect(container.querySelector('.yir-art--strip')).toBeNull();
  });
});

describe('The Year in Art', () => {
  it('selects one curated image per group, major first', () => {
    const selected = selectYearInArtImages([
      { ...ART_MILESTONES[2], isMajor: false },
      { ...ART_MILESTONES[1], isMajor: true },
      { ...ART_MILESTONES[3], isMajor: false },
    ]);

    expect(selected[0].imageId).toBe('the-argonath');
    expect(selected.map((image) => image.group)).toEqual(['landmark', 'forest', 'fortress']);
  });

  it('orders candidates by the approved primary pool before major status', () => {
    const selected = selectYearInArtImages([
      { ...ART_MILESTONES[3], isMajor: true },
      { ...ART_MILESTONES[1], isMajor: false },
    ]);

    expect(selected.map((image) => image.imageId)).toEqual([
      'the-argonath',
      'reach-helms-deep',
    ]);
  });

  it('balances selection across thirds of the traversed distance', () => {
    const selected = selectYearInArtImages([
      { ...ART_MILESTONES[0], distance: 280 },
      { ...ART_MILESTONES[1], distance: 282 },
      { ...ART_MILESTONES[2], distance: 284 },
      { ...ART_MILESTONES[3], distance: 286 },
      { ...ART_MILESTONES[4], distance: 288 },
      { ...ART_MILESTONES[5], distance: 290 },
      { ...ART_MILESTONES[5], imageId: 'camp-atop-hollin-ridge', distance: 10 },
    ], { startKm: 0, endKm: 300 });

    expect(selected).toHaveLength(6);
    expect(new Set(selected.map((image) => image.group)).size).toBe(6);
    expect(selected.some((image) => image.imageId === 'camp-atop-hollin-ridge')).toBe(true);
    expect(selected.some((image) => image.imageId === 'home')).toBe(false);
  });

  it('renders a 2×3 grid for six images and a 2×2 grid for five or four', () => {
    const base = makeYearInReviewData();
    const six = renderCard(makeYearInReviewData({
      treasures: { ...base.treasures, milestones: { total: 6, items: ART_MILESTONES.slice(0, 6) } },
    }), 'year-in-art');
    expect(six.container.querySelector('.yir-art-grid')).toBeTruthy();
    expect(six.container.querySelector('.yir-art-grid--2x2')).toBeNull();
    expect(six.container.querySelectorAll('.yir-art-grid .yir-art')).toHaveLength(6);
    cleanup();

    const five = renderCard(makeYearInReviewData({
      treasures: { ...base.treasures, milestones: { total: 5, items: ART_MILESTONES.slice(0, 5) } },
    }), 'year-in-art');
    expect(five.container.querySelector('.yir-art-grid--2x2')).toBeTruthy();
    expect(five.container.querySelectorAll('.yir-art-grid .yir-art')).toHaveLength(5);
    cleanup();

    const four = renderCard(makeYearInReviewData({
      treasures: { ...base.treasures, milestones: { total: 4, items: ART_MILESTONES.slice(0, 4) } },
    }), 'year-in-art');
    expect(four.container.querySelector('.yir-art-grid--2x2')).toBeTruthy();
    expect(four.container.querySelectorAll('.yir-art-grid .yir-art')).toHaveLength(4);
  });

  it('wraps each painting in a button that opens the full-screen viewer', () => {
    const openArt = vi.fn();
    const card = buildYearInReviewCards(makeYearInReviewData())
      .find((entry) => entry.id === 'year-in-art');
    if (!card) throw new Error('missing year-in-art card');
    const { container } = render(<>{card.render(() => {}, { openArt })}</>);

    const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>('.yir-art-open'));
    expect(buttons).toHaveLength(6);
    expect(buttons[0].getAttribute('type')).toBe('button');
    expect(buttons[0].getAttribute('aria-label'))
      .toBe('Open Mount Doom — Ring destroyed full screen');
    // The button is the grid item, and the art fills the cell inside it.
    expect(buttons[0].querySelector('.yir-art')).toBeTruthy();

    fireEvent.click(buttons[0]);
    expect(openArt).toHaveBeenCalledTimes(1);
    expect(openArt.mock.calls[0][0]).toMatchObject({
      imageId: 'destroy-ring-in-mount-doom',
      label: 'Mount Doom — Ring destroyed',
    });
    expect(openArt.mock.calls[0][1]).toBe(buttons[0]);
  });

  it('omits the card below the four-image threshold', () => {
    const base = makeYearInReviewData();
    const cards = buildYearInReviewCards(makeYearInReviewData({
      treasures: { ...base.treasures, milestones: { total: 3, items: ART_MILESTONES.slice(0, 3) } },
    }));

    expect(cards.some((card) => card.id === 'year-in-art')).toBe(false);
  });
});

describe('Treasures, Fellowship, Words, Song and Community', () => {
  it('shows badges, milestone count and the compact trials line', () => {
    const { container, getByText } = renderCard(makeYearInReviewData(), 'treasures');

    expect(getByText('A year of small victories.')).toBeTruthy();
    expect(container.querySelectorAll('.yir-badge')).toHaveLength(6);
    expect(container.querySelectorAll('.yir-badge-row')).toHaveLength(1);
    expect(container.textContent).toContain('12');
    expect(container.textContent).toContain('14');
    expect(container.querySelector('.yir-trials-line')?.textContent).toContain('encounters completed');
  });

  it('caps the badge grid at six so the extra row of three stays inside the card', () => {
    const base = makeYearInReviewData();
    const { container } = renderCard(makeYearInReviewData({
      treasures: {
        milestones: base.treasures.milestones,
        badges: {
          total: 20,
          items: Array.from({ length: 7 }, (_, index) => ({
            slug: `badge-${index}`,
            name: `Badge ${index}`,
            imageSlug: null,
            rankLabel: null,
            count: 1,
          })),
        },
      },
    }), 'treasures');

    expect(container.querySelectorAll('.yir-badge')).toHaveLength(6);
    expect(container.querySelector('.yir-badge-row')?.textContent).not.toContain('Badge 6');
  });

  it('renders four badges in the three-column row without placeholder slots', () => {
    const base = makeYearInReviewData();
    const { container } = renderCard(makeYearInReviewData({
      treasures: {
        milestones: base.treasures.milestones,
        badges: { total: 4, items: base.treasures.badges.items.slice(0, 4) },
      },
    }), 'treasures');

    // One row keeps the three-column grid, so four discs leave two cells empty
    // rather than filling them; the Playwright spec measures the columns/rows.
    const rows = container.querySelectorAll('.yir-badge-row');
    expect(rows).toHaveLength(1);
    const slots = Array.from(rows[0].children);
    expect(slots).toHaveLength(4);
    expect(rows[0].querySelectorAll('.yir-badge-disc')).toHaveLength(4);
    expect(Array.from(rows[0].querySelectorAll('.yir-badge > span')).map((label) => label.textContent))
      .toEqual([
        'Through Khazad-dûm',
        'Faithful Walker',
        'Nazgûl Outrun',
        'Weathertop Survivor',
      ]);
    // Every slot is a real badge with a disc and a label — no empty fillers.
    expect(slots.every((slot) => slot.classList.contains('yir-badge'))).toBe(true);
    expect(slots.every((slot) => slot.querySelector('.yir-badge-disc')
      && slot.querySelector('span')?.textContent?.trim())).toBe(true);
    // Content after the partial row still renders; nothing is dropped.
    expect(container.querySelectorAll('.yir-stat')).toHaveLength(3);
    expect(container.querySelector('.yir-trials-line')).toBeTruthy();
    expect(container.querySelector('.yir-footer')?.textContent).toContain('Treasures of 2026');
  });

  it('uses singular forms and a separator in the compact trials line', () => {
    const { container } = renderCard(makeYearInReviewData({
      trials: { encountersCompleted: 1, campaignsJoined: 1, campaignsCompleted: 1 },
    }), 'treasures');

    const line = container.querySelector('.yir-trials-line')?.textContent ?? '';
    expect(line.trim()).toBe('1 encounter completed · 1 campaign completed');
    expect(line).not.toContain('2 ·');
    expect(line).not.toContain('encounters completed');
    expect(line).not.toContain('campaigns completed');
  });

  it('shows the quiet-year message when nothing was earned', () => {
    const { container, getByText, queryByText } = renderCard(makeYearInReviewData({
      treasures: { milestones: { total: 0, items: [] }, badges: { total: 0, items: [] } },
      trials: { encountersCompleted: 0, campaignsJoined: 0, campaignsCompleted: 0 },
    }), 'treasures');

    expect(getByText('A quiet year in the margins.')).toBeTruthy();
    expect(getByText('Your next treasure is still ahead.')).toBeTruthy();
    expect(queryByText(/encounters completed/)).toBeNull();
    expect(container.querySelector('.yir-badge-row')).toBeNull();
  });

  it('omits the trials line when no trial exists', () => {
    const { container } = renderCard(makeYearInReviewData({
      trials: { encountersCompleted: 0, campaignsJoined: 0, campaignsCompleted: 0 },
    }), 'treasures');

    expect(container.querySelector('.yir-trials-line')).toBeNull();
  });

  it('counts a joined but uncompleted campaign in the Trials stat', () => {
    const { container, getByText } = renderCard(makeYearInReviewData({
      treasures: { milestones: { total: 1, items: [ART_MILESTONES[6]] }, badges: { total: 0, items: [] } },
      trials: { encountersCompleted: 0, campaignsJoined: 1, campaignsCompleted: 0 },
    }), 'treasures');

    expect(container.querySelectorAll('.yir-stat-value')[2].textContent).toBe('1');
    expect(getByText(/1 campaign joined/)).toBeTruthy();
  });

  it('counts a campaign completed this year even when it was joined in a previous year', () => {
    const { container, getByText } = renderCard(makeYearInReviewData({
      treasures: { milestones: { total: 1, items: [ART_MILESTONES[6]] }, badges: { total: 0, items: [] } },
      trials: { encountersCompleted: 0, campaignsJoined: 0, campaignsCompleted: 1 },
    }), 'treasures');

    // The line reports the completion, so the tile must report it too.
    expect(container.querySelectorAll('.yir-stat-value')[2].textContent).toBe('1');
    expect(getByText('1 campaign completed')).toBeTruthy();
  });

  it('shows fellowship name and aggregate distance only', () => {
    const { container } = renderCard(makeYearInReviewData(), 'fellowship');

    expect(container.textContent).toContain('The Fellowship of the Ring');
    expect(container.textContent).toContain('640');
    expect(container.textContent).toContain('38%');
    expect(container.textContent).not.toContain('Samwise');
  });

  it('centres the fellowship composition and fills the contribution bar', () => {
    const { container } = renderCard(makeYearInReviewData(), 'fellowship');

    const composition = container.querySelector('.yir-fellowship');
    expect(composition).toBeTruthy();
    expect(composition?.querySelector('.yir-fellowship-total')?.textContent).toContain('640');
    expect(composition?.querySelector('.yir-fellowship-percent')?.textContent).toBe('38%');
    expect(composition?.querySelector('.yir-party-name')?.textContent)
      .toBe('The Fellowship of the Ring');

    const fill = composition?.querySelector<HTMLElement>('.yir-contribution-bar > span');
    expect(fill?.style.width).toBe('38%');
  });

  it('renders the journal count and excerpt', () => {
    const { container, getByText } = renderCard(makeYearInReviewData(), 'words');

    expect(getByText('You left 7 entries in the margins.')).toBeTruthy();
    expect(container.textContent).toContain('the mountain itself seemed to be listening');
    expect(container.textContent).toContain('The Redhorn Pass');
  });

  it('sanitizes the song body and includes title, attribution and source goal', () => {
    const base = makeYearInReviewData();
    const { container, getByText } = renderCard(makeYearInReviewData({
      song: {
        ...base.song!,
        body: 'Sing hey! <script>alert(1)</script> for the bath at close of day.',
      },
    }), 'song');

    expect(getByText('Sing Hey! for the Bath at Close of Day')).toBeTruthy();
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('Sing hey!');
    expect(container.textContent).toContain("Bilbo's bath song");
    expect(container.textContent).toContain('Rivendell');
  });

  it('makes the verse the dominant centred content of the song card', () => {
    const { container } = renderCard(makeYearInReviewData(), 'song');

    const composition = container.querySelector('.yir-song');
    expect(composition).toBeTruthy();
    const quote = composition?.querySelector('.yir-quote--dominant');
    expect(quote).toBeTruthy();
    expect(quote?.textContent).toContain('Sing hey!');
    // The verse carries the card; no leftover filler block under it.
    expect(composition?.querySelector('.yir-card-fill')).toBeNull();
    expect(composition?.querySelector('.yir-quote-source')?.textContent)
      .toBe("Bilbo's bath song");
  });

  it('shows community totals, the derived roads-to-Mordor line and percentile', () => {
    const { container, getByText } = renderCard(makeYearInReviewData(), 'community');

    expect(getByText('Together, we covered 1.2M km.')).toBeTruthy();
    expect(container.textContent).toContain('1,284 walkers');
    expect(container.textContent).toContain('419 roads to Mordor');
    expect(getByText('You walked farther than 78% of them')).toBeTruthy();
  });

  it('omits the percentile when it is unavailable', () => {
    const base = makeYearInReviewData();
    const { container, queryByText } = renderCard(makeYearInReviewData({
      community: { ...base.community!, percentile: null },
    }), 'community');

    expect(container.textContent).toContain('419 roads to Mordor');
    expect(queryByText(/walked farther than/)).toBeNull();
  });
});

describe('The Road Ahead', () => {
  it('shows the next goal and kilometres until the next rest with a return action', () => {
    const { container, getByText } = renderCard(makeYearInReviewData(), 'road-ahead');

    expect(getByText('The road goes ever on.')).toBeTruthy();
    expect(container.textContent).toContain('Minas Morgul');
    expect(container.textContent).toContain('30');
    expect(getByText('km until the next rest')).toBeTruthy();
    expect(container.textContent).not.toContain('km to go');
    expect(container.querySelector('a[href="/journey"]')).toBeTruthy();
    expect(container.querySelector('.yir-sunrise')).toBeTruthy();
  });

  it('returns to the user default view, journey or map', () => {
    const journey = renderCard(makeYearInReviewData(), 'road-ahead');
    const journeyCta = journey.container.querySelector('.yir-state-cta');
    expect(journeyCta?.getAttribute('href')).toBe('/journey');
    expect(journeyCta?.textContent).toBe('Return to the journey');
    expect(journey.container.textContent).toContain('Return to the journey and keep walking.');
    cleanup();

    defaultViewMap.value = true;
    const map = renderCard(makeYearInReviewData(), 'road-ahead');
    const mapCta = map.container.querySelector('.yir-state-cta');
    expect(mapCta?.getAttribute('href')).toBe('/map');
    expect(mapCta?.textContent).toBe('Return to the map');
    expect(map.container.textContent).toContain('Return to the map and keep walking.');
  });

  it('renders the goal-less and end-of-route variants', () => {
    const base = makeYearInReviewData();
    const goalLess = renderCard(makeYearInReviewData({
      route: { ...base.route, routeLengthKm: 0, nextGoal: null, startGoal: null, endGoal: null },
    }), 'road-ahead');
    expect(goalLess.getByText('The road ahead is unwritten.')).toBeTruthy();
    cleanup();

    const finished = renderCard(makeYearInReviewData({
      route: { ...base.route, nextGoal: null, routeLengthKm: 6422.88 },
    }), 'road-ahead');
    expect(finished.getByText('You have walked the whole road.')).toBeTruthy();
  });
});

describe('navigation and accessibility', () => {
  it('points the top-bar Exit at the user default view and reacts to the preference', async () => {
    const { container } = await renderLoaded(makeYearInReviewData());
    const exitHref = () => container
      .querySelector('.yir-topline .yir-control--icon')
      ?.getAttribute('href');
    const cta = () => container.querySelector('.yir-state-cta');

    expect(exitHref()).toBe('/journey');
    expect(cta()?.getAttribute('href')).toBe('/journey');
    expect(cta()?.textContent).toBe('Return to the journey');
    defaultViewMap.value = true;
    await waitFor(() => expect(exitHref()).toBe('/map'));
    await waitFor(() => expect(cta()?.getAttribute('href')).toBe('/map'));
    expect(cta()?.textContent).toBe('Return to the map');
    defaultViewMap.value = false;
    await waitFor(() => expect(exitHref()).toBe('/journey'));
    await waitFor(() => expect(cta()?.getAttribute('href')).toBe('/journey'));
    expect(cta()?.textContent).toBe('Return to the journey');
  });

  it('labels slides and hides inactive ones', async () => {
    const { container } = await renderLoaded(makeYearInReviewData());
    const slides = container.querySelectorAll('.yir-slide');

    expect(slides).toHaveLength(13);
    expect(slides[0].getAttribute('aria-roledescription')).toBe('slide');
    expect(slides[0].getAttribute('aria-label')).toBe('Opening: The Red Book');
    expect(slides[0].hasAttribute('inert')).toBe(false);
    expect(slides[1].getAttribute('aria-hidden')).toBe('true');
    expect(slides[1].hasAttribute('inert')).toBe(true);
    expect(container.querySelector('[role="region"]')?.getAttribute('aria-label')).toBeTruthy();
    expect(container.querySelector('[aria-live="polite"]')).toBeTruthy();
    await waitFor(() => {
      expect(document.activeElement).toBe(container.querySelector('[role="region"]'));
    });
  });

  it('supports Arrow keys, Home, End and Escape', async () => {
    const assign = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        ...originalLocation,
        pathname: originalLocation.pathname,
        search: originalLocation.search,
        assign,
      },
    });

    try {
      const { container } = await renderLoaded(makeYearInReviewData());
      const region = container.querySelector('[role="region"]') as HTMLElement;

      fireEvent.keyDown(region, { key: 'ArrowRight' });
      expect(activeSlide(container)?.getAttribute('aria-label')).toBe('1 of 12: Where the Road Began');
      fireEvent.keyDown(region, { key: 'ArrowRight' });
      expect(activeSlide(container)?.getAttribute('aria-label')).toBe('2 of 12: The Road');
      fireEvent.keyDown(region, { key: 'ArrowLeft' });
      expect(activeSlide(container)?.getAttribute('aria-label')).toBe('1 of 12: Where the Road Began');
      fireEvent.keyDown(region, { key: 'End' });
      expect(activeSlide(container)?.getAttribute('aria-label')).toBe('12 of 12: The Road Ahead');
      fireEvent.keyDown(region, { key: 'Home' });
      expect(activeSlide(container)?.getAttribute('aria-label')).toBe('Opening: The Red Book');
      fireEvent.keyDown(region, { key: 'Escape' });
      expect(assign).toHaveBeenCalledWith('/journey');
    } finally {
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: originalLocation,
      });
    }
  });

  it('advances on a horizontal swipe and ignores a vertical scroll', async () => {
    const { container } = await renderLoaded(makeYearInReviewData());
    const region = container.querySelector('[role="region"]') as HTMLElement;

    fireEvent.touchStart(region, { touches: [{ clientX: 220, clientY: 120 }] });
    fireEvent.touchEnd(region, { changedTouches: [{ clientX: 100, clientY: 140 }] });
    expect(activeSlide(container)?.getAttribute('aria-label')).toBe('1 of 12: Where the Road Began');

    fireEvent.touchStart(region, { touches: [{ clientX: 220, clientY: 120 }] });
    fireEvent.touchEnd(region, { changedTouches: [{ clientX: 210, clientY: 420 }] });
    expect(activeSlide(container)?.getAttribute('aria-label')).toBe('1 of 12: Where the Road Began');
  });

  it('advances when the card is tapped outside interactive controls', async () => {
    const { container, getByLabelText } = await renderLoaded(makeYearInReviewData());
    const card = activeSlide(container)?.querySelector('.yir-card') as HTMLElement;

    fireEvent.click(card);
    expect(activeSlide(container)?.getAttribute('aria-label')).toBe('1 of 12: Where the Road Began');

    fireEvent.click(getByLabelText('Share Where the Road Began'));
    expect(activeSlide(container)?.getAttribute('aria-label')).toBe('1 of 12: Where the Road Began');
  });

  it('disables navigation at the first and last pages', async () => {
    const { container, getByText } = await renderLoaded(makeYearInReviewData());
    const prev = getByText('Prev') as HTMLButtonElement;
    expect(prev.disabled).toBe(true);

    const region = container.querySelector('[role="region"]') as HTMLElement;
    fireEvent.keyDown(region, { key: 'End' });
    expect((getByText('Next') as HTMLButtonElement).disabled).toBe(true);
  });

  it('renders labelled desktop side arrows that reuse the navigation handlers', async () => {
    const { container, getByLabelText } = await renderLoaded(makeYearInReviewData());
    const prev = getByLabelText('Previous page') as HTMLButtonElement;
    const next = getByLabelText('Next page') as HTMLButtonElement;

    expect(container.querySelectorAll('.yir-arrow')).toHaveLength(2);
    expect(prev.disabled).toBe(true);
    expect(next.disabled).toBe(false);

    fireEvent.click(next);
    expect(activeSlide(container)?.getAttribute('aria-label')).toBe('1 of 12: Where the Road Began');

    fireEvent.click(prev);
    expect(activeSlide(container)?.getAttribute('aria-label')).toBe('Opening: The Red Book');
    expect(prev.disabled).toBe(true);
  });

  it('marks the outgoing slide as leaving for the cross-fade', async () => {
    const { container, getByText } = await renderLoaded(makeYearInReviewData());
    const slides = Array.from(container.querySelectorAll('.yir-slide'));

    fireEvent.click(getByText('Next'));

    expect(slides[0].classList.contains('yir-slide--leaving')).toBe(true);
    expect(slides[0].classList.contains('yir-slide--active')).toBe(false);
    await waitFor(() => expect(slides[0].classList.contains('yir-slide--leaving')).toBe(false));
  });

  it('opens a painting full screen without advancing the story', async () => {
    const { container, getByText, getByRole, queryByRole } = await renderLoaded(makeYearInReviewData());
    for (let step = 0; step < 5; step += 1) fireEvent.click(getByText('Next'));
    const slide = activeSlide(container);
    expect(slide?.getAttribute('aria-label')).toBe('5 of 12: The Year in Art');

    const trigger = slide?.querySelector<HTMLButtonElement>('.yir-art-open');
    if (!trigger) throw new Error('painting button missing');
    fireEvent.click(trigger);

    const dialog = getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.textContent).toContain('Mount Doom');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Close painting');
    expect(activeSlide(container)?.getAttribute('aria-label')).toBe('5 of 12: The Year in Art');

    // The stage must not page through while the dialog owns the screen.
    const region = container.querySelector('[role="region"]') as HTMLElement;
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    expect(activeSlide(container)?.getAttribute('aria-label')).toBe('5 of 12: The Year in Art');

    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(queryByRole('dialog')).toBeNull();
    expect(activeSlide(container)?.getAttribute('aria-label')).toBe('5 of 12: The Year in Art');
    expect(document.activeElement).toBe(trigger);
  });

  it('draws the walked route on map tiles rather than the static fragment', async () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    const { container } = await renderLoaded(makeYearInReviewData());
    const region = container.querySelector('[role="region"]') as HTMLElement;

    fireEvent.keyDown(region, { key: 'ArrowRight' });
    fireEvent.keyDown(region, { key: 'ArrowRight' });

    const slide = activeSlide(container);
    expect(slide?.querySelector('.yir-route-map svg')).toBeTruthy();
    expect(slide?.querySelector('polyline.yir-route-line')).toBeTruthy();
    expect(slide?.querySelector('.yir-art--map')).toBeNull();
  });
});

describe('per-page sharing', () => {
  it('exposes a share action on every page, including the title and Road Ahead', async () => {
    const { container } = await renderLoaded(makeYearInReviewData());
    const buttons = Array.from(container.querySelectorAll('button.yir-share'));

    expect(buttons).toHaveLength(13);
    expect(buttons[0].getAttribute('aria-label')).toBe('Share The Red Book');
    expect(buttons.some((button) => button.getAttribute('aria-label') === 'Share The Road Ahead')).toBe(true);
    buttons.forEach((button) => {
      expect(button.getAttribute('aria-label')).toMatch(/^Share .+/);
      expect(button.querySelectorAll('svg circle')).toHaveLength(3);
    });
  });

  it('announces a successful download and a native share', async () => {
    const { getByLabelText, getByText } = await renderLoaded(makeYearInReviewData());

    fireEvent.click(getByLabelText('Share The Red Book'));
    await waitFor(() => expect(getByText('Saved to your device.')).toBeTruthy());
    expect(document.querySelector('[role="status"]')?.textContent).toContain('Saved to your device.');

    shareMock.mockResolvedValueOnce({ outcome: 'shared', fileName: 'poster.png' });
    fireEvent.click(getByLabelText('Share The Red Book'));
    await waitFor(() => expect(getByText('Shared.')).toBeTruthy());
  });

  it('announces a cancelled share without treating it as failure', async () => {
    shareMock.mockResolvedValueOnce({ outcome: 'cancelled', fileName: 'poster.png' });
    const { getByLabelText, getByText } = await renderLoaded(makeYearInReviewData());

    fireEvent.click(getByLabelText('Share The Red Book'));

    await waitFor(() => expect(getByText('Sharing cancelled.')).toBeTruthy());
  });

  it('shows a retryable status when canvas rendering fails', async () => {
    shareMock.mockRejectedValueOnce(new Error('canvas exploded'));
    const { getByLabelText, getByText } = await renderLoaded(makeYearInReviewData());

    fireEvent.click(getByLabelText('Share The Red Book'));
    await waitFor(() => expect(getByText('The page could not be prepared. Try again.')).toBeTruthy());

    fireEvent.click(getByText('Try again'));
    await waitFor(() => expect(getByText('Saved to your device.')).toBeTruthy());
  });

  it('captures the active card element for the poster', async () => {
    shareMock.mockImplementationOnce(async (_descriptor, options) => {
      await options.renderBlob();
      return { outcome: 'downloaded', fileName: 'poster.png' };
    });
    const { container, getByText, getByLabelText } = await renderLoaded(makeYearInReviewData());

    fireEvent.click(getByText('Next'));
    fireEvent.click(getByLabelText('Share Where the Road Began'));

    await waitFor(() => expect(captureMock).toHaveBeenCalled());
    const activeCard = container.querySelector('.yir-slide--active .yir-card');
    expect(activeCard).toBeTruthy();
    expect(captureMock.mock.calls[0][0]).toBe(activeCard);
    // The chapter year travels with the descriptor so the file name can carry it.
    expect(shareMock.mock.calls[0][0]).toMatchObject({ id: 'where-began', year: 2026 });
  });

  it('gives every story card a share descriptor with its own id and a title', () => {
    const cards = buildYearInReviewCards(makeYearInReviewData());
    for (const card of cards) {
      expect(card.share.id).toBe(card.id);
      expect(card.share.title.length).toBeGreaterThan(0);
    }
  });
});
