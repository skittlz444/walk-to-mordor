import { useCallback, useState } from 'preact/hooks';
import { isAuthenticated } from '../stores/appStore';
import { resolveYear } from '../utils/yearInReview';

/** localStorage key prefix; one dismissal per seasonal year. */
const DISMISS_KEY_PREFIX = 'yir-banner-dismissed-';

/**
 * The banner is in season during December and January. December points at the
 * year that is ending; January points at the completed previous year, matching
 * the experience's own year resolver (design D2/D12).
 */
function isInSeason(now: Date = new Date()): boolean {
  const month = now.getUTCMonth();
  return month === 11 || month === 0;
}

function dismissalKey(seasonYear: number): string {
  return `${DISMISS_KEY_PREFIX}${seasonYear}`;
}

function readDismissed(seasonYear: number): boolean {
  try {
    return localStorage.getItem(dismissalKey(seasonYear)) !== null;
  } catch {
    return false;
  }
}

/**
 * YearInReviewBannerIsland — seasonal entry point mounted site-wide by
 * `renderLayout` on every non-minimal page.
 *
 * Renders only in December–January for authenticated users. Dismissing stores
 * a season-scoped key so the banner stays closed until the next season, and
 * the CTA opens the full-screen experience for the completed seasonal year.
 */
export function YearInReviewBannerIsland() {
  const now = new Date();
  const inSeason = isInSeason(now);
  const seasonYear = resolveYear('', now);
  const [dismissed, setDismissed] = useState(false);

  const dismiss = useCallback(() => {
    try {
      localStorage.setItem(dismissalKey(seasonYear), '1');
    } catch {
      // localStorage unavailable — the banner still hides for this session
    }
    setDismissed(true);
  }, [seasonYear]);

  if (!inSeason) return null;
  if (!isAuthenticated.value) return null;
  if (dismissed || readDismissed(seasonYear)) return null;

  return (
    <div class="yir yir--inline">
      <div class="yir-banner" role="region" aria-label="Year in Review">
        <span class="yir-banner-mark" aria-hidden="true">R</span>
        <div class="yir-banner-copy">
          <strong>The Red Book is open.</strong>
          <span>Your {seasonYear} chapter is ready.</span>
        </div>
        <button
          type="button"
          class="yir-banner-close"
          aria-label="Dismiss year in review banner"
          onClick={dismiss}
        >
          ×
        </button>
        <a
          class="yir-banner-cta"
          href={`/year-in-review?year=${seasonYear}`}
          aria-label={`Open full screen: your ${seasonYear} Red Book`}
        >
          Open full screen
        </a>
      </div>
    </div>
  );
}
