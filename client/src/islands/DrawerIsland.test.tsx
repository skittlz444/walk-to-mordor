import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, waitFor } from '@testing-library/preact';
import { DrawerIsland } from './DrawerIsland';

const mockFetch = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', mockFetch);
  vi.stubGlobal('localStorage', {
    getItem: vi.fn((key: string) => (key === 'sessionToken' ? 'test-token' : null)),
    setItem: vi.fn(),
    removeItem: vi.fn(),
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('DrawerIsland — Admin link visibility', () => {
  /** Helper: mock session + badge fetches. Badge fetches fire only after session success. */
  function mockSessionAndBadges(sessionResponse: Parameters<typeof mockFetch.mockResolvedValueOnce>[0]) {
    // 1st call: /api/session — if ok, badge fetches follow
    mockFetch.mockResolvedValueOnce(sessionResponse);
    // 2nd call: /api/friends/pending (badge) — only fires if session ok
    mockFetch.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ count: 0 }) });
    // 3rd call: /api/user/fellowship-invites (badge) — only fires if session ok
    mockFetch.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ count: 0 }) });
  }

  it('does not show the Admin link when session isAdmin is false', async () => {
    mockSessionAndBadges({
      ok: true,
      json: () => Promise.resolve({ isAdmin: false }),
    });

    const { queryByText } = render(<DrawerIsland />);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        '/api/session',
        expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer test-token' }) }),
      );
    });

    expect(queryByText('Admin')).toBeNull();
  });

  it('shows the Admin link when session isAdmin is true', async () => {
    mockSessionAndBadges({
      ok: true,
      json: () => Promise.resolve({ isAdmin: true }),
    });

    const { getByText } = render(<DrawerIsland />);

    await waitFor(() => {
      expect(getByText('Admin')).toBeTruthy();
    });

    const adminLink = getByText('Admin') as HTMLAnchorElement;
    expect(adminLink.href).toContain('/admin');
  });

  it('does not show Admin link when there is no session token', () => {
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(() => null),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    });

    const { queryByText } = render(<DrawerIsland />);

    // When there is no token the effect returns early — no fetch call, no Admin link
    expect(mockFetch).not.toHaveBeenCalled();
    expect(queryByText('Admin')).toBeNull();
  });

  it('does not show Admin link when session fetch fails', async () => {
    // Session fails — badge fetches should NOT fire
    mockFetch.mockRejectedValueOnce(new Error('Network error'));

    const { queryByText } = render(<DrawerIsland />);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalled();
    });

    expect(queryByText('Admin')).toBeNull();
  });

  it('does not show Admin link when session response is not ok', async () => {
    // Session not ok — badge fetches should NOT fire (no extra mocks needed)
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: () => Promise.resolve({}),
    });

    const { queryByText } = render(<DrawerIsland />);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalled();
    });

    expect(queryByText('Admin')).toBeNull();
  });

  it('always renders standard nav links regardless of admin status', () => {
    mockSessionAndBadges({
      ok: true,
      json: () => Promise.resolve({ isAdmin: false }),
    });

    const { getByText } = render(<DrawerIsland />);

    expect(getByText('Journey')).toBeTruthy();
    expect(getByText('Map')).toBeTruthy();
    expect(getByText(/Fellowships/)).toBeTruthy();
    expect(getByText(/Friends/)).toBeTruthy();
    expect(getByText('Profile')).toBeTruthy();
  });
});

describe('DrawerIsland — seasonal Year in Review link', () => {
  /**
   * No session token means the drawer's session effect returns early, so these
   * tests render synchronously under fake time without pending fetch state.
   * The drawer and its links are public, so the seasonal entry needs no auth.
   */
  function renderDrawer() {
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(() => null),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    });
    return render(<DrawerIsland />);
  }

  function seasonLink(container: HTMLElement): HTMLAnchorElement | null {
    return container.querySelector<HTMLAnchorElement>('a.drawer-link[href^="/year-in-review"]');
  }

  function statsLink(container: HTMLElement): HTMLAnchorElement | null {
    return container.querySelector<HTMLAnchorElement>('a.drawer-link[href="/stats"]');
  }

  it('shows the item with the ending year in December, before Stats', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T12:00:00Z'));

    const { container } = renderDrawer();
    const link = seasonLink(container);

    expect(link?.textContent).toBe('Year in Review');
    expect(link?.getAttribute('href')).toBe('/year-in-review?year=2026');
    expect(link?.getAttribute('aria-label')).toBe('Year in Review 2026');
    expect(statsLink(container)).toBeTruthy();
    expect(link?.nextElementSibling).toBe(statsLink(container));
  });

  it('shows the completed previous year in January', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-05T12:00:00Z'));

    const { container } = renderDrawer();

    expect(seasonLink(container)?.getAttribute('href')).toBe('/year-in-review?year=2026');
    expect(statsLink(container)).toBeTruthy();
  });

  it.each([
    ['February', '2027-02-01T12:00:00Z'],
    ['June', '2027-06-15T12:00:00Z'],
    ['November', '2027-11-30T12:00:00Z'],
  ])('omits the item and keeps Stats in %s', (_label, iso) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(iso));

    const { container } = renderDrawer();

    expect(seasonLink(container)).toBeNull();
    expect(statsLink(container)).toBeTruthy();
  });

  it('keeps the item after the banner was dismissed', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T12:00:00Z'));
    vi.stubGlobal('localStorage', {
      getItem: vi.fn((key: string) => (key === 'yir-banner-dismissed-2026' ? '1' : null)),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    });

    const { container } = render(<DrawerIsland />);

    expect(seasonLink(container)?.getAttribute('href')).toBe('/year-in-review?year=2026');
  });
});
