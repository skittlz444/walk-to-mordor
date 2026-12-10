import { cleanup, fireEvent, render } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { YearInReviewBannerIsland } from './YearInReviewBannerIsland';
import { resetAppStore, sessionToken } from '../stores/appStore';

const DISMISS_KEY = 'yir-banner-dismissed-';

function setDate(iso: string) {
  vi.setSystemTime(new Date(iso));
}

describe('YearInReviewBannerIsland', () => {
  beforeEach(() => {
    resetAppStore();
    sessionToken.value = 'test-token';
    localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    resetAppStore();
    localStorage.clear();
    vi.useRealTimers();
  });

  it('renders in December and links to the ending year', () => {
    setDate('2026-12-09T12:00:00Z');

    const { getByText, getByRole } = render(<YearInReviewBannerIsland />);

    expect(getByText('Your 2026 chapter is ready.')).toBeTruthy();
    const cta = getByRole('link', { name: 'Open full screen: your 2026 Red Book' });
    expect(cta.textContent?.trim()).toBe('Open full screen');
    expect(cta.getAttribute('href')).toBe('/year-in-review?year=2026');
  });

  it('links to the completed previous year in January', () => {
    setDate('2027-01-05T12:00:00Z');

    const { getByText, getByRole } = render(<YearInReviewBannerIsland />);

    expect(getByText('Your 2026 chapter is ready.')).toBeTruthy();
    expect(getByRole('link').getAttribute('href')).toBe('/year-in-review?year=2026');
  });

  it('does not render out of season', () => {
    setDate('2026-06-15T12:00:00Z');

    const { container } = render(<YearInReviewBannerIsland />);

    expect(container.firstChild).toBeNull();
  });

  it('stays dismissed for the rest of the season', () => {
    setDate('2026-12-09T12:00:00Z');

    const first = render(<YearInReviewBannerIsland />);
    fireEvent.click(first.getByLabelText('Dismiss year in review banner'));

    expect(first.queryByText('The Red Book is open.')).toBeNull();
    expect(localStorage.getItem(`${DISMISS_KEY}2026`)).toBe('1');

    first.unmount();
    const second = render(<YearInReviewBannerIsland />);
    expect(second.queryByText('The Red Book is open.')).toBeNull();
  });

  it('does not render for unauthenticated visitors', () => {
    setDate('2026-12-09T12:00:00Z');
    sessionToken.value = null;

    const { container } = render(<YearInReviewBannerIsland />);

    expect(container.firstChild).toBeNull();
  });
});
