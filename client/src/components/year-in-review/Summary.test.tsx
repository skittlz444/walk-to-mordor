import { cleanup, render } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import { buildYearInReviewSummary, summaryJourneyFraming } from './Summary';
import { makeYearInReviewData } from './__tests__/fixtures';
import type { YearInReviewResponse } from '../../utils/yearInReview';

function renderSummary(data: YearInReviewResponse) {
  const summary = buildYearInReviewSummary(data);
  return { summary, ...render(<>{summary.render()}</>) };
}

function withoutOptionalSections(data: YearInReviewResponse): YearInReviewResponse {
  return {
    ...data,
    journey: { ...data.journey, strongestMonth: null },
    treasures: { milestones: { total: 0, items: [] }, badges: { total: 0, items: [] } },
    fellowships: [],
    words: null,
    song: null,
    community: null,
  };
}

afterEach(() => {
  cleanup();
});

describe('The Year, Bound summary', () => {
  it('renders the year distance, full-journey framing and all six metrics', () => {
    const { container } = renderSummary(makeYearInReviewData());

    expect(container.querySelector('.yir-summary-title')?.tagName).toBe('H3');
    expect(container.querySelector('.yir-summary-title')?.textContent).toBe('The Year, Bound');
    expect(container.querySelector('.yir-summary-value')?.textContent).toContain('1,204.6');
    expect(container.querySelector('.yir-summary-label')?.textContent)
      .toBe('24.8% of the full journey · 55.6% to Mount Doom');

    const metrics = Array.from(container.querySelectorAll('.yir-summary-metric'));
    expect(metrics).toHaveLength(6);
    expect(metrics.map((metric) => metric.querySelector('span')?.textContent)).toEqual([
      'Days', 'Best streak', 'Longest day', 'Badges', 'Milestones', 'Fellowship',
    ]);
    expect(metrics.map((metric) => metric.querySelector('strong')?.textContent)).toEqual([
      '142', '23', '32.4', '12', '14', '1',
    ]);
  });

  it('renders up to three badges, the strongest month and the selected verse', () => {
    const { container } = renderSummary(makeYearInReviewData());

    expect(container.querySelectorAll('.yir-summary-badges .yir-badge')).toHaveLength(3);
    expect(container.querySelector('.yir-summary-note')?.textContent)
      .toBe('Strongest month · May · 214.3 km');
    expect(container.querySelector('.yir-summary-verse')?.textContent)
      .toContain('Sing hey! for the bath at close of day, that washes the weary mud away!');
    expect(container.querySelector('.yir-summary-verse span')?.textContent)
      .toBe("Bilbo's bath song · Rivendell");
  });

  it('uses the return framing once the reader is past Mount Doom', () => {
    const base = makeYearInReviewData();

    expect(summaryJourneyFraming(makeYearInReviewData({
      route: { ...base.route, homePercent: 5.4, mountDoomPercent: 100 },
    }))).toBe('24.8% of the full journey · 5.4% of the way home');
  });

  it('survives a route payload that omits the phase percentages', () => {
    const base = makeYearInReviewData();
    const malformed = {
      ...base,
      route: { ...base.route, homePercent: undefined, mountDoomPercent: undefined },
    } as unknown as YearInReviewResponse;

    expect(() => summaryJourneyFraming(malformed)).not.toThrow();
    expect(summaryJourneyFraming(malformed)).toBe('24.8% of the full journey');

    const { container } = renderSummary(malformed);
    expect(container.querySelector('.yir-summary-value')?.textContent).toContain('1,204.6');
    expect(container.querySelector('.yir-summary-label')?.textContent)
      .toBe('24.8% of the full journey');
  });

  it('renders a dash instead of a large zero for every zero metric', () => {
    const base = makeYearInReviewData();
    const { container } = renderSummary(makeYearInReviewData({
      journey: {
        ...base.journey,
        totalKm: 0,
        activeDays: 0,
        bestStreak: 0,
        longestWalk: null,
        strongestMonth: null,
      },
      route: { ...base.route, percent: 0, mountDoomPercent: null },
      treasures: { milestones: { total: 0, items: [] }, badges: { total: 0, items: [] } },
      fellowships: [],
    }));

    const values = Array.from(container.querySelectorAll('.yir-summary-metric strong'))
      .map((value) => value.textContent);
    expect(values).toEqual(['—', '—', '—', '—', '—', '—']);
    expect(container.querySelector('.yir-summary-value')?.textContent).toBe('—');
    expect(container.querySelector('.yir-summary-metric strong')?.textContent).not.toBe('0');
  });

  it('omits badges, month, verse and fellowship placeholders when absent', () => {
    const { container } = renderSummary(withoutOptionalSections(makeYearInReviewData()));

    expect(container.querySelector('.yir-summary-badges')).toBeNull();
    expect(container.querySelector('.yir-summary-note')).toBeNull();
    expect(container.querySelector('.yir-summary-verse')).toBeNull();
    expect(container.querySelectorAll('.yir-summary-metric')).toHaveLength(6);
    expect(container.querySelectorAll('.yir-summary-metric strong')[5].textContent).toBe('—');
    expect(container.textContent).not.toMatch(/fellowship of the ring/i);
  });

  it('renders from required journey data without any optional section', () => {
    const data = withoutOptionalSections(makeYearInReviewData());
    const { container } = renderSummary(data);

    expect(container.querySelector('.yir-summary-title')?.textContent).toBe('The Year, Bound');
    expect(container.querySelectorAll('.yir-summary-metric')).toHaveLength(6);
    expect(container.textContent).toContain('1,204.6');
    expect(container.querySelector('.yir-summary')).toBeTruthy();
  });

  it('excludes community, journal, art grid, monthly bars and fellowship lists', () => {
    const { container } = renderSummary(makeYearInReviewData());

    expect(container.querySelector('.yir-community')).toBeNull();
    expect(container.querySelector('.yir-art-grid')).toBeNull();
    expect(container.querySelector('.yir-month-bar')).toBeNull();
    expect(container.textContent).not.toContain('1.2M');
    expect(container.textContent).not.toContain('Together');
    expect(container.textContent).not.toContain('roads to Mordor');
    expect(container.textContent).not.toContain('mountain itself seemed to be listening');
    expect(container.textContent).not.toContain('The Fellowship of the Ring');
  });

  it('builds a summary poster descriptor with exactly the page content', () => {
    const { summary } = renderSummary(makeYearInReviewData());

    expect(summary.share).toMatchObject({
      id: 'summary',
      title: 'The Year, Bound',
      hero: '1,204.6',
      heroUnit: 'km',
      theme: 'parchment',
      year: 2026,
      visual: { kind: 'summary' },
    });
    expect(summary.share.supporting).toEqual([
      '24.8% of the full journey · 55.6% to Mount Doom',
    ]);
    const content = summary.share.visual && summary.share.visual.kind === 'summary'
      ? summary.share.visual.content
      : null;
    expect(content?.metrics).toHaveLength(6);
    expect(content?.badges).toHaveLength(3);
    expect(content?.strongestMonth).toBe('Strongest month · May · 214.3 km');
    expect(content?.verse?.body).toContain('Sing hey!');
    expect(JSON.stringify(content)).not.toContain('mountain itself');
    expect(JSON.stringify(content)).not.toContain('Together');
  });
});
