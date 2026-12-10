import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createYearInReviewController,
  fetchYearInReview,
  isEmptyYear,
  isYearInReviewSeason,
  resolveSeasonYear,
  resolveYear,
  YearInReviewRequestError,
  type YearInReviewState,
} from './yearInReview';
import { makeYearInReviewData } from '../components/year-in-review/__tests__/fixtures';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('resolveYear', () => {
  const now = new Date('2026-06-15T12:00:00Z');

  it('accepts a valid explicit year', () => {
    expect(resolveYear('?year=2024', now)).toBe(2024);
    expect(resolveYear('year=2000', now)).toBe(2000);
    expect(resolveYear('?year=2100', now)).toBe(2100);
  });

  it('falls back to the current UTC year for missing or invalid values', () => {
    expect(resolveYear('', now)).toBe(2026);
    expect(resolveYear('?year=1999', now)).toBe(2026);
    expect(resolveYear('?year=2101', now)).toBe(2026);
    expect(resolveYear('?year=24', now)).toBe(2026);
    expect(resolveYear('?year=abcd', now)).toBe(2026);
  });

  it('uses the completed previous year in January', () => {
    expect(resolveYear('', new Date('2027-01-01T00:00:00Z'))).toBe(2026);
    expect(resolveYear('?year=2023', new Date('2027-01-01T00:00:00Z'))).toBe(2023);
  });
});

describe('season helpers', () => {
  it('is in season only in December and January', () => {
    for (let month = 0; month < 12; month += 1) {
      const date = new Date(Date.UTC(2026, month, 15, 12));
      expect(isYearInReviewSeason(date)).toBe(month === 0 || month === 11);
    }
  });

  it('resolves the seasonal year without an explicit query', () => {
    expect(resolveSeasonYear(new Date('2026-12-10T12:00:00Z'))).toBe(2026);
    expect(resolveSeasonYear(new Date('2027-01-05T12:00:00Z'))).toBe(2026);
  });
});

describe('fetchYearInReview', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('loads the year with the session authorization header', async () => {
    localStorage.setItem('sessionToken', 'test-token');
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(makeYearInReviewData()));

    const data = await fetchYearInReview(2026, fetchMock);

    expect(data.year).toBe(2026);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/year-in-review?year=2026',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
      }),
    );
  });

  it('surfaces a 401 as an unauthorized error', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ error: 'Unauthorized' }, 401));

    await expect(fetchYearInReview(2026, fetchMock)).rejects.toMatchObject({
      kind: 'unauthorized',
      status: 401,
    });
  });

  it('wraps network failures so the island can retry', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(fetchYearInReview(2026, fetchMock)).rejects.toMatchObject({
      kind: 'network',
    });
  });

  it('rejects a malformed success body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ nothing: true }));

    await expect(fetchYearInReview(2026, fetchMock)).rejects.toBeInstanceOf(
      YearInReviewRequestError,
    );
  });

  it('rejects a 200 that is missing route or treasures data', async () => {
    const missingRoute = { ...makeYearInReviewData() } as Record<string, unknown>;
    delete missingRoute.route;
    const routeFetch = vi.fn().mockResolvedValue(jsonResponse(missingRoute));

    await expect(fetchYearInReview(2026, routeFetch)).rejects.toMatchObject({
      kind: 'invalid',
    });

    const missingTreasures = { ...makeYearInReviewData() } as Record<string, unknown>;
    delete missingTreasures.treasures;
    const treasureFetch = vi.fn().mockResolvedValue(jsonResponse(missingTreasures));

    await expect(fetchYearInReview(2026, treasureFetch)).rejects.toMatchObject({
      kind: 'invalid',
    });
  });
  it('rejects a 200 whose route omits the phase percentages', async () => {
    const payload = makeYearInReviewData() as unknown as Record<string, unknown> & {
      route: Record<string, unknown>;
    };
    delete payload.route.homePercent;
    delete payload.route.mountDoomPercent;
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(payload));

    await expect(fetchYearInReview(2026, fetchMock)).rejects.toMatchObject({ kind: 'invalid' });
  });
});

describe('createYearInReviewController', () => {
  it('moves through loading to loaded', async () => {
    const states: YearInReviewState[] = [];
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(makeYearInReviewData()));
    const controller = createYearInReviewController(2026, fetchMock);
    controller.subscribe((state) => states.push(state));

    const final = await controller.load();

    expect(final.status).toBe('loaded');
    expect(states.map((state) => state.status)).toEqual(['idle', 'loading', 'loaded']);
    expect(final.attempts).toBe(1);
  });

  it('retries after a failure and clears failed data', async () => {
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(jsonResponse(makeYearInReviewData()));
    const controller = createYearInReviewController(2026, fetchMock);

    const failed = await controller.load();
    expect(failed.status).toBe('error');
    expect(failed.data).toBeNull();
    expect(failed.error?.kind).toBe('network');

    const retried = await controller.retry();
    expect(retried.status).toBe('loaded');
    expect(retried.data?.year).toBe(2026);
    expect(retried.attempts).toBe(2);
  });

  it('treats a successfully loaded year with no walks as empty', async () => {
    const empty = makeYearInReviewData({
      journey: {
        ...makeYearInReviewData().journey,
        totalKm: 0,
        activeDays: 0,
        longestWalk: null,
        firstWalkDate: null,
        lastWalkDate: null,
        monthly: Array.from({ length: 12 }, (_, index) => ({ month: index + 1, km: 0, activeDays: 0 })),
        strongestMonth: null,
        weakestMonth: null,
      },
    });
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(empty));
    const controller = createYearInReviewController(2026, fetchMock);

    const final = await controller.load();

    expect(final.status).toBe('empty');
    expect(isEmptyYear(empty)).toBe(true);
    expect(isEmptyYear(makeYearInReviewData())).toBe(false);
  });
});
