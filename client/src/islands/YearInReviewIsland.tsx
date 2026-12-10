/**
 * YearInReviewIsland — the Red Book story experience.
 *
 * The route chooses the view: `/year-in-review` is the story carousel and
 * `/year-in-review/summary` is the document-flow summary (next stage). The
 * island owns fetching, the loading/empty/error states, carousel navigation
 * and accessibility, and per-page sharing.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import {
  buildYearInReviewPages,
  type YearInReviewPage,
} from '../components/year-in-review/cards';
import { buildYearInReviewSummary } from '../components/year-in-review/Summary';
import {
  createYearInReviewController,
  initialYearInReviewState,
  resolveYear,
  type YearInReviewController,
  type YearInReviewState,
} from '../utils/yearInReview';
import { shareYearInReviewPoster } from '../utils/yearInReviewShare';

type YearInReviewMode = 'story' | 'summary';

/** The route selects the view; the island never needs props. */
export function resolveYearInReviewMode(pathname: string): YearInReviewMode {
  return pathname.replace(/\/+$/, '').endsWith('/summary') ? 'summary' : 'story';
}

const SWIPE_THRESHOLD = 50;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function useReducedMotion(): boolean {
  const getMatches = () => typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia(REDUCED_MOTION_QUERY).matches;

  const [reduced, setReduced] = useState(getMatches);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia(REDUCED_MOTION_QUERY);
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);

  return reduced;
}

function ShareGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
      <circle cx="18" cy="5" r="3" fill="currentColor" />
      <circle cx="6" cy="12" r="3" fill="currentColor" />
      <circle cx="18" cy="19" r="3" fill="currentColor" />
      <path
        d="M8.6 10.6l6.8-4.1M8.6 13.4l6.8 4.1"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
      />
    </svg>
  );
}

type ShareStatusKind = 'busy' | 'shared' | 'downloaded' | 'cancelled' | 'error';

interface ShareStatus {
  pageId: string;
  kind: ShareStatusKind;
  message: string;
}

const SHARE_MESSAGES: Record<Exclude<ShareStatusKind, 'error'>, string> = {
  busy: 'Preparing the page…',
  shared: 'Shared.',
  downloaded: 'Saved to your device.',
  cancelled: 'Sharing cancelled.',
};

function slideLabel(page: YearInReviewPage, index: number, storyCount: number): string {
  if (page.id === 'title') return 'Opening: The Red Book';
  return `${index} of ${storyCount}: ${page.title}`;
}

/** Alternate the two approved parchment textures across parchment pages. */
function parchmentTexture(page: YearInReviewPage, pages: YearInReviewPage[]): string {
  if (page.theme !== 'parchment') return '';
  const index = pages.indexOf(page);
  const ordinal = pages
    .slice(0, Math.max(0, index))
    .filter((entry) => entry.theme === 'parchment').length;
  return ordinal % 2 === 0 ? ' yir-card--parchment-a' : ' yir-card--parchment-b';
}

function navigateToJourney(): void {
  if (typeof window !== 'undefined') {
    window.location.assign('/journey');
  }
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return target.closest('button, a, input, textarea, select, [role="button"]') !== null;
}

export function YearInReviewIsland() {
  const pathname = typeof window === 'undefined' ? '' : window.location.pathname;
  const mode = resolveYearInReviewMode(pathname);

  if (mode === 'summary') {
    return <SummaryExperience />;
  }

  return <StoryExperience />;
}

function SummaryExperience() {
  const year = useMemo(() => resolveYear(), []);
  const controllerRef = useRef<YearInReviewController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = createYearInReviewController(year);
  }
  const controller = controllerRef.current;

  const [state, setState] = useState<YearInReviewState>(() => initialYearInReviewState(year));
  const [shareStatus, setShareStatus] = useState<ShareStatus | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsubscribe = controller.subscribe(setState);
    void controller.load();
    return unsubscribe;
  }, [controller]);

  useEffect(() => {
    if (state.status === 'loaded') shellRef.current?.focus();
  }, [state.status]);

  const data = state.data;
  const summary = useMemo(() => {
    if (!data) return null;
    try {
      return buildYearInReviewSummary(data);
    } catch {
      return null;
    }
  }, [data]);

  const buildFailed = state.status === 'loaded' && summary === null;
  const ready = state.status === 'loaded' && summary !== null;
  const storyHref = `/year-in-review?year=${year}`;

  const handleShare = useCallback(async () => {
    if (!summary) return;
    setShareStatus({ pageId: summary.id, kind: 'busy', message: SHARE_MESSAGES.busy });
    try {
      const result = await shareYearInReviewPoster(summary.share);
      setShareStatus({
        pageId: summary.id,
        kind: result.outcome,
        message: SHARE_MESSAGES[result.outcome],
      });
    } catch {
      setShareStatus({
        pageId: summary.id,
        kind: 'error',
        message: 'The page could not be prepared. Try again.',
      });
    }
  }, [summary]);

  const progressLabel = state.status === 'loading' || state.status === 'idle'
    ? 'Binding'
    : state.status === 'empty'
      ? 'Empty'
      : state.status === 'error' || buildFailed
        ? 'Error'
        : 'Summary';

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    navigateToJourney();
  }

  function renderSummaryState(): ComponentChildren {
    if (state.status === 'error' || buildFailed) {
      return (
        <div class="yir-summary yir-summary--state">
          <div class="yir-state" role="alert">
            <div class="yir-state-title">The pages are blank.</div>
            <p>{state.error?.message ?? 'The Red Book could not be opened. Try again in a moment.'}</p>
            {state.error?.kind === 'unauthorized' && (
              <a class="yir-state-cta" href="/login">Sign in</a>
            )}
            <button
              type="button"
              class="yir-state-cta"
              onClick={() => { void controller.retry(); }}
            >
              Try again
            </button>
          </div>
        </div>
      );
    }

    if (state.status === 'empty') {
      return (
        <div class="yir-summary yir-summary--state">
          <div class="yir-state">
            <div class="yir-state-title">The Red Book has no chapter for {year} yet.</div>
            <p>Your first step writes the first line.</p>
            <a class="yir-state-cta" href="/journey">Log your first walk</a>
          </div>
        </div>
      );
    }

    return (
      <div class="yir-summary yir-summary--state">
        <div class="yir-state yir-state--loading" role="status">
          <span class="yir-state-orb" aria-hidden="true" />
          <p>Binding the year…</p>
        </div>
      </div>
    );
  }

  return (
    <div class="yir" data-mode="summary">
      <div class="yir-summary-shell" ref={shellRef} tabIndex={0} onKeyDown={handleKeyDown}>
        <div class="yir-topline">
          <span class="yir-progress" aria-hidden="true">{progressLabel}</span>
          <div class="yir-topline-actions">
            {ready && summary && (
              <button
                type="button"
                class="yir-share"
                aria-label={`Share ${summary.title}`}
                onClick={() => { void handleShare(); }}
                disabled={shareStatus?.kind === 'busy'}
              >
                <ShareGlyph />
              </button>
            )}
            <a class="yir-control yir-control--icon" href={storyHref}>Back to story</a>
            <a class="yir-control yir-control--icon" href="/journey">Exit</a>
          </div>
        </div>

        <div class="yir-share-status" role="status" aria-live="polite">
          {shareStatus?.message}
          {shareStatus?.kind === 'error' && summary && (
            <>
              {' '}
              <button
                type="button"
                class="yir-control"
                onClick={() => { void handleShare(); }}
              >
                Try again
              </button>
            </>
          )}
        </div>

        {ready && summary
          ? <article class="yir-summary">{summary.render()}</article>
          : renderSummaryState()}
      </div>
    </div>
  );
}

function StoryExperience() {
  const year = useMemo(() => resolveYear(), []);
  const controllerRef = useRef<YearInReviewController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = createYearInReviewController(year);
  }
  const controller = controllerRef.current;

  const [state, setState] = useState<YearInReviewState>(() => initialYearInReviewState(year));
  const [activeIndex, setActiveIndex] = useState(0);
  const [leavingIndex, setLeavingIndex] = useState<number | null>(null);
  const [shareStatus, setShareStatus] = useState<ShareStatus | null>(null);
  const regionRef = useRef<HTMLDivElement | null>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const unsubscribe = controller.subscribe(setState);
    void controller.load();
    return unsubscribe;
  }, [controller]);

  useEffect(() => () => {
    if (leaveTimer.current !== null) clearTimeout(leaveTimer.current);
  }, []);

  const data = state.data;
  // A malformed payload that slipped through validation still surfaces as the
  // retryable error state instead of blanking the island mid-render.
  const pages = useMemo(() => {
    if (!data) return [];
    try {
      return buildYearInReviewPages(data);
    } catch {
      return [];
    }
  }, [data]);
  const storyCount = Math.max(0, pages.length - 1);
  const loaded = state.status === 'loaded';
  const buildFailed = loaded && pages.length === 0;
  const activePage = pages[activeIndex] ?? null;

  useEffect(() => {
    if (state.status === 'loaded') {
      regionRef.current?.focus();
    }
  }, [state.status]);

  const goTo = useCallback((index: number) => {
    if (pages.length === 0) return;
    const nextIndex = Math.max(0, Math.min(pages.length - 1, index));
    if (nextIndex === activeIndex) return;
    setLeavingIndex(activeIndex);
    if (leaveTimer.current !== null) clearTimeout(leaveTimer.current);
    leaveTimer.current = setTimeout(() => {
      leaveTimer.current = null;
      setLeavingIndex(null);
    }, 240);
    setActiveIndex(nextIndex);
    setShareStatus(null);
  }, [activeIndex, pages.length]);

  const next = useCallback(() => goTo(activeIndex + 1), [activeIndex, goTo]);
  const previous = useCallback(() => goTo(activeIndex - 1), [activeIndex, goTo]);

  const handleShare = useCallback(async (page: YearInReviewPage) => {
    setShareStatus({ pageId: page.id, kind: 'busy', message: SHARE_MESSAGES.busy });
    try {
      const result = await shareYearInReviewPoster(page.share);
      setShareStatus({
        pageId: page.id,
        kind: result.outcome,
        message: SHARE_MESSAGES[result.outcome],
      });
    } catch {
      setShareStatus({
        pageId: page.id,
        kind: 'error',
        message: 'The page could not be prepared. Try again.',
      });
    }
  }, []);

  function handleKeyDown(event: KeyboardEvent) {
    switch (event.key) {
      case 'ArrowRight':
        event.preventDefault();
        next();
        break;
      case 'ArrowLeft':
        event.preventDefault();
        previous();
        break;
      case 'Home':
        event.preventDefault();
        goTo(0);
        break;
      case 'End':
        event.preventDefault();
        goTo(pages.length - 1);
        break;
      case 'Escape':
        event.preventDefault();
        navigateToJourney();
        break;
      default:
        break;
    }
  }

  function handleCardClick(event: MouseEvent) {
    if (isInteractiveTarget(event.target)) return;
    next();
  }

  function handleTouchStart(event: TouchEvent) {
    const touch = event.touches[0];
    if (touch) touchStart.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(event: TouchEvent) {
    const start = touchStart.current;
    touchStart.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < SWIPE_THRESHOLD) return;
    if (Math.abs(deltaX) <= Math.abs(deltaY)) return;

    if (deltaX < 0) next();
    else previous();
  }

  const activeShareStatus = shareStatus && activePage && shareStatus.pageId === activePage.id
    ? shareStatus
    : null;

  function renderShareButton(page: YearInReviewPage) {
    const busy = activeShareStatus?.kind === 'busy';
    return (
      <button
        type="button"
        class="yir-share"
        aria-label={`Share ${page.share.title}`}
        onClick={() => { void handleShare(page); }}
        disabled={busy}
      >
        <ShareGlyph />
      </button>
    );
  }

  function renderCard(page: YearInReviewPage): ComponentChildren {
    const themeClass = page.theme === 'parchment'
      ? ` yir-card--parchment${parchmentTexture(page, pages)}`
      : ' yir-card--dark';
    return (
      <div class={`yir-card${themeClass}${page.id === 'title' ? ' yir-title-card' : ''}`}>
        <div class="yir-card-topline">
          <p class="yir-eyebrow">{page.eyebrow}</p>
          {renderShareButton(page)}
        </div>
        {page.render(next, { reducedMotion })}
      </div>
    );
  }

  const progressLabel = activeIndex === 0 ? 'Opening' : `${activeIndex} of ${storyCount}`;
  const positionAnnouncement = activePage
    ? slideLabel(activePage, activeIndex, storyCount)
    : '';

  return (
    <div class="yir" data-mode="story">
      <div
        class="yir-stage"
        role="region"
        aria-label="The Red Book, your year in review"
        tabIndex={0}
        ref={regionRef}
        onKeyDown={handleKeyDown}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div class="yir-topline">
          <span class="yir-progress" aria-hidden="true">
            {state.status === 'loading' || state.status === 'idle'
              ? 'Opening'
              : state.status === 'empty'
                ? 'Empty'
                : state.status === 'error'
                  ? 'Error'
                  : progressLabel}
          </span>
          <div class="yir-topline-actions">
            {loaded && (
              <a
                class="yir-control yir-control--icon"
                href={`/year-in-review/summary?year=${year}`}
              >
                Summary
              </a>
            )}
            <a class="yir-control yir-control--icon" href="/journey">
              Exit
            </a>
          </div>
        </div>

        <p class="yir-visually-hidden" aria-live="polite">
          {positionAnnouncement ? `Current page ${positionAnnouncement}` : ''}
        </p>

        <div class="yir-slides">
          {loaded && activePage ? (
            pages.map((page, index) => {
              const active = index === activeIndex;
              const leaving = !active && index === leavingIndex;
              return (
                <div
                  key={page.id}
                  class={`yir-slide${active ? ' yir-slide--active' : ''}${leaving ? ' yir-slide--leaving' : ''}`}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={slideLabel(page, index, storyCount)}
                  aria-hidden={active ? undefined : 'true'}
                  inert={active ? undefined : true}
                  onClick={active ? handleCardClick : undefined}
                >
                  {renderCard(page)}
                </div>
              );
            })
          ) : (
            <div class="yir-slide yir-slide--active" role="group" aria-roledescription="slide">
              {renderStateCard()}
            </div>
          )}
        </div>

        <div class="yir-share-status" role="status" aria-live="polite">
          {activeShareStatus?.message}
          {activeShareStatus?.kind === 'error' && activePage && (
            <>
              {' '}
              <button
                type="button"
                class="yir-control"
                onClick={() => { void handleShare(activePage); }}
              >
                Try again
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          class="yir-arrow yir-arrow--prev"
          aria-label="Previous page"
          onClick={previous}
          disabled={!loaded || activeIndex === 0}
        >
          <span aria-hidden="true">‹</span>
        </button>
        <button
          type="button"
          class="yir-arrow yir-arrow--next"
          aria-label="Next page"
          onClick={next}
          disabled={!loaded || activeIndex >= pages.length - 1}
        >
          <span aria-hidden="true">›</span>
        </button>

        <div class="yir-controls">
          <button
            type="button"
            class="yir-control yir-control--prev"
            onClick={previous}
            disabled={!loaded || activeIndex === 0}
          >
            Prev
          </button>

          {loaded && (
            <div class="yir-progress yir-controls-dots" aria-hidden="true">
              {Array.from({ length: storyCount }, (_, index) => (
                <span
                  key={index}
                  class={`yir-progress-dot${index === activeIndex - 1 ? ' yir-progress-dot--active' : ''}`}
                />
              ))}
            </div>
          )}

          <button
            type="button"
            class="yir-control yir-control--primary yir-control--next"
            onClick={next}
            disabled={!loaded || activeIndex >= pages.length - 1}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );

  function renderStateCard(): ComponentChildren {
    if (state.status === 'error' || buildFailed) {
      return (
        <div class="yir-card yir-card--dark">
          <div class="yir-state" role="alert">
            <div class="yir-state-title">The pages are blank.</div>
            <p>{state.error?.message ?? 'The Red Book could not be opened. Try again in a moment.'}</p>
            {state.error?.kind === 'unauthorized' && (
              <a class="yir-state-cta" href="/login">Sign in</a>
            )}
            <button
              type="button"
              class="yir-state-cta"
              onClick={() => { void controller.retry(); }}
            >
              Try again
            </button>
          </div>
        </div>
      );
    }

    if (state.status === 'empty') {
      return (
        <div class="yir-card yir-card--parchment yir-card--parchment-a">
          <div class="yir-state">
            <div class="yir-state-title">The Red Book has no chapter for {year} yet.</div>
            <p>Your first step writes the first line.</p>
            <a class="yir-state-cta" href="/journey">Log your first walk</a>
          </div>
        </div>
      );
    }

    return (
      <div class="yir-card yir-card--dark">
        <div class="yir-state yir-state--loading" role="status">
          <span class="yir-state-orb" aria-hidden="true" />
          <div class="yir-state-title">Opening the Red Book…</div>
          <p>Gathering the year's roads, milestones, and companions.</p>
        </div>
      </div>
    );
  }
}
