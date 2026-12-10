# Tasks

## 1. Design mockups (first work, planning gate)

- [x] 1.1 Build `openspec/changes/red-book-year-in-review/mockups/index.html` and `mockup.css` using the real palette, type scale, spacing, radii, and control sizes from `design.md`; include a 390×844 mobile frame for every screen and desktop stage views for the representative screens in design D10. Verify every screen is present and the gallery opens without external assets.
- [x] 1.2 Add the per-card share control, summary link, progress indicator, seasonal banner, 7/11/12 card-count variants, Where the Road Began, The Year in Art 2×3 grid, goal-less Road/Road Ahead frames, the return-phase Road variant, Community-dormant state, A Song for the Road card, and conditional Fellowship/Words/Song/Community states to the mockups. Verify no "as of" text exists (`rg -i "as of" openspec/changes/red-book-year-in-review/mockups/` returns nothing) and the share/control placements match the design.
- [x] 1.3 Review the mockups with the owner and capture requested copy/layout changes. Approved so far; final review happens during implementation.
- [x] 1.4 If review changes behavior, update `specs/year-in-review/spec.md` and `design.md`. Verify `openspec validate red-book-year-in-review --strict` passes.
- [x] 1.5 Build a font-comparison mockup (Georgia vs Cinzel vs EB Garamond) at the actual title/hero/body sizes; capture it for owner selection. No generated imagery. See `mockups/fonts.html` and `mockups/screens/24-fonts.png`.
- [x] 1.6 Review `gap-candidates.md`: add **Where the Road Began** and **The Year in Art**, defer **The Shadow's Pursuit** to next year, skip the friends/weight cards. Verify `openspec validate red-book-year-in-review --strict` passes.
- [x] 1.7 Review `year-in-art-candidates.md` and confirm the curated 2×3 image set, scene tags, and early/mid/late balance. Groupings and sample/primary sets approved; implementation-time readability check remains.
- [x] 1.8 Review the final `song-shortlist.md`: 30 approved placements at their original goals, no re-placements, the four rejected entries removed, and A2 intentionally uncovered.

## 2. Artwork generation pass (approved prompts, GPU free)

- [x] 2.1 Stitch both map fragments from the existing z0 map tiles (`public/img/map/tiles/0`, stitched 10000×5455): Weathertop→Anduin crop 3600,1400–6000,2750 into `map-fragment.webp`, and Mordor→Minas Tirith crop 5600,3300–7300,4250 into `map-fragment-return.webp`, both resized 1600×900. Verify they use only existing map art and match the mockup assets. No GPU or generation.
- [x] 2.2 Review `artwork-plan.md` with the owner and get approval for the `book-cover` landscape + share extension, `parchment`, `wax-seal`, and optional `lone-walker` prompts; the `ornaments` are hand-authored SVG. Approved picks: landscape `141421`; share `two95-s271828`, a two-pass 9:16 Juggernaut XL Inpainting XI extension of that landscape; parchment `161803`/`314159` alternating; seal `112358` as a button; walker `112358`.
- [x] 2.3 Generate and optimize the approved assets per `docs/asset-workflow.md`; verify WebP formats and size budgets.
- [x] 2.4 Regenerate asset versions, service worker, and image manifest; verify `npm run check:assets`, `npm run check:assets:versions`, `npm run check:image-manifest`, and `npm run check:service-worker` pass.
- [x] 2.5 Add a year-in-review asset section to `docs/asset-workflow.md`; verify the documented paths and dimensions match the committed assets.

## 3. Theme foundation and shell

- [x] 3.1 Add the full `--yir-*` token set from design D9 to `:root` in `public/css/main.css`, including the parchment text/line tokens and the muted/line/shadow tokens. Verify `npm run lint` passes and the new feature CSS contains no hardcoded color values.
- [x] 3.2 Add self-hosted EB Garamond Latin regular and italic WOFF2 files to `public/fonts/` and the `@font-face` rules in the experience stylesheet; use EB Garamond for titles, card titles, quotations, UI labels, and body. Verify both files total ~92 KB, no external font request is made, and `font-display: swap` is set.
- [x] 3.3 Create `public/css/year-in-review.css` with the mobile-first card stage, desktop stage, typography, controls, share status, banner, and summary styles from `design.md`. Verify the route visually matches the mockups at 390px and 1440px.
- [x] 3.4 Add the `minimal` option to `renderLayout` so the experience omits the global header/drawer and global banners while keeping styles, islands, and `main.js`. Verify existing Jest/Playwright page tests pass and the new route renders without the drawer.
- [x] 3.5 Create `src/renderYearInReviewPage.ts` and register `GET /year-in-review` and `GET /year-in-review/summary`. Verify authenticated requests return 200 and unauthenticated requests are sent to login.
- [x] 3.6 Register `YearInReviewIsland` in `client/src/index.tsx`. Verify the island hydrates on both routes in a local browser.
- [x] 3.7 Add the year-in-review tokens, stylesheet ownership, responsive sizes, and share-image constraints to `docs/design-guide.md`; verify the doc references the new tokens and stylesheet ownership and does not duplicate implementation detail.

## 4. Backend API

- [x] 4.1 Add the response types, `resolveDefaultYear` (January → previous year), year bounds (2000–2100), and the year-window/statistics calculation to `src/year-in-review-handlers.ts`, including strongest/weakest month, best-streak start/end dates, and the longest walk's cumulative end position and crossed milestones. Verify unit tests cover totals, active days, streak count and bounds, longest positive-distance day with its milestones, monthly buckets, strongest/weakest month, leap year, zero-distance rows, and future-dated rows.
- [x] 4.2 Add storyline resolution, `routeLengthKm`, start/end positions, next goal, milestone range, the full-journey/outbound/return framing, the Mount Doom crossing callout flag, and `isMajor` milestone classification using `resolveUserStoryline`, `listStorylineGoals`, and `applyStorylineOffset`, including the goal-less storyline contract. Verify tests assert 6422.88 km for `frodo-sam`, 2863.02 km for the Mount Doom secondary, `homePercent`, crossing detection, major-vs-other milestone ordering with the special-only fallback, offset handling, the goal-less fallback, and the absence of the 1797.28 constant.
- [x] 4.3 Add the optional badge, fellowship, words, song, and trials queries with `Promise.allSettled`. Add `src/year-in-review-quotes.ts` with the code-owned positive verse set from `song-shortlist.md`; verify the goal distances against `storyline_goals` and optionally match authored `goal_content` rows for the body. Filter the set to the year range and pick deterministically from `userId:year`. Verify tests cover year-scoped badge counts, rank labels, party contribution, excerpt trimming, song eligibility/omission/stability and excerpt trimming, trials counts, and partial failures.
- [x] 4.4 Add the community aggregate and best-effort percentile with the cohort threshold and `try/catch` fallback. When the aggregate is absent or the feature is dormant, return `null` so the card is omitted. Verify tests cover a large cohort, a small cohort, a failed percentile query, a dormant/empty aggregate that omits the card, and aggregate-only output.
- [x] 4.5 Register `GET /api/year-in-review` with `validateSession`, year validation (four digits, 2000–2100), success/error responses, and optional-section logging. Verify API tests cover 401, 400 for malformed/out-of-range years, 500 on required failure, and partial success.
- [x] 4.6 Update `docs/api-reference.md` with the endpoint, query parameter, response shape, and optional/null fields; verify the documented request matches the implemented route.

## 5. Story island and cards

- [x] 5.1 Add `client/src/utils/yearInReview.ts` and the island's loading/loaded/error/empty state machine. Verify client tests cover fetch success, 401, network failure, retry, and the empty-year state.
- [x] 5.2 Build the title card, Where the Road Began, and The Road card, including the title share action, the starting milestone/art, the storyline route line, start/end labels, the outbound/return map fragment, the full-journey label, the outbound/return secondary line, and the Mount Doom crossing callout. Verify component tests cover the title share, start-of-year/first-year variants, distance, percentage, outbound/return phases, crossing this year, and missing-route data.
- [x] 5.3 Build The Shape and Rhythm cards, with the longest day (date, distance, crossed milestone, and art strip) merged into Rhythm's lower half. Verify tests cover 12 zero-filled months, strongest/quietest month, the single-active-month copy rule, streak count plus start/end dates, the longest day with its crossed milestone (and date-only fallback when none was crossed), the filled lower half, and no-data variants.
- [x] 5.4 Build the Year in Art, Treasures, Fellowship, Words, and A Song for the Road cards with conditional rendering and major-first art selection. Verify tests cover the 2×3/2×2 art grid, scene-category de-duplication, the four-image threshold, badges/trials combinations, the quiet-year message, fellowship omission, word-count omission, excerpt rendering, song omission and stable selection, excerpt sanitization, the exact card order, and Roman-numeral renumbering when an optional card is omitted.
- [x] 5.5 Build the Community and Road Ahead cards. Verify tests cover community totals with/without percentile, omission when the aggregate is null/dormant, the derived roads-to-Mordor line, next-goal copy, and the goal-less/end-of-route states.
- [x] 5.6 Add navigation, keyboard controls, swipe handling, tap-to-advance, progress announcement, focus management, and reduced-motion behavior. Verify client tests cover ArrowLeft/Right, Home/End, Escape, horizontal swipe vs vertical scroll, tap outside controls, and `prefers-reduced-motion`.
- [x] 5.7 Document the card model and share-descriptor pattern in `docs/frontend-guide.md`; verify the doc points to the implementation files and the pattern is used by the share renderer.
- [x] 5.8 Verify the unmocked state variants against the spec during implementation: first-year Where the Road Began, Year in Art 2×2, Treasures quiet-year, Shape single-active-month, Summary empty-highlights. These are not separately mocked; their copy/layout is approved at implementation review.

## 6. Summary view

- [x] 6.1 Build the `Summary` mode of the island and the `/year-in-review/summary` layout, titled “The Year, Bound”, with key metrics only: year distance, six large numbers (days, best streak, longest day, badges, milestones, fellowships), up to six badges as two rows of three when available, the strongest month, and the selected verse when available; no art grid. Verify component tests for all sections, zero-value dash rendering, no community section, and the mobile/desktop layouts.
- [x] 6.2 Add the Summary link from the story and the Back to story control. Verify route navigation, browser back, and direct deep-link behavior.
- [x] 6.3 Verify optional sections (Fellowship, Words, Song, Community) are omitted without empty placeholders and the summary renders with only the required journey data.

## 7. Sharing

- [x] 7.1 Add `client/src/utils/yearInReviewShare.ts` with the shared canvas palette, title and per-card share descriptor rendering, image loading with timeout, and 1080×1920 (9:16) output. Verify unit tests mock canvas and cover each card visual type and missing-art fallbacks.
- [x] 7.2 Wire the per-page share controls using the standard three-node share icon with an `aria-label`, plus `navigator.share({ files })` when supported and download fallback otherwise. Verify component tests cover native share, download, user cancellation, and canvas failure status.
- [x] 7.3 Add the all-in-one summary poster renderer for “The Year, Bound”. Verify it includes year distance, six large metrics, up to six badges as two rows of three when available, the strongest month, and the selected verse, but no art grid, journal excerpt, other user's name, monthly bars, fellowship/words list, or community section. Verify the rendered poster fits 1080×1920 with the footer visible (`scrollHeight <= clientHeight`) and add the same assertion to the Playwright share test.
- [x] 7.4 Add a Playwright share test that triggers the download event and captures screenshots of the Title, Road, The Year in Art, Words, and Summary posters. Verify the images render the expected copy and year.

## 8. Entry points and retirement

- [x] 8.1 Replace the admin-gated Wrapped tab in `StatsIsland` with a `Year in Review` link to `/year-in-review`; update `StatsIsland.test.tsx`. Verify non-admin users see the entry and the old `#wrapped` behavior is gone.
- [x] 8.2 Add `YearInReviewBannerIsland` site-wide through `renderLayout` (every non-minimal page), with the December–January window, a season-scoped dismissal key, and a CTA that opens the full-screen experience. Verify tests cover the default mount and stylesheet, the minimal-page omission, a single `/journey` mount, in-season, out-of-season, dismissal persistence, and the seasonal year link in January.
- [x] 8.3 Remove `handleWrappedStats`, its interfaces, threshold, narrative builder, route, and API tests from `src/stats-handlers.ts`, `src/index.ts`, and `tests/api/stats-handlers.test.ts`. Verify `rg -n "handleWrappedStats|/api/stats/wrapped" src tests` returns no references and the remaining stats tests pass.
- [x] 8.4 Delete `WrappedIsland.tsx`, `utils/wrapped.ts`, `wrapped.css`, and their tests; remove `wrapped.css` from `BASE_STYLESHEETS`. Verify `rg -n "WrappedIsland|utils/wrapped|wrapped.css" src client public` returns no references and the client build succeeds.
- [x] 8.5 Update `docs/architecture.md`, `docs/frontend-guide.md`, and `docs/design-guide.md` for the new route, entry points, and removed prototype; verify the docs no longer describe the admin-only wrapped tab.

## 9. Integration and verification

- [x] 9.1 Add a full-flow Playwright test for the story and summary on mobile and desktop viewports, including the seasonal banner, Stats entry, keyboard navigation, and share download. Verify the test passes in Chromium and the mobile project.
- [x] 9.2 Run an accessibility pass with axe on the story, summary, and banner; verify no serious/critical violations, keyboard order, focus return, contrast, and reduced-motion behavior.
- [x] 9.3 Verify no "as of" text appears in the UI, summary, or share renderer (`rg -i "as of" src client public openspec/changes/red-book-year-in-review/mockups`), that the title card has no active story dot, that story cards start at 1 of N, and that the conditional Fellowship/Words/Song/Community counts match the rendered progress indicator.
- [x] 9.4 Run `npm test`, `npm run test:client`, `npm run test:ui`, `npm run lint`, and `npm run check`. Fix failures and record the passing evidence in the change.
- [x] 9.5 Walk every scenario in `specs/year-in-review/spec.md` against the implementation and record the verification evidence (test names, Playwright output, or manual check).

## Owner review round 2 — foundation and flow

- [x] Convert every story card and The Year, Bound to the real parchment A/B textures; retire the dark-card branch; add parchment ink overrides for stat tiles, badges, trials, percentile, map, community, contribution bar, footer, share control, and the seasonal banner.
- [x] Square every rectangular year-in-review surface (`--yir-card-radius: 0`); keep only badge discs, progress dots, community rings/dots, the share icon button, and the wax seal circular.
- [x] Replace Rhythm's First step / Last step tiles with Longest day and Active months, in the card and the share stats visual.
- [x] Re-format The Big Day as a content-dominant art card with a typographic fallback; mirror both in the share poster.
- [x] Change Road Ahead copy to “km until the next rest” in the card, hero unit, and share supporting line.
- [x] Move The Year, Bound into the story immediately before Road Ahead (13 cards all-optional, 8 always-on at that time; round 3 merged Big Day into Rhythm and reduced this to 12/7); remove the separate summary document flow and top-bar Summary link; `/year-in-review/summary` deep-links to the active summary card.
- [x] Update specs, design decisions D1/D7/D8/D9/D10/D13, tests, and Playwright flow counts; add regressions for no dark cards, square radius, Summary before Road Ahead, and the next-rest copy.
- [ ] Share parity for Shape/Treasures/Community/Fellowship/Words/Song remains for the next leg.

## Owner review round 3 — Big Day merge and site-wide banner

- [x] Merge The Big Day into the lower half of Rhythm: longest-day date, distance, crossed milestone, and a compact art strip; delete the separate card and renumber the Roman eyebrows. The story is now 12 cards all-optional, 7 always-on, 11 with Community dormant.
- [x] Mount `YearInReviewBannerIsland` site-wide from `renderLayout` for every non-minimal page, immediately after the header; load `year-in-review.css` globally there and remove the duplicate `/journey` mount and stylesheet. Update the CTA to “Open full screen”.
- [x] Add the longest-day content to the Rhythm share descriptor so the current canvas poster shows it (superseded by the round-4 DOM raster, which carries the whole card).

## Owner review round 4 — share posters are the card DOM

- [x] Add `client/src/utils/cardPoster.ts`: clone the active `.yir-card` into a 390×693.333 (9:16) frame, replace `.yir-share` with a small `wtm.haydencarson.com` label, inline fonts/parchment/card images/route-map tiles, and rasterise through `<foreignObject>` to a 1080×1920 PNG.
- [x] Remove the canvas visual renderer and its layout helpers from `yearInReviewShare.ts`; reduce `YearInReviewShareDescriptor` to `{ id, title }` and update `cards.tsx`, `Summary.tsx`, and their tests.
- [x] Capture the active card element in `YearInReviewIsland.handleShare` and pass `renderBlob: () => captureCardPoster(cardEl)`; keep native share, download, status, and retry.
- [x] Style `.yir-poster-url` in `year-in-review.css`.
- [x] Rewrite the Playwright share spec to download real posters for Title, Road, Rhythm, Year in Art, Words, and Summary on all four projects; assert 1080×1920, non-blank, card copy, and no overflow at 390×693.333.
- [x] Update spec, design D8/D10, mockup notes, gap-candidates, and verification evidence for the DOM-raster mechanism.
- [x] Update specs, design D7/D8/D9/D10/D12, tests, docs, and Playwright counts for 12/7/11; add regressions for the site-wide mount, the single `/journey` mount, and the filled Rhythm lower half.

## Owner review round 8 — painting lightbox, fitted quotes, poster navigation

- [x] Open The Year in Art paintings in `ArtLightbox`: a full-screen `aria-modal` dialog rendered outside the card, closed by Escape, the close control, and a backdrop click, with Tab trapped and focus returned to the triggering painting. Verify `ArtLightbox.test.tsx` covers the dialog contract and `YearInReviewIsland.test.tsx` opens the modal from the grid.
- [x] Fit the Words excerpt and Song verse with `FitText`: keep the design size when the copy fits, shrink to a 14 px floor otherwise, and scroll inside the card when even the floor overflows. Verify `FitText.test.tsx` covers the short-copy, shrink, floor, and re-fit cases.
- [x] Drop navigation actions from share posters: `captureCardPoster` removes `.yir-state-cta` as well as `.yir-share` and still swaps in the URL. Verify `cardPoster.test.ts` and the Playwright share spec.
- [x] Update the spec (Year in Art modal, quotation fit, poster navigation), design D7/D8/D13, and the verification evidence for this round.

## Owner review round 9 — seasonal navigation item

- [x] Add `isYearInReviewSeason(now)` and `resolveSeasonYear(now)` to `client/src/utils/yearInReview.ts` and refactor `YearInReviewBannerIsland` onto them, so the banner, the drawer item, and the experience share one season/year rule.
- [x] Render Year in Review as its own `drawer-link` immediately before Stats during December–January only, linking to `/year-in-review?year=<seasonYear>` and closing the drawer on click; Stats stays always available and the item is independent of the banner dismissal.
- [x] Add fake-time drawer tests for Dec/Jan href, Feb/Jun/Nov absence, Stats in both seasons, and dismissal independence; add `resolveSeasonYear`/`isYearInReviewSeason` unit tests. Verify `npm run test:client` passes.
- [x] Update `specs/year-in-review/spec.md` (entry points and seasonal navigation), design D2/D12, `docs/frontend-guide.md`, and `docs/architecture.md` for the seasonal navigation path.
- [x] Run `npm run build:client && npm run generate:assets && npm run generate:sw`, the client/server suites, the year-in-review Playwright specs, `npm run lint`, `npm run check`, and `openspec validate --strict`; capture the in-season drawer screenshot.

## Owner review round 11 — fifth review (six badges and the default view)

- [x] Show up to six badges on Treasures (`cards.tsx`) and The Year, Bound (`Summary.tsx`) instead of three; the existing three-column `.yir-badge-row` grid wraps six into two rows. Verify six discs, a three-column/two-row grid, and no card overflow at 390×844 and 1440×900.
- [x] Add six-badge fixtures to the unit and Playwright fixtures, cap tests at six for both cards, and assert both 1080×1920 posters stay non-blank and unclipped.
- [x] Send Road Ahead's return action, the top-bar Exit control, and Escape to the saved `defaultViewMap` preference (`/map` when set, otherwise `/journey`), with the CTA label following the destination. Verify both preference values in unit tests and in Playwright.
- [x] Update the Treasures and Summary specification text and scenarios, design D7/D8/D12/D13, and the round-11 verification evidence.
- [x] Cover the partial badge row (four of six) on both cards, re-check the Road Ahead CTA when `defaultViewMap` flips mid-render, and label the round and screenshot provenance honestly in the verification record.

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result and that the main `year-in-review` spec contains the intended requirements.
