/**
 * “The Year, Bound” — the all-in-one summary page and its poster.
 *
 * The summary is a separate route in normal document flow, not a carousel
 * card (design D7/D13). It shows only key metrics: the year distance with
 * full-journey framing, six numbers, three badges when available, the
 * strongest month, and the selected verse. Optional sections disappear
 * entirely; there are no empty placeholders (design D8).
 */
import type { ComponentChildren } from 'preact';
import type { YearInReviewResponse } from '../../utils/yearInReview';
import type {
  SummaryPosterContent,
  YearInReviewShareDescriptor,
} from '../../utils/yearInReviewShare';
import {
  ArtImage,
  badgeArt,
  formatKm,
  formatPercent,
  monthName,
  songPlainText,
} from './cards';

const DASH = '—';
const SUMMARY_SIGN_OFF = "The road goes ever on. Here's to the next chapter.";

export interface YearInReviewSummary {
  id: 'summary';
  title: 'The Year, Bound';
  share: YearInReviewShareDescriptor;
  render: () => ComponentChildren;
}

/** A zero metric is a dash, never a large zero (spec: Zero-value metrics). */
function metricValue(value: number, format: (input: number) => string = String): string {
  return value > 0 ? format(value) : DASH;
}

/** The hero label: full-journey framing plus the phase-aware secondary line. */
export function summaryJourneyFraming(data: YearInReviewResponse): string {
  const { route } = data;
  const parts: string[] = [];
  if (route.routeLengthKm > 0) {
    parts.push(`${formatPercent(route.percent)} of the full journey`);
  }
  if (route.homePercent !== null) {
    parts.push(`${formatPercent(route.homePercent)} of the way home`);
  } else if (route.mountDoomPercent !== null) {
    parts.push(`${formatPercent(route.mountDoomPercent)} to Mount Doom`);
  }
  return parts.join(' · ');
}

function strongestMonthLine(data: YearInReviewResponse): string | null {
  const month = data.journey.strongestMonth;
  if (!month || month.km <= 0) return null;
  return `Strongest month · ${monthName(month.month)} · ${formatKm(month.km)} km`;
}

function summaryVerse(data: YearInReviewResponse): { body: string; source: string } | null {
  if (!data.song) return null;
  const body = songPlainText(data.song.body);
  if (!body) return null;
  const source = [data.song.authorAttribution, data.song.goalTitle]
    .filter(Boolean)
    .join(' · ');
  return { body, source };
}

/**
 * Build the summary page and its poster from one response.
 *
 * The visible page and the poster share this descriptor, so the image cannot
 * drift from what the reader sees.
 */
export function buildYearInReviewSummary(data: YearInReviewResponse): YearInReviewSummary {
  const { year, user, journey, treasures, fellowships } = data;
  const badges = treasures.badges.items.slice(0, 3);
  const strongestMonth = strongestMonthLine(data);
  const verse = summaryVerse(data);
  const framing = summaryJourneyFraming(data);

  const metrics = [
    { value: metricValue(journey.activeDays), label: 'Days' },
    { value: metricValue(journey.bestStreak), label: 'Best streak' },
    { value: metricValue(journey.longestWalk?.km ?? 0, formatKm), label: 'Longest day' },
    { value: metricValue(treasures.badges.total), label: 'Badges' },
    { value: metricValue(treasures.milestones.total), label: 'Milestones' },
    {
      value: metricValue(fellowships.length),
      label: fellowships.length === 1 ? 'Fellowship' : 'Fellowships',
    },
  ];

  const posterContent: SummaryPosterContent = {
    metrics,
    badges: badges.map((badge) => ({
      name: badge.name,
      imageSlug: badge.imageSlug,
    })),
    strongestMonth,
    verse,
    signOff: SUMMARY_SIGN_OFF,
  };

  const totalKm = Number.isFinite(journey.totalKm) ? journey.totalKm : 0;
  const hero = metricValue(totalKm, formatKm);

  return {
    id: 'summary',
    title: 'The Year, Bound',
    share: {
      id: 'summary',
      title: 'The Year, Bound',
      hero,
      heroUnit: totalKm > 0 ? 'km' : undefined,
      supporting: framing ? [framing] : [],
      visual: { kind: 'summary', content: posterContent },
      theme: 'parchment',
      year,
    },
    render: () => (
      <>
        <div class="yir-summary-head">
          <p class="yir-summary-kicker">The Red Book of Westmarch</p>
          <h1 class="yir-summary-title">The Year, Bound</h1>
          <p class="yir-summary-sub">{user.username} · Chapter {year}</p>
        </div>

        <div class="yir-summary-hero">
          <div class="yir-summary-value">
            {hero}
            {totalKm > 0 && <span class="yir-summary-unit"> km</span>}
          </div>
          {framing && <div class="yir-summary-label">{framing}</div>}
        </div>

        <h2 class="yir-visually-hidden">The year in numbers</h2>
        <div class="yir-summary-metrics">
          {metrics.map((metric) => (
            <div class="yir-summary-metric" key={metric.label}>
              <strong>{metric.value}</strong>
              <span>{metric.label}</span>
            </div>
          ))}
        </div>

        {badges.length > 0 && (
          <section class="yir-summary-badges" aria-labelledby="yir-summary-badges-title">
            <h2 id="yir-summary-badges-title" class="yir-visually-hidden">Badges</h2>
            <div class="yir-badge-row">
              {badges.map((badge) => {
                const art = badgeArt(badge.imageSlug);
                return (
                  <div class="yir-badge" key={badge.slug}>
                    <div class={`yir-badge-disc${badge.rankLabel ? ` yir-badge-disc--${badge.rankLabel.toLowerCase()}` : ''}`}>
                      {art ? <ArtImage src={art} alt="" /> : badge.name.slice(0, 1)}
                    </div>
                    <span>{badge.name}</span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {strongestMonth && <p class="yir-summary-note">{strongestMonth}</p>}

        {verse && (
          <blockquote class="yir-summary-verse">
            “{verse.body}”
            {verse.source && <span>{verse.source}</span>}
          </blockquote>
        )}

        <p class="yir-summary-footer">{SUMMARY_SIGN_OFF}</p>
      </>
    ),
  };
}
