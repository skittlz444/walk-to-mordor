# Design

## Context

See `proposal.md` for motivation. The constraints that shape this design:

- The app is a Cloudflare Worker monolith with D1 as the source of truth, Preact islands for new UI, and legacy vanilla JS that must not be rewritten (`docs/architecture.md`, `docs/frontend-guide.md`).
- A dormant admin-only Wrapped implementation already exists: `handleWrappedStats` in `src/stats-handlers.ts`, `client/src/islands/WrappedIsland.tsx`, `client/src/utils/wrapped.ts`, `public/css/wrapped.css`, and their tests. It is replaced, not extended.
- The active journey is storyline-aware: `src/storyline-utils.ts` owns `resolveUserStoryline`, `listStorylineGoals`, and `applyStorylineOffset`. The old Wrapped handler ignored all three.
- Badge presentation metadata is resolved by `src/badge-presentation.ts` (`resolveBadgePresentation`). Badge and milestone artwork already exists in `public/img/achievements/` and `public/img/highres/`; no new artwork is produced in this pass.
- The design system in `docs/design-guide.md` requires CSS variables from `public/css/main.css`, no hardcoded colors, no CSS-in-JS, and stylesheet ownership by domain.
- The approved art pass now supplies the title cover, parchment, wax seal, and walker. The mockups use the real picks with CSS fallbacks if an asset is missing.

## Goals / Non-Goals

**Goals:**

- Replace the dormant prototype with one public, storyline-aware, mobile-first experience.
- Make every story card and the all-in-one summary shareable as a themed image.
- Deliver HTML mockups before implementation so layout, copy, and responsive behavior can be reviewed without generated art.
- Keep the change migration-free and dependency-free.
- Retire the old implementation so there is one code path and one API.

**Non-Goals:**

- No public share links, share tokens, social feed, comments, or server-side image rendering.
- No year picker or archive UI in this change. The API accepts an explicit year for testing, but the UI resolves the seasonal year.
- No snapshot/frozen data table. The experience recomputes from current progress.
- No AI narration, audio, PDF export, or analytics events. The Year in Art continues to use the existing milestone paintings; no new milestone art is generated.
- No changes to achievement, campaign, challenge, or journal behavior; this change only reads them.
- No rewrite of legacy vanilla JS.
- No 4:5 share image; every page poster is 1080×1920 (9:16).
- No community campaign UI; the Community card stays dormant until aggregate data exists.

## Decisions

### D1. Two routes, one island, minimal shell

- `GET /year-in-review` renders the story experience at the title card.
- `GET /year-in-review/summary` is a deep link into the same story with The Year, Bound card active; there is no separate summary document flow.
- Both use a new `renderYearInReviewPage.ts` and the same `YearInReviewIsland`; the island reads the pathname only to pick the starting card.
- `renderLayout` gains a `minimal` option that omits the global header/drawer and global banners/modals, while still loading styles, the island bundle, and `main.js`. This is preferable to CSS-hiding the standard shell because it keeps the full-screen route semantically clean and avoids mounting the drawer.
- Alternative considered: embed the experience in the existing Stats tab. Rejected — it cannot feel full-screen, cannot support a dedicated summary route, and keeps the old admin-gated surface alive.

### D2. Seasonal year resolution

- The review year is the calendar year, January 1 through December 31. The current year uses Jan 1–today; a completed year uses the full Jan 1–Dec 31 window.
- The client resolves the review year: `?year=YYYY` when present and valid; otherwise the current UTC year, except in January, when it uses the previous year. The banner uses the same resolver so its CTA opens the completed year.
- The API mirrors the default for direct calls: current year, or previous year in January. It accepts an explicit `year` for testing and future archive work.
- There is no year picker, no “as of” date, and no partial-year disclaimer anywhere in the experience or share images.
- The seasonal banner, the drawer's own seasonal item, and the Stats entry stay available through January 31 and show the completed previous year. Out of season (February–November), the Stats entry remains available and resolves to the current year; the seasonal banner and the drawer item are not shown.
- Alternative considered: always show the most recent year with data. Rejected — it makes the “year” implicit and makes the banner and route disagree.

### D3. API contract

One endpoint: `GET /api/year-in-review?year=YYYY` (authenticated, `validateSession`). The response is grouped by card so the client does not need to reconstruct meaning:

```ts
interface YearInReviewResponse {
  year: number;
  user: { username: string; joinedAt: string | null };
  journey: JourneySummary;
  route: RouteSummary;
  treasures: TreasureSummary;
  fellowships: FellowshipSummary[];
  words: WordsSummary | null;
  song: SongSummary | null;
  trials: TrialsSummary;
  community: CommunitySummary | null;
}

interface JourneySummary {
  totalKm: number;
  activeDays: number;
  averageKmPerActiveDay: number;
  bestStreak: number;
  bestStreakStart: string | null;
  bestStreakEnd: string | null;
  longestWalk: {
    date: string;
    km: number;
    endKm: number;
    milestones: MilestoneSummary[];
  } | null;
  firstWalkDate: string | null;
  lastWalkDate: string | null;
  monthly: { month: number; km: number; activeDays: number }[]; // 12, zero-filled
  strongestMonth: { month: number; km: number } | null;
  weakestMonth: { month: number; km: number } | null;
}

interface GoalSummary { id: number; title: string; distance: number; imageId: string | null; }

interface RouteSummary {
  storyline: { slug: string; title: string; pathKey: string };
  startKm: number;
  endKm: number;
  routeLengthKm: number;
  percent: number;
  mountDoomKm: number | null;
  mountDoomPercent: number | null;
  homePercent: number | null;
  startGoal: GoalSummary | null;
  endGoal: GoalSummary | null;
  nextGoal: (GoalSummary & { kmToGo: number }) | null;
}

interface TreasureSummary {
  milestones: { total: number; items: MilestoneSummary[] };
  badges: { total: number; items: BadgeSummary[] };
}

interface MilestoneSummary {
  id: number;
  title: string;
  distance: number;
  special: string | null;
  imageId: string | null;
  isMajor: boolean;
}

interface BadgeSummary {
  slug: string;
  name: string;
  imageSlug: string | null;
  rankLabel: string | null;
  count: number;
}

interface FellowshipSummary {
  id: number;
  name: string;
  yearKm: number;
  userKm: number;
  contributionPct: number;
}

interface WordsSummary {
  count: number;
  excerpt: { goalTitle: string; body: string } | null;
}

interface SongSummary {
  contentId: number;
  title: string;
  body: string; // Code-owned excerpt, or authored goal_content Markdown when present; client sanitizes/renders
  authorAttribution: string | null;
  goalTitle: string;
}

interface TrialsSummary {
  encountersCompleted: number;
  campaignsJoined: number;
  campaignsCompleted: number;
}

interface CommunitySummary {
  totalKm: number;
  walkers: number;
  percentile: number | null;
}
```

- `journey.totalKm` is the raw year distance; `route.startKm`/`endKm` are storyline-adjusted cumulative positions; `route.routeLengthKm` is the full active route length. The card shows the raw year distance and the adjusted route framing.
- `treasures.badges.total` counts earned instances in the year; `items` is unique definitions with a year `count`, newest first. `rankLabel` comes from `resolveBadgePresentation(metadata, totalEarnedCount)` so repeatable badges show their rank at year end.
- `treasures.milestones.items[].isMajor` is true when `special !== null` or the milestone distance matches a journey badge threshold for the active storyline within 0.5 km. The Year in Art orders the editorial primary pool first, then major status; the API returns all items.
- `words.excerpt` is the user's longest journal entry created in the year, trimmed server-side to ~280 characters at a word boundary. Plain text only.
- `song` is `null` when no passed goal this year has a curated positive verse. Otherwise it contains one entry from the code-owned verse set (`src/year-in-review-quotes.ts`), selected deterministically from `userId:year`; an authored `goal_content` row may supply the body when present. The body is sanitized/rendered client-side and trimmed to ~600 characters at a word boundary for the card and share image.
- `community` is `null` when the aggregate fails or the community feature is dormant; the Community card is omitted. The remaining cards renumber; there is no fallback card and no placeholder.
- Response error behavior: `401` unauthenticated, `400` invalid year, `500` only when required journey data fails. Optional section failures are logged and returned as empty/null.
- Year validation: exactly four digits and between 2000 and 2100 inclusive; anything else is a `400`. The default year follows the January rule in D2.
- `weakestMonth` is the lowest monthly km among months with at least one active day; it is `null` when the year has no active days. The card derives the strongest/quietest copy from `monthly`, `strongestMonth`, and `weakestMonth`.
- The Community card's “roads to Mordor” line is derived client-side as `round(totalKm / 2863.02)`; it is not a separate API field.

### D4. Year-scoped statistics and date handling

- Dates are stored as `YYYY-MM-DD`; use string comparisons for the year window, not `Date` arithmetic.
- Window: `start = YYYY-01-01`, `end = min(today, YYYY-12-31)` for the current year; `YYYY-12-31` for a past year.
- One progress query returns `date, distance` for the window. Compute in JS:
  - `totalKm = sum(distance)`.
  - `activeDays = count(distance > 0)`; `progress` is unique per user per date, so this is also the number of active days, not “walks”.
  - `bestStreak` over distinct active dates using UTC date parsing, plus `bestStreakStart` / `bestStreakEnd` for the streak's first and last dates.
  - `longestWalk` = the maximum positive-distance row, with the storyline-adjusted cumulative `endKm` at that date and the milestones crossed that day; `null` when there are no active days. The milestone list is derived from required progress + goals, not from the optional Treasures section.
  - `monthly` = 12 zero-filled buckets.
  - `firstWalkDate` / `lastWalkDate` from active rows.
  - `averageKmPerActiveDay = activeDays > 0 ? totalKm / activeDays : 0`.
  - `strongestMonth` / `weakestMonth` from months with at least one active day; both `null` when there are none. When only one month has active days, `strongestMonth` and `weakestMonth` are the same and the card omits the quietest line.
- Future-dated walks are excluded from the window for the current year; zero-distance rows do not count as active days or streaks.
- `progress` has no multiple entries per day (`UNIQUE(date, user_id)`), so copy must say “days on the road”, not “walks logged”. This is a deliberate correction to the old implementation.

### D5. Storyline-aware route and milestones

- Resolve the user's storyline with `resolveUserStoryline`; load goals with `listStorylineGoals`.
- `rawBeforeYear` = sum of progress before `start`; `rawAtYearEnd` = `rawBeforeYear + totalKm`.
- `startKm = applyStorylineOffset(rawBeforeYear, offset)`; `endKm = applyStorylineOffset(rawAtYearEnd, offset)`; both clamp at 0.
- `route.routeLengthKm` = the active storyline's last goal distance (6422.88 for `frodo-sam`). `route.percent = routeLengthKm > 0 ? min(100, endKm / routeLengthKm * 100) : 0`, rounded to one decimal.
- These constants are the seeded goal distances (`3991 mi × 1.60934` and `1779 mi × 1.60934`, rounded to two decimals), not the achievement badge thresholds in `0144_seed_journey_badges.sql`. Tests must assert against the seeded goal rows or use a tolerance, never copy the badge thresholds.
- `route.mountDoomKm` = the active storyline's first goal whose title contains "Mount Doom", if present; `route.mountDoomPercent = mountDoomKm > 0 ? min(100, endKm / mountDoomKm * 100) : null`. This is the outbound framing ("x% of the way to Mount Doom").
- `route.homePercent` = `endKm >= mountDoomKm && routeLengthKm > mountDoomKm ? min(100, (endKm - mountDoomKm) / (routeLengthKm - mountDoomKm) * 100) : null`. This is the return framing ("x% of the way home").
- The Road card labels `route.percent` as **of the full journey**, which includes the return, and never as "to Mount Doom". It shows the outbound line when `homePercent` is null, the return line when it is not, and the "Mount Doom reached" callout when `startKm < mountDoomKm && endKm >= mountDoomKm`. The callout keeps a low return percentage in context. The Road card uses `map-fragment.webp` on the outbound phase and `map-fragment-return.webp` on the return phase; the Road share image follows the same phase. The return footer derives `sinceMountDoomKm = max(0, endKm - mountDoomKm)` client-side; it is not a new API field.
- `startGoal`/`endGoal` = the last goal at or before the position; `nextGoal` = the first goal after `endKm`, with `kmToGo = max(0, distance - endKm)`.
- Goal-less storyline: `routeLengthKm` and `percent` are 0, all goal fields are `null`, and the Road card shows “The road is not charted yet.” The Road Ahead card shows “The road ahead is unwritten.” with a return-to-journey action. The rest of the experience still renders.
- Milestones = goals with `distance > startKm && distance <= endKm`. Each milestone carries `isMajor`, true when `special !== null` or its distance matches a journey achievement badge threshold for the active storyline within 0.5 km. The API returns all items. The Year in Art orders the editorial primary pool first, then major status, capped at six, filling only when needed; Treasures and the Summary show only the milestone count. `milestones.total` keeps the unfiltered count.
- Limitation: `users.storyline_distance_offset` is current, not historical. If the user changed storylines mid-year, start-of-year position is approximate. Label the framing as the active storyline if the UI needs a caveat; do not block the feature on historical offsets.
- The `1797.28` constant is deleted. Tests assert the `frodo-sam` route total and the Mount Doom threshold against the seeded goal data.

### D6. Optional sections and query strategy

- Required: progress rows, cumulative before year, storyline + goals.
- Optional, assembled with `Promise.allSettled` after the required data:
  - **Badges:** one CTE query joining `user_achievement_instances` and `achievement_definitions` for earned instances in the year, plus total counts per definition for rank resolution. Resolve presentation in TypeScript.
  - **Fellowships:** one query over `party_members` + `parties` + `party_progress_log`, grouped by party, `HAVING party_year_km > 0`, excluding dissolved parties. Contribution = user year km / party year km. Reuse the pattern in `handleWeeklyStats`.
  - **Words:** count + longest excerpt (two queries; run in parallel with the other optional work).
  - **A Song for the Road:** load the code-owned verse set from `src/year-in-review-quotes.ts`, filter to goals inside the year's cumulative range, and optionally join a matching `goal_content` row for the body. Pick one entry deterministically from `userId:year`; `null` when none qualifies.
  - **Trials:** one query with scalar subqueries for completed encounters, campaigns joined, and campaigns completed in the year.
  - **Community:** aggregate total/walkers; percentile only when walkers ≥ 20, with a `try/catch` that returns `null` on failure or when the community feature is dormant. A null aggregate omits the Community card; the card sequence renumbers.
- **The Year in Art:** filter `treasures.milestones.items` to ids present in `YEAR_IN_ART_GROUPS`; rank by `PRIMARY_ART_ORDER` index first, then `isMajor`, then distance; take up to six, at most one per visual grouping (`client/src/components/year-in-review/cards.tsx:86,195`). The visual shortlist and 2×3 pairing guidance live in `year-in-art-candidates.md`.
- **Major milestone thresholds:** one small query reads `achievement_definitions` where `badge_type = 'journey'` and the metadata storyline matches; this is core for `isMajor`. If it fails, `isMajor` falls back to `special !== null` and the page still renders.
- **Song shortlist:** `src/year-in-review-quotes.ts` owns the curated positive verse set (goal title, goal distance, excerpt, attribution, phase) because `goal_content` has no seeded rows. When an authored `goal_content` row matches, it can supply the body; otherwise the code-owned excerpt is used. The final set keeps all 30 approved placements at their original approved goals; no poem was re-placed. The four rejected entries are removed. A2 (250–500 km) has no approved verse after the removals; the Song card is conditional and is omitted for a year whose passed goals fall only in that band. The table is `song-shortlist.md`; verified distances must be copied into the code set. Adding a quote is a config/code change, not a migration.
- No `db.batch` requirement; parallel `Promise.allSettled` is enough and keeps each query independently recoverable. If D1 serializes them, the queries are small enough.
- No new migration or index. `progress(date)` and `progress(user_id)` already support the filters; the year scan is bounded by the date index.

### D7. Card model and sequence

- The story is a title card plus up to twelve story cards: `where-began`, `road`, `shape`, `rhythm`, `year-in-art?`, `treasures`, `fellowship?`, `words?`, `song?`, `community?`, `summary`, `road-ahead`.
- **The Year, Bound** is the last story card before Road Ahead: same card shell, same 9:16 shape, counted in progress, and shareable with its existing poster. `/year-in-review/summary` deep-links to it rather than rendering a second page shape.
- `buildYearInReviewCards(data)` returns an ordered array of card descriptors. Where the Road Began, The Year, Bound, and Road Ahead are always present. The Year in Art is included only when at least four curated images are available; Fellowship only when `fellowships.length > 0`; Words only when `words !== null && words.count > 0`; Song only when `song !== null`; Community only when `community !== null`.
- The always-on count is seven. With every optional card the story has twelve cards; with community dormant it has eleven; with no optional card it has seven.
- Each card carries `id`, `title`, `eyebrow`, `render(data)`, and a minimal `share` identity (`id`, `title`). The share flow captures the rendered card DOM, so there is no parallel poster description to drift.
- Roman-numeral eyebrows follow the card's position in the built array. When any optional card is omitted, later numerals renumber rather than leaving a gap.
- The Year in Art is a separate card, never folded into Treasures: up to six curated milestone paintings in a 2×3 grid (2×2 when four or five), ordered by the editorial primary pool and then major status, at most one per visual grouping. Treasures is badges + counts + the trials line only: up to six badge emblems in a three-column grid, which wraps to two rows when six are earned so the card uses its spare height instead of stopping at three.
- **Art lightbox:** selecting a painting opens `ArtLightbox`, rendered outside the `.yir-card` so the poster clone can never capture the overlay. It is a `role="dialog"` `aria-modal` labelled by the painting title, rendered over the story; Escape, the close control, and a backdrop click close it; Tab is trapped inside; focus lands on the close control and returns to the triggering painting button.
- **Quote fit:** the Words excerpt and the Song verse render through `FitText`, which measures the inner block against the card content box. Short copy keeps the design size (23 px Words, 32 px Song); long copy binary-searches a smaller size down to a 14 px floor. If the floor still overflows, the box becomes the card's internal scroll container (`data-overflow="true"`) instead of pushing the footer out. The fitted inline size lives on the card DOM, so the poster inherits exactly the size the reader saw.
- Where the Road Began uses `route.startGoal` (including its `imageId`), `route.startKm`, and `journey.firstWalkDate`. The first-step variant requires `firstWalkDate` inside the review year and, when `user.joinedAt` is present, `joinedAt` inside the review year; the `joinedAt` check is a proxy that stops a veteran's clamped storyline offset from looking like a first year. A user who registered before the year but first walked this year keeps the start-of-year milestone framing. When `joinedAt` is absent, the variant falls back to `route.startKm <= 0`.
- The Song card renders the verse title, body (sanitized Markdown or plain text), attribution, and source goal. It never appears when `song` is null. The selection is stable per user/year.
- Rhythm carries the cadence in its upper half (active days, best streak, average day, longest day, active months) and the year's longest walk in its lower half. The longest-day block uses `longestWalk.milestones` (required data derived from progress + goals) and shows the date, distance, last crossed milestone, and that milestone's painting as a compact art strip. When no milestone was crossed it falls back to the typographic date-and-distance block. It never depends on the optional Treasures section, and the card fills both halves.
- Progress is “n of total” based on the built array, not a fixed count. The summary is a story card, so it appears in the indicator and in the “n of total” announcement.
- Every page has a share action, including the title card and The Year, Bound; there are no exceptions. The title share is a raster of the title card, with its cover, chapter, user name, seal, and year.

### D8. Sharing: per-card and summary

- `client/src/utils/cardPoster.ts` rasterises the visible card; `client/src/utils/yearInReviewShare.ts` owns share/download orchestration.
- **One mechanism:** the poster is the card DOM, not a second layout. `captureCardPoster(cardEl)` deep-clones the active `.yir-card`, removes `.yir-share`, inserts `<span class="yir-poster-url">wtm.haydencarson.com</span>` into `.yir-card-topline`, and rasterises the clone at 390×693.333 (9:16) inside a 1080×1920 canvas. The wrapping SVG is built at the page viewport width (16:9 height) and scales the card to fill it, so the inlined `@media` rules resolve exactly as they do for the card on screen; a fixed 1080px SVG would always take the `min-width: 768px` desktop branch on phones.
- **Title, story cards, and The Year, Bound:** all use the same clone-and-raster path. The title card keeps its cover and wax seal; the summary keeps its six metrics, up to six badges in two rows of three, strongest month, and verse because they are already in its DOM.
- **No canvas approximations:** the old canvas visual renderers (bar chart, treasures, community, fellowship, quote, stats, summary, map) are removed. If a card changes, its poster changes with it.
- **Assets:** fetch and inline both stylesheets (including `@font-face` WOFF2 and the parchment textures), every `img[src]`, and every SVG `<image href>` route-map tile as data URIs before serializing. `font-display: swap` is disabled in the captured CSS so the raster never uses the fallback face. All card images are same-origin.
- **Poster fit:** the 390×693.333 card frame must not scroll. The Playwright share test clones each target into that frame in the page's own viewport (the same media context the SVG is built in), asserts `scrollHeight <= clientHeight`, and then downloads the real 1080×1920 poster.
- **Square corners:** the card's square surfaces are preserved by the DOM clone; no canvas clipping or rounded-rect approximation is drawn.
- **Poster omits navigation:** besides `.yir-share`, the clone removes `.yir-state-cta` — Road Ahead's return-to-default-view link — because a still image cannot honour a tap. The share control's top-line slot is still replaced by the URL.
- **Poster URL:** the small `wtm.haydencarson.com` label uses `--yir-parchment-muted`, 11 px, normal case, and the same trailing top-line slot as the share control. It is the only difference between the card and its poster.
- **Native share:** if `navigator.canShare?.({ files: [file] })` and `navigator.share` exist, share the file; otherwise download via an object URL. Show an inline `role="status"` result, including a retry on raster failure.
- **Failure is loud:** a failed font, texture, image, or map-tile fetch throws; the island shows the retryable error. There is no silent fallback to a different poster layout.
- **No public link:** the share is an image only. A future change can add a public token route.
- Alternative considered: render share cards server-side with a headless browser. Rejected — no browser service, no new dependency, and the client already has the card.

### D9. Theme, sizing, and motion

- Add the new palette variables to `:root` in `public/css/main.css` (the design guide requires tokens there):
  - `--yir-bg: #0a0908`, `--yir-bg-warm: #14100c`
  - `--yir-parchment: #efe2c4`, `--yir-parchment-deep: #e3d0a8`, `--yir-ink: #2b1d12`
  - `--yir-gold: #d4af37`, `--yir-gold-bright: #f2d675`
  - `--yir-red: #8b1e1e`, `--yir-red-deep: #7a1f1f`, `--yir-text: #f5efe2`
  - `--yir-text-muted: #a89a80`, `--yir-line: rgba(212, 175, 55, 0.28)`, `--yir-line-soft: rgba(212, 175, 55, 0.14)`, `--yir-shadow: rgba(0, 0, 0, 0.55)`
  - Parchment ink set: `--yir-parchment-ink: #5b4024`, `--yir-parchment-muted: #6f5029`, `--yir-parchment-accent: #7a4b1e`, `--yir-parchment-edge: #d4bb8b`, `--yir-parchment-line: rgba(139, 90, 43, 0.35)`, `--yir-parchment-line-soft: rgba(139, 90, 43, 0.2)`
  - Supporting ink tokens: `--yir-gold-ink: #1a1208`, `--yir-brown: #8b5a2b`, `--yir-badge-well: #1b150f`, `--yir-sunrise-low: #6b4c20`. The retired dark-card gradient tokens (`--yir-card-top`, `--yir-card-bottom`, `--yir-sunrise-mid`) are removed from `main.css`.
- The mockup CSS uses these values as literals for review; the production stylesheet must use the tokens, not the literals.
- `renderLayout` includes `public/css/year-in-review.css` for every non-minimal page because the seasonal banner is mounted site-wide. The full-screen experience is minimal and adds the same file explicitly. Do not add it to `BASE_STYLESHEETS`; remove `wrapped.css` from that list.
- **All parchment (owner review round 2):** every story card and The Year, Bound use the real `parchment.webp` / `parchment-b.webp` textures, alternating A/B down the page. The dark card branch is retired; the stage behind the cards stays dark. Stat tiles, badges, trials line, percentile tag, map block, community rings, contribution bar, footer, share control, and the seasonal banner all use the parchment ink palette at AA contrast.
- **Square corners (owner review round 2):** `--yir-card-radius: 0` and every inner rectangular surface (art, map, stat tiles, percentile tag, summary metrics, contribution bar, text buttons, banner, state CTA) is square. Circles are reserved for badge discs, progress dots, community rings/dots, the share icon button, the wax seal, the retained fellowship avatars, the banner mark, and the loading orb. The parchment-muted ink is `#6f5029` so 9–11 px labels clear AA on the darkest texture fibres.
- Mobile-first sizing:
  - Story stage: full `100dvh`; card max-width `420px`; card radius `0`; card padding `24px`.
  - At the 390px frame, the mockup targets are: hero numeral `56px`, page title `32px`, card title `20px`, body `16px/1.55` (card body `14px/1.55`), eyebrow `10px` with `0.2em` tracking.
  - The CSS may use `clamp()` for fluidity, but it must land on those values at 390px so the mockup remains the approval reference.
  - Desktop (≥ 768px): dark stage with the card centered; side arrows; the card keeps a `420px` width and `min(760px, calc(100dvh - 6rem))` height.
  - Controls: ≥ 44×44px; visible focus ring using existing focus tokens.
- Display type: **EB Garamond for everything** (chosen) — chapter titles, card titles, hero numerals, quotations, UI labels, and body. Self-host Latin regular (`400–700`) and italic (`400–600`) WOFF2 files, ~92 KB total, with `font-display: swap`; do not load Google Fonts at runtime. The mockups use `mockups/assets/eb-garamond-normal.woff2` and `eb-garamond-italic.woff2`; `mockups/fonts.html` records the comparison. Georgia is the fallback only.
- Motion: fade/translate between cards (250–300ms), optional route draw (≤ 800ms), count-up on hero numbers (≤ 600ms). All non-essential motion disabled under `prefers-reduced-motion`. No autoplay audio.
- Texture: the approved raster parchment textures (`parchment.webp` A, `parchment-b.webp` B) with a light parchment scrim that keeps ink at AA; CSS gradients remain the fallback when an asset is missing.

### D10. HTML mockups are the first work product

- Location: `openspec/changes/red-book-year-in-review/mockups/`.
- **Historical artifact:** the gallery is the round-1 approval artifact. It is superseded by the shipped experience; the current card layout, copy, and share behaviour are defined by this `design.md` and `specs/year-in-review/spec.md`, and by the running app. Do not treat the gallery as a current visual reference for rounds 3–5.
- `index.html` is a review gallery: a 390×844 mobile frame for every screen, desktop stage views for representative screens (Title, Road, Shape, Treasures, Summary), a share-poster section, and a token swatch panel. The story-card desktop shell is identical across the remaining cards; the gallery states this explicitly.
- `mockup.css` uses the real palette, type scale, spacing, radii, and control sizes. The approved artwork is integrated as `<img>` assets; no CSS placeholder slots remain.
- The gallery covers the round-1 screens: Title, Where the Road Began, Road (outbound and return-phase variants), Shape, Rhythm, The Big Day (retired in round 3; merged into Rhythm), The Year in Art (2×3), Treasures, Fellowship, Words, A Song for the Road, Community, Road Ahead, The Year, Bound summary, share posters for Title, Road, The Year in Art, Words, and Summary, the seasonal banner, loading/empty/error states, goal-less Road/Road Ahead frames, and 7/11/12 card-count variants. Those mock share posters are illustrative of the old canvas layout, not of the shipped DOM-raster posters.
- The mockups are the approval gate for layout and copy. `mockups/fonts.html` / `screens/24-fonts.png` is the display-face comparison. The approved art picks are integrated and the final WebP/asset pipeline is complete.
- The mockups must show the per-page share control, the progress indicator, the seasonal banner, the conditional card lengths, the return-phase Road variant, the Year in Art 2×3 grid, the Community-dormant count, and the absence of any “as of” date. Round 2 moved The Year, Bound into the story before Road Ahead and removed the separate summary link.

### D11. Retirement of the prototype

- Delete `client/src/islands/WrappedIsland.tsx`, `client/src/utils/wrapped.ts`, `public/css/wrapped.css`, `client/src/islands/WrappedIsland.test.tsx`, `client/src/utils/wrapped.test.ts`.
- Remove `handleWrappedStats`, its row interfaces, `SPECIAL_MILESTONE_THRESHOLD`, and `buildWrappedNarrative` from `src/stats-handlers.ts`; keep `formatDate` (used by heatmap).
- Remove the wrapped route and import from `src/index.ts`; remove the wrapped tests from `tests/api/stats-handlers.test.ts`.
- `StatsIsland` drops the `wrapped` tab enum, admin gating, and embedded island; it renders an `<a href="/year-in-review">Year in Review</a>` tab link instead. Update `StatsIsland.test.tsx` accordingly.
- Remove `wrapped.css` from `renderLayout.ts` `BASE_STYLESHEETS`.
- No migration and no data cleanup are required; the old endpoint wrote nothing.

### D12. Entry points

- **Stats tab:** a link styled like the existing tabs, always available (subject to auth). It opens `/year-in-review` (the island resolves the seasonal year).
- **Seasonal banner:** a compact `YearInReviewBannerIsland` mounted site-wide by `renderLayout` for every non-minimal page, immediately after the header and before `<main>`. It renders only during December–January for authenticated users, uses a season-scoped dismissal key (`yir-banner-dismissed-<seasonYear>`), and its CTA opens `/year-in-review?year=<seasonYear>` in the full-screen experience.
- **Seasonal drawer item:** during December–January `DrawerIsland` renders Year in Review as its own top-level link immediately before Stats, pointing at `/year-in-review?year=<seasonYear>` and closing the drawer like the other links. It does not read the banner dismissal key, so a dismissed banner never hides the navigation path. From February onward the item is absent and Stats remains the entry. The season check and year rule live in `client/src/utils/yearInReview.ts` (`isYearInReviewSeason`, `resolveSeasonYear`) and are shared with the banner, so there is one seasonal rule.
- The banner is not mounted on the full-screen experience (`minimal: true`) or on the standalone auth/password-reset pages, which do not use `renderLayout`. Its CSS file is loaded globally by `renderLayout` for non-minimal pages and explicitly by the minimal experience page.
- **Returning to the default view:** Road Ahead's return action, the experience's top-bar Exit control, and the Escape key all send the reader to the saved `defaultViewMap` preference: `/map` when it is set, otherwise `/journey`. The label follows the destination (“Return to the map” / “Return to the journey”). The CTA is omitted from the Road Ahead poster as before.

### D13. Accessibility and interaction

- The experience is a carousel of `role="group"` slides inside a labelled `role="region"`; each slide has `aria-roledescription="slide"` and `aria-label="<n> of <total>: <title>"`.
- Inactive cards remain mounted for transitions but are `inert` and `aria-hidden="true"`; a visually hidden `aria-live="polite"` region announces the current card.
- Keyboard: Left/Right arrows, Home/End, Escape exits to the user's default view (`/map` when the `defaultViewMap` preference is set, otherwise `/journey`). Focus starts on the carousel region; the controls remain tabbable.
- Touch: horizontal swipe threshold ~50px, only when horizontal movement dominates; vertical scrolling is never hijacked. A tap/click on the card outside an interactive control advances to the next card; the title card's “Tap to open” uses the same gesture.
- Reduced motion: no count-up, no route draw, instant card swaps.
- The share control is the standard three-node share glyph, 44×44px, with an accessible name that includes the page title. Share status is announced via `role="status"`.
- Art modal focus: opening a painting focuses its close control, Tab and Shift+Tab cycle inside the dialog, and closing returns focus to the painting button that opened it; body scroll is locked while the modal is open. Escape and the Tab trap listen on `document` and a `focusin` guard restores focus to the close control, so clicking a non-focusable part of the dialog (painting, caption, padding) cannot strand focus on `<body>`.
- Fitted quotations keep a 14 px floor; below that the card scrolls internally rather than reflowing its footer, and the fitted size is preserved in the poster. Because the poster captures only the visible box, an extreme quote that falls back to internal scrolling shows just its first visible lines in the shared image while the live card can scroll to the rest.
- The Year, Bound's verse stays at a fixed 13 px while Words and the Song use `FitText`: it is a supporting line beneath the metrics and badges, drawn from the curated (bounded) quote catalog, so shrinking it would not free meaningful space or improve hierarchy, and `Summary.tsx` keeps that comment beside the blockquote.
- Contrast: parchment-on-dark and ink-on-parchment pairs are checked against WCAG AA. Gold is used for large text/accents, not small body copy.
- The Year, Bound is a normal carousel card: same swipe/tap/keyboard contract, with headings ordered under the card title (h3) and internal sections at h4.

### D14. Testing and verification

- Backend (`tests/api/year-in-review-handlers.test.ts`):
  - 401 unauthenticated; 400 invalid year; January default year (unit-test `resolveDefaultYear` with an injected date).
  - Totals, active days, streak, longest day, monthly buckets, first/last; current-year future rows excluded; leap year; zero-distance rows.
  - Route total 6422.88 for `frodo-sam`; offset applied; milestone range and threshold filtering; next goal.
  - Badge year filtering and rank label; fellowship contribution; words excerpt; trials; community threshold and percentile fallback.
  - Optional query failures do not fail the response.
- Client (`client/src/islands/YearInReviewIsland.test.tsx`, `client/src/utils/yearInReview.test.ts`, `client/src/utils/yearInReviewShare.test.ts`):
  - Fetch success/error/empty; conditional card sequences; progress count; navigation; keyboard; reduced motion; share renderer called per card and summary; canvas failure status.
- Playwright (`tests/ui/year-in-review.spec.js`):
  - Authenticated route renders; card navigation works; summary route renders; share download event fires; mobile viewport; axe scan; no “as of” text.
- Commands: `npm test`, `npm run test:client`, `npm run test:ui`, `npm run lint`, `npm run check`.
- The old wrapped tests are deleted, not skipped.

### D15. Rollout and compatibility

- Deploy order: new API + route + island first, then remove the old route/UI in the same release. Because the deploy is atomic, there is no window where both are needed.
- During development, test locally with `ALLOW_TEST_AUTH` and seed data. If an admin preview in production is desired, temporarily gate the Stats entry/route on `isAdmin` and remove the gate before public launch; the final code has no admin-only branch.
- Rollback: redeploy the previous Worker version. The feature is read-only and stores no state, so rollback has no data implications.
- Browser support: current Chrome/Safari/Firefox/Edge. `navigator.share` is feature-detected; download is the universal fallback.
- No migration, no new binding, no new dependency, no environment variable required.

## Asset slots

The approved picks are integrated in the mockups and the final WebPs, ornament SVGs, and seal cutout are produced; `artwork-plan.md` records the results. The experience must still render with the CSS fallbacks when an asset is missing.

The title share originally used a two-pass 9:16 vertical extension of the same `book-cover` landscape (SDXL Juggernaut XL Inpainting XI; top shelf pass, bottom desk pass; the book region is composited back unchanged after each pass) for a canvas-drawn poster. That poster path is retired — the title poster now rasterises the title card, which uses `book-cover` — and the extension asset `book-cover-share.webp` is deleted. The history stays in `artwork-plan.md` and `inpaint-research.md`; do not reintroduce a second book asset.

| Slot | Suggested output | Used by | Fallback |
|---|---|---|---|
| `book-cover` | `public/img/year-in-review/book-cover.webp`, 2048×1152 | Title card | CSS leather gradient + gold border |
| ~~`book-cover-share`~~ (retired) | ~~`public/img/year-in-review/book-cover-share.webp`, 1152×2048~~ | No longer used: the title share poster rasterises the title card, which uses `book-cover` | Historical: approved two-pass vertical extension of `book-cover` (Juggernaut XI) for the retired canvas title poster; file deleted, history in `artwork-plan.md` / `inpaint-research.md` |
| `parchment` | `public/img/year-in-review/parchment.webp` (A), `parchment-b.webp` (B), 1024×1024 seamless to visual tolerance each | Title, Words, Summary, share posters; A/B alternate by surface | CSS parchment gradient + inline SVG noise |
| `wax-seal` | `public/img/year-in-review/wax-seal.webp`, 512×512 | Title, closing | CSS red disc + ring glyph |
| `map-fragment` | `public/img/year-in-review/map-fragment.webp`, 1600×900 | Road card, Road share | Cropped from existing map tiles (no generation); dark gradient overlay |
| `map-fragment-return` | `public/img/year-in-review/map-fragment-return.webp`, 1600×900 | Return-phase Road card | Cropped from existing map tiles (Mordor → Minas Tirith); no generation |
| `eb-garamond` | `public/fonts/eb-garamond-{normal,italic}.woff2`, ~92 KB | All year-in-review text | Self-hosted EB Garamond 400–700 / italic 400–600 (OFL); not generated |
| `ornaments` | `public/img/year-in-review/ornaments/*.svg` | Card corners, dividers | CSS rules/borders |
| `lone-walker` | `public/img/year-in-review/lone-walker.webp`, 1024×1024 | Road Ahead / closing | No image; type-only |

Final artwork outputs must follow `docs/asset-workflow.md` (WebP, sizing, versioning) and must not block the experience when an asset is missing. Parchment tiles are seamless to visual tolerance: the measured boundary discontinuity is ~1–2 grey levels, invisible at 1:1 and at 8× amplified inspection.

## Risks / Trade-offs

- **Community aggregate cost** → One bounded year scan; percentile only for cohorts ≥ 20 and wrapped in `try/catch`; aggregate returns even when percentile fails. If it becomes slow, split it into a second cached endpoint later.
- **Historical storyline switches** → The offset is current, not historical; start-of-year position is approximate when an offset changed mid-year. Document the limitation; do not add an offset history table in this change.
- **Per-card Canvas drift** → Card renderer and share renderer share one descriptor; share images are 9:16 and mirror the visible card. A visual Playwright check covers the primary cards.
- **iOS share gesture timing** → Prepare the canvas synchronously from already-loaded data, then call `navigator.share` inside the click handler; if preparation requires awaits, keep them short and test on a real device. Download fallback always works.
- **Generated art fallbacks** → The layout must still read with CSS-only texture and placeholders if the generated cover, parchment, seal, or walker is missing. The mockups include the approved picks and keep the fallbacks.
- **Year boundary in January** → The resolver explicitly uses the previous year in January; tests pin it so the New Year’s Day experience is not an empty current-year page.
- **Copy honesty** → `progress` is one row per day, so the UI says “days on the road” and “average per active day”, never “walks logged”.

## Migration Plan

1. Build and approve the HTML mockups (first work). No code changes.
2. Add the token variables to `main.css`; add `year-in-review.css`; add the minimal layout option and the new page renderer/routes.
3. Add the API handler + types + tests; verify against seeded storylines, offsets, badges, parties, journals, encounters, campaigns, and community data.
4. Build the island, card renderers, navigation, empty/error states, and summary view.
5. Add the share utility and per-card/summary share buttons; test native share and download on mobile.
6. Add the Stats tab link and the site-wide seasonal banner; test the seasonal window, dismissal key, and single mount per page.
7. Remove the old wrapped handler, island, utility, CSS, tests, and global stylesheet link.
8. Run Jest, Vitest, Playwright, lint, and `npm run check`; verify asset counts and versioning.
9. Deploy; verify the route, Stats entry, banner, and share flow in production.

No database migration. No new dependency. Rollback is a Worker version rollback.

## Open Questions

- Share extension (historical): `two95-s271828`, the two-pass Juggernaut XI extension, was integrated into the canvas title poster; that poster path is retired and `book-cover-share.webp` is deleted. The clean 512×512 RGBA `wax-seal.webp` cutout is still in use.
- The Year in Art grouping/primary set is approved; the implementation-time readability check remains.
