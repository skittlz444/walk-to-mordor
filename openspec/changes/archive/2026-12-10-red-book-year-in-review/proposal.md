# Proposal

## Why

A year-in-review ("Wrapped") feature exists in the codebase but was never released: it is admin-only, its UI is a plain parchment card carousel, and its journey percentage is built on a wrong constant (`1797.28` treated as km, while the app's own route puts Mount Doom at 2863.02 km and the full route at 6422.88 km). It also ignores the user's active storyline and distance offset, so milestones and journey position are wrong for non-default storylines.

Since that build, the app has accumulated exactly the data a year-in-review should celebrate — badges, milestone journals, personal encounters, community campaigns, fellowships, and storyline progress. This change replaces the dormant admin-only prototype with a public, seasonal, mobile-first story experience and a share system that lets each page, and the year as a whole, leave the app as an image.

## What Changes

- **New public experience:** an authenticated, full-screen `/year-in-review` route titled **The Red Book — Your Year in Review**, replacing the admin-only Stats tab embed. The experience has a title card plus up to twelve story cards: Where the Road Began, The Road, The Shape, Rhythm (with the year's longest day), The Year in Art (conditional), Treasures, Fellowship (conditional), Words (conditional), A Song for the Road (conditional), Community (conditional until community data exists), The Year, Bound, and Road Ahead.
- **No "as of" date** is shown anywhere. The year is implicit in the page and its share images.
- **Per-page sharing:** every page — title, each story card, and The Year, Bound — can be shared on its own as a themed image, not just through the whole-year poster.
- **All-in-one summary:** a single-view **Summary** (“The Year, Bound”) compiles only key metrics: year distance, six numbers (days, streak, longest, badges, milestones, fellowships), up to six badges as two rows of three when available, strongest month, and the selected verse when available — no art grid, and can be shared as one poster image.
- **New API:** `GET /api/year-in-review` returns storyline-aware data for the experience. Core journey data is required; optional sections (badges, fellowships, journals, encounters/campaigns, community) degrade independently rather than failing the response.
- **Correct data:** journey position and milestone range come from the active storyline and honor `storyline_distance_offset`; the route total comes from the storyline's last goal (6422.88 km for `frodo-sam`), not a hard-coded "miles as km" constant.
- **Entry points:** the Stats tab becomes a link to the experience, and a dismissible seasonal banner is mounted site-wide by `renderLayout` on every non-minimal page while the feature is in season.
- **Retire the prototype:** remove `handleWrappedStats`, `WrappedIsland`, `client/src/utils/wrapped.ts`, `public/css/wrapped.css`, the admin-only Stats embed, their tests, and the global `wrapped.css` link, so only one year-in-review implementation exists.
- **Design-first work:** the change begins with HTML mockups built from the real theme tokens and sizes — mobile-first with desktop views. The approved artwork pass supplies the title cover, parchment, seal, and walker; CSS fallbacks remain.
- **No timeline commitment** is encoded in this change; work proceeds at the owner's pace.

## Capabilities

### New Capabilities

- `year-in-review`: the public seasonal experience, its data contract, storyline-aware calculations, optional section behavior, entry points, per-card sharing, and the all-in-one summary/share surface.

### Modified Capabilities

None. This change composes data already governed by `personal-challenges`, `community-campaigns`, `storyline-books`, `profile-badge-display`, and `shared-achievement-infrastructure`; it does not change their requirements. The retired admin-only prototype has no spec.

## Impact

- **Backend:** new `src/year-in-review-handlers.ts`, `src/year-in-review-quotes.ts`, and `src/renderYearInReviewPage.ts`; route registration in `src/index.ts`; removal of the wrapped handler from `src/stats-handlers.ts`. No database migration.
- **Frontend:** new `client/src/islands/YearInReviewIsland.tsx`, `client/src/utils/yearInReview.ts`, and `public/css/year-in-review.css`; a minimal page shell option in `src/renderLayout.ts`; island registration in `client/src/index.tsx`; `StatsIsland` entry change; seasonal banner island.
- **Retired code:** `client/src/islands/WrappedIsland.tsx`, `client/src/utils/wrapped.ts`, `public/css/wrapped.css`, `client/src/islands/WrappedIsland.test.tsx`, `client/src/utils/wrapped.test.ts`, wrapped tests in `tests/api/stats-handlers.test.ts`, and the `wrapped.css` base-stylesheet entry.
- **Assets:** the approved artwork pass generated the book cover, parchment, seal, and walker; the map fragments are real crops from the existing tiles. The 9:16 share extension was retired with the canvas title poster and its asset was deleted. Final WebP optimization and version/manifest checks remain.
- **Dependencies:** none added. Share images rasterise the visible card DOM to a 1080×1920 canvas through `client/src/utils/cardPoster.ts` and use `navigator.share({ files })` with a download fallback.
- **Rollout/rollback:** deploy with an admin preview first, then make the experience public for the seasonal window. Because the old implementation is removed, rollback means hiding the new entry points and route rather than restoring the prototype.
- **Risks:** the community aggregate can be expensive for large cohorts, so the Community card is dormant until data exists and the percentile is best-effort. Historical storyline switches are not recorded, so start-of-year position is approximate when an offset changed mid-year. The curated verse set is code-owned; an authored `goal_content` row is optional, and when no passed goal has a verse the card is omitted. A2 (250–500 km) has no approved verse after the owner rejected re-placements, so a year that passes only that band shows no Song card. The DOM-raster poster path must handle missing art and long text.
