import { cleanup, render, fireEvent } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StatsIsland } from './StatsIsland';
import {
  resetAppStore,
  sessionToken,
  storeInitialized,
  userId,
  isAdmin,
} from '../stores/appStore';

vi.mock('../components/PalantirInsightModal', () => ({
  PalantirInsightModal: () => <div data-testid="palantir-modal">Palantir</div>,
}));

vi.mock('../components/HeatmapCalendar', () => ({
  HeatmapCalendar: () => <div data-testid="heatmap-calendar">Heatmap</div>,
}));

describe('StatsIsland', () => {
  beforeEach(() => {
    resetAppStore();
    storeInitialized.value = true;
    sessionToken.value = 'test-token';
    userId.value = 42;
    vi.clearAllMocks();
    // Reset hash
    if (typeof window !== 'undefined') {
      window.location.hash = '';
    }
  });

  afterEach(() => {
    cleanup();
    resetAppStore();
  });

  it('renders palantir tab by default', () => {
    const { getByTestId, queryByTestId } = render(<StatsIsland />);
    expect(getByTestId('palantir-modal')).toBeTruthy();
    expect(queryByTestId('heatmap-calendar')).toBeNull();
  });

  it('shows the Year in Review entry to non-admin users', () => {
    isAdmin.value = false;

    const { getByTestId } = render(<StatsIsland />);
    const link = getByTestId('year-in-review-link');

    expect(link.textContent).toBe('Year in Review');
    expect(link.getAttribute('href')).toBe('/year-in-review');
  });

  it('switches to the heatmap tab', () => {
    const { getByText, getByTestId, queryByTestId } = render(<StatsIsland />);

    fireEvent.click(getByText('Heatmap'));

    expect(getByTestId('heatmap-calendar')).toBeTruthy();
    expect(queryByTestId('palantir-modal')).toBeNull();
  });

  it('ignores the retired #wrapped hash and keeps the palantir tab', () => {
    window.location.hash = '#wrapped';

    const { getByTestId } = render(<StatsIsland />);

    expect(getByTestId('palantir-modal')).toBeTruthy();
  });
});
