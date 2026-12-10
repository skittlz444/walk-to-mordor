import { useSignal } from '@preact/signals';
import { PalantirInsightModal } from '../components/PalantirInsightModal';
import { HeatmapCalendar } from '../components/HeatmapCalendar';

type StatsTab = 'palantir' | 'heatmap';

/**
 * StatsIsland — main content island for the /stats page.
 *
 * Provides a sub-navigation hub for stat views:
 *  - "The Palantír" tab: Weekly Insight Orb in always-open mode (no cooldown)
 *  - "Heatmap" tab: activity heatmap
 *  - "Year in Review" link: the public Red Book experience at /year-in-review
 *
 * The active tab is tracked client-side via a signal. If the URL contains a
 * hash (e.g. #heatmap), it is respected on load.
 */
export function StatsIsland() {
  const getInitialTab = (): StatsTab => {
    if (typeof window === 'undefined') return 'palantir';
    if (window.location.hash === '#heatmap') return 'heatmap';
    return 'palantir';
  };

  const activeTab = useSignal<StatsTab>(getInitialTab());

  function selectTab(tab: StatsTab) {
    activeTab.value = tab;
    // Update hash so the URL is shareable / bookmarkable
    if (typeof window !== 'undefined') {
      window.location.hash = `#${tab}`;
    }
  }

  return (
    <div class="stats-page">
      {/* Sub-navigation */}
      <nav class="stats-subnav" aria-label="Stats sections">
        <button
          class={`stats-subnav-tab${activeTab.value === 'palantir' ? ' active' : ''}`}
          onClick={() => selectTab('palantir')}
          aria-current={activeTab.value === 'palantir' ? 'page' : undefined}
        >
          The Palantír
        </button>
        <button
          class={`stats-subnav-tab${activeTab.value === 'heatmap' ? ' active' : ''}`}
          onClick={() => selectTab('heatmap')}
          aria-current={activeTab.value === 'heatmap' ? 'page' : undefined}
        >
          Heatmap
        </button>
        <a
          class="stats-subnav-tab"
          href="/year-in-review"
          data-testid="year-in-review-link"
        >
          Year in Review
        </a>
      </nav>

      {/* Tab panels */}
      <div class="stats-panel">
        {activeTab.value === 'palantir' && (
          <PalantirInsightModal alwaysOpen />
        )}
        {activeTab.value === 'heatmap' && (
          <HeatmapCalendar />
        )}
      </div>
    </div>
  );
}
