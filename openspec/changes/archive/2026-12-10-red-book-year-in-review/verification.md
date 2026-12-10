# Verification evidence

Captured 2026-12-09 against the implemented tree (stage 9), then re-verified
2026-12-10 after the owner's second UX review (round 5).

## Round 11 — fifth review: six badges and the default view

The six-badge screenshots were captured from the working tree on 2026-12-10
(around 17:12) and committed in `0385b56` at 17:17, after `91ac3e6`; they are
not captures of `91ac3e6` itself.

| Item | Change | Evidence |
|---|---|---|
| Treasures stopped at three badges and left spare height | `cards.tsx` slices `treasures.badges.items` to six; the existing three-column `.yir-badge-row` wraps to two rows. At 390×844 the discs stay 64 px; at 1440×900 they stay 96 px and still fit without the card scrolling. No spacing change was needed. | ISL `shows badges, milestone count and the compact trials line` (now six), ISL `caps the badge grid at six…`; PW round-11 `fits two rows of three…` asserts 6 discs, 3 columns, 2 rows, `scrollHeight <= clientHeight` and the footer inside the card |
| The Year, Bound stopped at three badges | `Summary.tsx` slices to six; `.yir-summary-badges .yir-badge-row` is already a three-column grid, so six render as two 46 px rows. The 13 px verse and strongest-month line stay inside the card and the 390×693.333 poster frame. | SUM `renders six badges in one three-column row group…`, SUM `caps the summary at six badges…`; PW round-11 asserts both viewports and both 1080×1920 posters |
| Road Ahead, Exit and Escape ignored the saved default view | `cards.tsx` and `YearInReviewIsland.tsx` read `defaultViewMap` from `appStore`: `/map` when set, otherwise `/journey`, and the CTA label follows (“Return to the map” / “Return to the journey”). The signal read stays in render, so a preference change updates the Exit href without a reload. | ISL `returns to the user default view, journey or map`, ISL `points the top-bar Exit at the user default view and reacts to the preference` (now flips the preference mid-render and re-checks both the Exit href and the Road Ahead CTA href/label), ISL `exits to the map when the user default view is the map`; PW `returns Exit, Escape and the Road Ahead CTA to the saved default view` passes both values |
| Stale “three badges” copy | Spec Treasures/Summary requirements and scenarios, the Story card sequence default-view scenario, design D7/D8/D12/D13, the proposal, and tasks 6.1/7.3 now say up to six badges as two rows of three. | `npx openspec validate red-book-year-in-review --strict` → valid |

Screenshots (chromium, six-badge fixture): `test-results/year-in-review/round11-treasures-390.png`
(390×844), `round11-treasures-1440.png` (1440×900), `round11-summary-390.png`,
`round11-summary-1440.png`, plus `round11-treasures-poster.png` and
`round11-summary-poster.png` (1080×1920). Both grids read as two clean rows of
three; the Summary keeps its verse and strongest-month line in the poster frame.

### Commands

| Command | Result |
|---|---|
| `npm run test:client` | 74 files, 1128 tests passed |
| `npm test` | 80 suites, 1942 tests passed |
| `npx playwright test tests/ui/year-in-review.spec.js tests/ui/year-in-review-flow.spec.js` | 50 passed, 18 skipped, 0 failed (all four projects) |
| `npm run lint` | 0 errors, 12 pre-existing warnings |
| `npm run check` | `tsc` + `wrangler deploy --dry-run` pass |
| `npm run build:client && npm run generate:assets && npm run generate:sw` | regenerated `src/generated/asset-versions.ts` and `public/sw.js` |
| `npx openspec validate red-book-year-in-review --strict` | valid |

## Round 10 — fourth review fixes

Captured 2026-12-10 on `feat/red-book-year-in-review`.

| Item | Change | Evidence |
|---|---|---|
| Lightbox lost Escape/Tab after a click inside | `ArtLightbox` attaches its Escape/Tab handling to `document` while open and adds a `focusin` guard that returns escaped focus to the close control; the dialog is `tabIndex={-1}` and still focuses the close button on open and the trigger on close. Clicking the painting, caption or padding no longer strands focus on `<body>`, while a backdrop click still closes. | ART `keeps focus and keyboard control after clicking the painting`, plus the existing dialog, Tab-trap, backdrop and focus-return tests; PW round-8 lightbox flow |
| Round-9 drawer screenshots were not reproducible | A committed, season-guarded PW test opens the real `/journey` drawer, asserts Year in Review sits between Friends and Stats with the ending-year href, and writes both captures; out of season it skips with the reason instead of faking a date. | PW `round 9 seasonal drawer › links to the ending year immediately before Stats and captures the drawer`; `round9-drawer-season{,-390}.png` |
| Summary verse fit decision undocumented | Design D13 and a comment beside the blockquote in `Summary.tsx` explain the fixed 13 px supporting line versus `FitText` for the dominant Words/Song quotations. Layout unchanged. | design D13; `Summary.tsx` |
| Extreme-quote poster consequence undocumented | design D13 now records that a quote at the 14 px floor scrolls in the live card but the raster shows only the first visible lines. | design D13 |
| FitText re-fit on every parent render | The effect depends on a stable text key derived from the rendered copy instead of the `children` VNode identity. | FIT suite |

### Commands

| Command | Result |
|---|---|
| `npm run test:client` | 74 files, 1120 tests passed |
| `npm test` | 80 suites, 1942 tests passed |
| `npx playwright test tests/ui/year-in-review.spec.js tests/ui/year-in-review-flow.spec.js` | 45 passed, 15 skipped, 0 failed (all four projects) |
| `npm run lint` | 0 errors, 12 pre-existing warnings |
| `npm run check` | `tsc` + `wrangler deploy --dry-run` pass |
| `npm run build:client && npm run generate:assets && npm run generate:sw` | regenerated `src/generated/asset-versions.ts` and `public/sw.js` |
| `npx openspec validate red-book-year-in-review --strict` | valid |

## Round 9 — seasonal navigation item

Captured 2026-12-10 on `feat/red-book-year-in-review`.

| Item | Change | Evidence |
|---|---|---|
| Dismissed banner hid the only seasonal path | `DrawerIsland` now renders Year in Review as its own `drawer-link` immediately before Stats during December–January, linking to `/year-in-review?year=<seasonYear>`; Stats stays always available and the item is independent of the banner dismissal. | DRAW `shows the item with the ending year in December, before Stats`; DRAW `shows the completed previous year in January`; DRAW `keeps the item after the banner was dismissed` |
| One season/year rule | `isYearInReviewSeason(now)` and `resolveSeasonYear(now)` moved to `client/src/utils/yearInReview.ts`; `YearInReviewBannerIsland` uses them instead of its local copy. | UTIL `is in season only in December and January`; UTIL `resolves the seasonal year without an explicit query`; BAN suite |
| Item disappears out of season | February–November render no drawer item and keep the Stats link. | DRAW `omits the item and keeps Stats in February / June / November` |
| Entry point documented | Spec entry points, design D2/D12, `docs/frontend-guide.md`, and `docs/architecture.md` name the seasonal nav path. | this round's diff; `npx openspec validate red-book-year-in-review --strict` |

Screenshots from the real `/journey` drawer (2026-12-10 is in season) are
reproduced by PW `round 9 seasonal drawer › links to the ending year immediately
before Stats and captures the drawer`, which skips with a clear reason outside
December–January: `test-results/year-in-review/round9-drawer-season.png`
(1280×720) and `round9-drawer-season-390.png` (390×844), both showing Year in
Review between Friends and Stats.

### Commands

| Command | Result |
|---|---|
| `npm run test:client` | 74 files, 1119 tests passed |
| `npm test` | 80 suites, 1942 tests passed |
| `npx playwright test tests/ui/year-in-review.spec.js tests/ui/year-in-review-flow.spec.js` | 41 passed, 15 skipped, 0 failed (all four projects) |
| `npm run lint` | 0 errors, 12 pre-existing warnings |
| `npm run check` | `tsc` + `wrangler deploy --dry-run` pass |
| `npm run build:client && npm run generate:assets && npm run generate:sw` | regenerated `src/generated/asset-versions.ts` and `public/sw.js` |
| `npx openspec validate red-book-year-in-review --strict` | valid |

## Round 8 — painting lightbox, fitted quotes, poster navigation

Captured 2026-12-10 on `feat/red-book-year-in-review` (implementation commit
`c305ea1`).

| Item | Change | Evidence |
|---|---|---|
| Paintings were not viewable full screen | `ArtLightbox` is a `role="dialog"` `aria-modal` overlay rendered outside `.yir-card`: labelled by the painting title, closed by Escape, the close control, and a backdrop click, Tab trapped, body scroll locked, focus returned to the triggering button. | ART `renders an accessible dialog labelled by the painting title`, `focuses the close button, traps Tab and locks body scroll`, `closes on Escape, the close button and a backdrop click only`, `returns focus to the triggering button on close and unlocks body scroll`; ISL `wraps each painting in a button that opens the full-screen viewer`, `opens a painting full screen without advancing the story` |
| Long quotes pushed the card footer out | Words and Song render through `FitText`: design size when the copy fits, binary-searched shrink to a 14 px floor, internal scroll when even the floor overflows, re-fit on resize and after webfont load. | FIT `keeps short text at the design size`, `reduces the size until long text fits`, `falls back to internal scrolling when the minimum size still overflows`, `re-fits when the available box is resized`, `renders sanitized HTML through the html prop` |
| Posters carried a navigation action | `captureCardPoster` removes `.yir-state-cta` (Road Ahead's return-to-journey link) as well as `.yir-share`, then inserts the URL. | CARD `removes the return-to-journey CTA but keeps the poster URL`; PWS share downloads |

## Round 4b — DOM-capture review (poster media context)

Captured 2026-12-10 on `feat/red-book-year-in-review`.

The review checked whether the DOM-capture poster really is the card the reader
sees. It was not, on phones: the SVG root was serialized at `width="1080"`, and
an SVG image's viewport (not the 390px card inside it) is the media context for
inlined `@media` rules. Every device therefore resolved `min-width: 768px` and
got the desktop layout.

| Item | Change | Evidence |
|---|---|---|
| Posters used the desktop layout on phones | `serializeCardSvg` now builds the SVG at `posterViewportWidth()` (16:9 height), keeps the `foreignObject` at 390×693.333 and scales it by `viewportWidth / 390`; `viewBox` follows the viewport and the canvas still draws 1080×1920. The inlined `@media` rules now resolve exactly as they do for the card on screen. | CARD `builds the SVG at the page viewport…`, `defaults the media context to the current viewport width`; PWS posters differ across the Chromium and Mobile Chrome projects |
| Fit gate measured a different context | The Playwright fit gate already cloned the card into the page viewport, so it now matches the raster; added the unit assertion that the SVG width equals the viewport width and kept `scrollHeight <= clientHeight`. | CARD unit tests above; PWS `measureCardFit` unchanged |
| Textless posters could pass | `assertPoster` now counts ink pixels (luminance < 90) and requires > 2000, on top of the size/variance checks; a parchment-only poster fails. | PWS `assertPoster` |
| Retired 9:16 cover asset | Deleted `public/img/year-in-review/book-cover-share.webp` (nothing referenced it since the title poster became a card raster) and regenerated `public/img/image-versions.json` / `image-manifest.json`. `design.md` and `docs/asset-workflow.md` mark the slot retired/historical. | `npm run check:assets`, `check:assets:versions`, `check:assets:refs`, `check:image-manifest`; no `/img` reference remains |
| Download name dropped the year | `YearInReviewShareDescriptor` carries an optional `year`, the island passes the resolved chapter year, and the file is `the-red-book-<id>-<year>.png`. | SHARE `posterFileName`; ISL `captures the active card element…`; PWS download suggested name |

Poster observations at the two requested viewports: the 390px Summary poster is
packed (`justify-content: normal`, verse directly under the badges, empty lower
parchment); the 1440px poster spreads (`space-between`: hero, metrics, badges and
strongest month distributed down the height) and matches the respective in-app
card. Poster hashes at the four Playwright projects are all distinct; Chromium
and Mobile Chrome are no longer byte-identical. The Summary badge discs stay
46 px at both widths because `.yir-summary-badges .yir-badge-disc` overrides the
desktop 96 px rule; the layout difference is the summary flex distribution.

### Browser notes

- **Safari/iOS is untested (risk, no code change).** There is no local Safari
  project. Safari historically has stricter `<foreignObject>` rasterisation and
  may fail to paint a `data:image/svg+xml` document containing one, and the async
  rasterisation can outlive the transient user activation granted by the share
  tap, so `navigator.share()` may reject. The island surfaces that as the
  retryable share error and the download fallback still works; verify on a real
  iOS device before relying on native poster sharing there.
- **The “Mobile Firefox” Playwright project uses the Desktop Firefox device**, so
  it exercises the mobile *viewport* (390px) but not a mobile Firefox engine
  profile. Mobile-Firefox coverage is viewport-only.

### Commands

| Command | Result |
|---|---|
| `npm run test:client` | 72 files, 1099 tests passed |
| `npm test` | 80 suites, 1942 tests passed |
| `npx playwright test tests/ui/year-in-review.spec.js tests/ui/year-in-review-flow.spec.js` | 40 passed, 12 skipped, 0 failed (all four projects) |
| `npm run lint` | 0 errors, 12 pre-existing warnings |
| `npm run check` | `tsc` + `wrangler deploy --dry-run` pass |
| `npm run check:assets`, `check:assets:versions`, `check:assets:refs`, `check:image-manifest`, `check:service-worker` | pass |
| `npx openspec validate red-book-year-in-review --strict` | valid |

## Round 4 — owner UX review (share posters are the card)

Captured 2026-12-10 on `feat/red-book-year-in-review`.

| Item | Change | Evidence |
|---|---|---|
| Share buttons use a different layout | `client/src/utils/cardPoster.ts` deep-clones the active `.yir-card`, swaps `.yir-share` for `<span class="yir-poster-url">wtm.haydencarson.com</span>`, inlines both stylesheets (WOFF2 fonts, parchment textures), every card image, and every route-map SVG tile, then rasterises the clone through `<foreignObject>` at 390×693.333 into a 1080×1920 PNG. The canvas visual renderers and their layout helpers are deleted. | CARD `prepareCardClone…`, `inlines fonts…`, `inlines card images…`, `rasterises…`, `serializeCardSvg…`; ISL `captures the active card element for the poster`; PWS `saves six 1080×1920 posters that rasterise the card DOM` |
| One layout, not two | `YearInReviewShareDescriptor` is now `{ id, title }`; the island captures the live active card element and passes `renderBlob: () => captureCardPoster(cardEl)`. | CARD/ISL/SUM descriptor tests; `yearInReviewShare.ts` |
| Poster fit | The Playwright share test clones each target into the 390×693.333 frame and asserts `scrollHeight <= clientHeight` before downloading. | PWS `measureCardFit` on Title, Road, Rhythm, Year in Art, Words, and Summary |
| Real posters on all four projects | Title, Road, Rhythm, The Year in Art, Words, and Summary downloads are saved as `<project>-01…06-*.png` and asserted 1080×1920 + non-blank. In-app card screenshots are saved beside the Title/Rhythm/Summary posters. | PWS `saves six…` (chromium, firefox, Mobile Chrome, Mobile Firefox); `parity-{title,rhythm,summary}-{card,poster}.png` |

Artifacts (project-prefixed, all four projects):
`test-results/year-in-review/{chromium,firefox,mobile-chrome,mobile-firefox}-0{1..6}-*.png`
and `parity-{title,rhythm,summary}-{card,poster}.png`.

### Commands

| Command | Result |
|---|---|
| `npm run test:client` | 72 files, 1096 tests passed |
| `npm test` | 80 suites, 1942 tests passed |
| `npx playwright test tests/ui/year-in-review.spec.js tests/ui/year-in-review-flow.spec.js` | 40 passed, 12 skipped, 0 failed (all four projects) |
| `npm run lint` | 0 errors, 12 pre-existing warnings |
| `npm run check` | `tsc` + `wrangler deploy --dry-run` pass |
| `npx openspec validate red-book-year-in-review --strict` | valid |

Browser note: the `<foreignObject>` raster loads as a `data:image/svg+xml` URL in
Chromium and Firefox (including the Mobile Chrome/Mobile Firefox projects). A `blob:`
URL rendered the card but tainted the canvas in Chromium (`toBlob` threw
`Tainted canvases may not be exported`), so blob URLs must not be used for this path.
Safari/iOS remains a residual device risk (no local Safari project).

## Round 3 — owner UX review (Big Day merge + site-wide banner)

Captured 2026-12-10 on `feat/red-book-year-in-review`.

### Owner items

| Item | Change | Evidence |
|---|---|---|
| The Big Day is a big empty card | Deleted the separate card; Rhythm now fills its lower half with the longest day (date, distance, crossed milestone, art strip) and keeps cadence metrics on top. The story is 12 cards, 7 always-on, 11 with Community dormant. | ISL `Rhythm` suite (5 tests); PW visual parity + `progress count follows…` (12/11/8/7); `round7-rhythm-{390,1440}.png` |
| No site-wide Red Book banner | `renderLayout` mounts `YearInReviewBannerIsland` after the header and loads `year-in-review.css` for every non-minimal page; duplicate `/journey` mount and stylesheet removed. CTA is “Open full screen”. | LAYOUT `mounts the seasonal banner…`, `omits the global header…`; HTML `mounts the seasonal banner exactly once…`; PW `captures the merged Rhythm card and the site-wide banner…`; BAN suite |
| Banner layout/copy | Full-width (960 px cap) parchment banner, square corners, two-row mobile layout with a full-width CTA, one-row desktop layout; season-scoped dismissal unchanged. | `round7-banner-stats-{390,1440}.png`; PW axe scan of `.yir--inline` |

### Counts

- All optional cards: **12** story cards.
- Community dormant: **11**.
- One optional card (Community only): **8**.
- No optional cards: **7**.
- Title + 12 = 13 carousel pages; Summary is card 11, Road Ahead card 12.

### Review fixes

| Fix | Change | Evidence |
|---|---|---|
| Axe `label-content-name-mismatch` on the CTA | Accessible name now contains the visible text: `Open full screen: your <year> Red Book` | PW axe test, all four projects |
| Minimal pages must not mount the banner | `renderLayout` gates both the mount and the global stylesheet on `!config.minimal`; the experience renderer still adds the stylesheet itself | LAYOUT minimal test; PW `/year-in-review` and `/year-in-review/summary` absence checks |
| Auth pages must not mount the banner | Standalone `renderAuthPage` / `renderPasswordResetPage` do not use `renderLayout`, so no mount exists there | code path check in `src/renderAuthPage.ts`, `src/renderPasswordResetPage.ts` |

### Commands

| Command | Result |
|---|---|
| `npm run test:client` | 71 files, 1129 tests passed |
| `npm test` | 80 suites, 1942 tests passed |
| `npx playwright test tests/ui/year-in-review.spec.js tests/ui/year-in-review-flow.spec.js` | 40 passed, 12 skipped, 0 failed (all four projects) |
| `npm run lint` | 0 errors, 12 pre-existing warnings |
| `npm run check` | `tsc` + `wrangler deploy --dry-run` pass |
| `npx openspec validate red-book-year-in-review --strict` | valid |

Artifacts: `test-results/year-in-review/round7-rhythm-{390,1440}.png` and
`round7-banner-stats-{390,1440}.png`.

## Round 2 — owner UX review (share parity + sparse cards)

> The canvas-visual sharing rows below are the round-2 record. Round 4 replaced the
> canvas renderer with a raster of the card DOM and removed those tests; see Round 4
> at the top for the current share evidence.

Captured 2026-12-10 on `feat/red-book-year-in-review`.

### Owner items

| Item | Change | Evidence |
|---|---|---|
| The Shape share has no chart | New `bar-chart` visual: twelve bars, strongest month in accent ink, one-letter month labels; drawn from the same descriptor as the card | `yearInReviewShare.ts` `layoutBarChart`; SHARE `lays out twelve bars…`, `draws the months…`; PWS `round5-shape.png` |
| Treasures share has no badges | New `treasures` visual: badge discs with names above the three stat tiles and the trials line; missing art falls back to the badge initial | SHARE `loads badge art…`, `skips a missing badge image…`; PWS `round5-treasures.png` |
| Community condensed to three boxes | New `community` visual: concentric rings, aggregate distance, walkers/roads line, percentile tag, closing copy. In-app card unchanged | SHARE `draws the community composition without stat boxes`; PWS `round5-community.png` |
| Fellowship share/in-app sparse | In-app composition is one vertically centred, dominant block; the poster draws the walked-together total, names, contribution bar and share | ISL `centres the fellowship composition…`; SHARE `draws the fellowship names…`; PWS `round5-fellowship.png` |
| Words in-app is the reference; share poor | Quote posters are vertically centred with shrink-to-fit dominant type and a source line | SHARE `centres a short verse…`, `shrinks long verse…`; PWS `round5-song.png` |
| Song poor in app and share | Verse is the dominant centred content in-app (title, attribution, source goal kept); the poster centres the verse and draws `attribution · source goal` | ISL `makes the verse the dominant centred content…`; PWS `round5-song.png` |
| Summary as the last page before Road Ahead in 9:16 | Unchanged and still asserted | PWS summary deep-link test (`12 of 13`) |

### Review fixes

| Fix | Change | Evidence |
|---|---|---|
| Muted parchment ink AA | `--yir-parchment-muted` `#7a5b38 → #6f5029` | Contrast table below. (The Canvas colour mirror was removed with the canvas renderer in round 4; the CSS token remains.) |
| Summary framing guard | `summaryJourneyFraming` formats only finite numbers; `isRouteSummary` requires `homePercent`/`mountDoomPercent` keys | SUM `survives a route payload that omits the phase percentages`; UTIL `rejects a 200 whose route omits the phase percentages` |
| Stale counts/docs | design D10 `8/12/13`, proposal "thirteen story cards", summary description, D8 share parity, D9 colour | this round's docs diff |
| Dead dark share theme | `YearInReviewShareTheme` narrowed to `parchment`; the dark palette branch is deleted | `yearInReviewShare.ts` `paletteFor` |
| Road Ahead wording | "`30 km until the next rest at Minas Morgul.`" | ISL `carries the next-rest copy into the share descriptor` |

### Contrast

Parchment-muted ink measured against the composited card background (scrim over
`parchment.webp` / `parchment-b.webp`, sampled per row):

| Reference | `#7a5b38` (before) | `#6f5029` (after) |
|---|---|---|
| darkest 0.1% of fibres | 4.25–4.30:1 | 5.03–5.10:1 |
| darkest 1% of fibres | 4.40–4.47:1 | 5.21–5.29:1 |
| median fibre | 4.65–4.69:1 | 5.50–5.55:1 |

### Commands

| Command | Result |
|---|---|
| `npm run test:client` | 71 files, 1123 tests passed |
| `npm test` | 80 suites, 1940 tests passed |
| `npx playwright test tests/ui/year-in-review.spec.js tests/ui/year-in-review-flow.spec.js` | 39 passed, 9 skipped (screenshot-only tests run once on Chromium; one mobile-only gesture test), 0 failed |
| `npm run lint` | 0 errors, 12 pre-existing warnings |
| `npm run check` | `tsc` + `wrangler deploy --dry-run` pass |
| `npx openspec validate red-book-year-in-review --strict` | valid |

Artifacts: `test-results/year-in-review/round5-{shape,treasures,fellowship,song,community}.png`
(1080×1920) and `round5-inapp-{fellowship,words,song,community}-{390,1440}.png`.

## Stage 9 evidence (initial implementation)

> The share rows in this section are the initial-implementation record. Round 4
> replaced the canvas poster renderer with a raster of the card DOM and removed the
> canvas `SHARE` tests; Round 11 ships seven 1080×1920 posters and six badges. Rows
> below are refreshed to the surviving test names where one exists, and retired
> canvas coverage is marked as such.

### Commands

| Command | Result |
|---|---|
| `npm test` | 80 suites, 1940 tests passed |
| `npm run test:client` | 69 files, 1069 tests passed |
| `npm run test:ui` | 245 passed, 1 skipped (mobile-only gesture test), exit 0 |
| `npx playwright test tests/ui/year-in-review*.spec.js --project="Mobile Chrome"` | 10 passed, 1 skipped (desktop-only screenshot capture) |
| `npm run lint` | 0 errors, 12 pre-existing warnings (legacy JS + type-only imports) |
| `npm run check` | `tsc` + `wrangler deploy --dry-run` pass |
| `npm run build:client && npm run generate:assets && npm run generate:sw && npm run generate:image-manifest` | clean |
| `npm run check:assets` / `check:assets:versions` / `check:assets:refs` / `check:service-worker` / `check:image-manifest` | all pass |
| `rg -in "as of" src client public openspec/changes/red-book-year-in-review/mockups` | no matches |
| `npx openspec validate red-book-year-in-review --strict` | valid |

Playwright artifacts: `test-results/year-in-review/impl-{title,road,shape,treasures,summary}-{390,1440}.png`
(390×844 / 1440×900), plus the seven 1080×1920 share posters from the later round.

### Scenario map

Abbreviations:
`API` = `tests/api/year-in-review-handlers.test.ts`;
`ISL` = `client/src/islands/YearInReviewIsland.test.tsx`;
`SUM` = `client/src/components/year-in-review/Summary.test.tsx`;
`UTIL` = `client/src/utils/yearInReview.test.ts`;
`SHARE` = `client/src/utils/yearInReviewShare.test.ts`;
`BAN` = `client/src/islands/YearInReviewBannerIsland.test.tsx`;
`DRAW` = `client/src/islands/DrawerIsland.test.tsx`;
`ART` = `client/src/components/year-in-review/ArtLightbox.test.tsx`;
`FIT` = `client/src/components/year-in-review/FitText.test.tsx`;
`CARD` = `client/src/utils/cardPoster.test.ts`;
`LAYOUT` = `tests/api/render-layout.test.ts`;
`HTML` = `tests/api/renderHtml.test.ts`;
`STATS` = `client/src/islands/StatsIsland.test.tsx`;
`PW` = `tests/ui/year-in-review-flow.spec.js`;
`PWS` = `tests/ui/year-in-review.spec.js`.

| Requirement / scenario | Evidence |
|---|---|
| Public experience — authenticated opens | PW `journey banner, story navigation…`; ISL `loads the year, renders the summary…` |
| Public experience — unauthenticated | PW `unauthenticated visitor is redirected to login before the story` |
| Public experience — January default | API `defaults to the previous year in January…`; UTIL `uses the completed previous year in January`; BAN `links to the completed previous year in January` |
| Public experience — invalid year | API `returns 400 for a malformed or out-of-range year`; UTIL `falls back to the current UTC year…` |
| Journey position — default total 6422.88 | API `uses the seeded frodo-sam route total…`; API `takes routeLengthKm from…goals, not a constant`; PWS Road poster copy |
| Journey position — offset applied | API `applies the storyline offset to start and end positions` |
| Journey position — milestones outside year | API `limits milestones to the goals crossed inside the year range`; API `finds the longest walk with its storyline-adjusted end…` |
| Journey position — goal-less | API `supports a goal-less storyline…`; ISL `renders the goal-less empty road copy`; ISL `renders the goal-less and end-of-route variants` |
| Framing — full-route label | ISL `shows raw distance, the full-journey label and the outbound line`; PWS Road poster copy |
| Framing — outbound | API `omits homePercent before Mount Doom…`; ISL `shows raw distance…` |
| Framing — return | ISL `switches to the return map and home percentage after Mount Doom` |
| Framing — no Mount Doom goal | ISL `omits the Mount Doom secondary line when the storyline has no Mount Doom goal` |
| Mount Doom — crossed this year | API `detects a Mount Doom crossing…`; ISL `shows the crossing callout only when Mount Doom is crossed this year` |
| Mount Doom — crossed before year | ISL `shows the crossing callout only when…` (previously-crossed branch); API return-framing test |
| Mount Doom — not reached | ISL `shows the crossing callout only when…` (not-crossed branch); PW Road card |
| Stats — future-dated walks | API `excludes future-dated and zero-distance rows from active data` |
| Stats — leap year | API `handles 29 February in a leap year without breaking the streak` |
| Stats — zero distance | API `excludes future-dated and zero-distance rows…` |
| Stats — strongest/quietest month | API `builds twelve zero-filled monthly buckets and strongest/weakest months`; API `reports the same…when only one month is active`; API `leaves strongest and weakest null…` |
| Sequence — all optional cards | ISL `builds all twelve story cards with renumbered Roman eyebrows`; PW `progress count follows…` (12) |
| Sequence — no optional cards | ISL `omits optional cards and renumbers without gaps`; PW `progress count follows…` (7) |
| Sequence — community dormant | API `omits community when the aggregate is dormant or empty`; PW `progress count follows…` (11) |
| Sequence — one optional card | PW `progress count follows…` (community-only = 8) |
| Where the Road Began — mid-journey | ISL `names the start-of-year milestone and position` |
| Where the Road Began — first year | ISL `uses the first-step variant when the reader joined this year`; ISL `does not treat a clamped start offset as a first year…` |
| Rhythm — longest day crossed a milestone | ISL `fills the lower half with the longest day date, distance, milestone and art`; ISL `reports the streak, average, longest day and active months`; PW visual parity |
| Rhythm — no milestone crossed | ISL `falls back to a typographic lower half when no milestone was crossed` |
| Rhythm — no walks | ISL `renders the no-data cadence and longest-day copy`; PW 7-card fixture |
| Year in Art — six curated | ISL `renders a 2×3 grid for six images and a 2×2 grid for five or four`; ISL `selects one curated image per group, major first` |
| Year in Art — non-major fill | ISL `orders candidates by the approved primary pool before major status`; ISL `balances selection across thirds…` |
| Year in Art — four/five | ISL `renders a 2×3 grid for six images and a 2×2 grid for five or four` |
| Year in Art — fewer than four | ISL `omits the card below the four-image threshold`; PW `progress count follows…` (7) |
| Year in Art — painting opens full screen | ISL `opens a painting full screen without advancing the story`; ART `renders an accessible dialog labelled by the painting title` |
| Year in Art — closing the painting | ART `closes on Escape, the close button and a backdrop click only` |
| Year in Art — focus stays in the modal | ART `focuses the close button, traps Tab and locks body scroll`, `keeps focus and keyboard control after clicking the painting`, `returns focus to the triggering button on close and unlocks body scroll` |
| Quotations — long excerpt, long verse, short copy | FIT `reduces the size until long text fits`, `falls back to internal scrolling when the minimum size still overflows`, `keeps short text at the design size`; ISL Words/Song suites |
| Conditional rules — content exists | ISL twelve-card test; PW 12-card fixture |
| Conditional rules — content absent | ISL omit-and-renumber test; PW 7/8/11-card fixtures |
| Major priority — primary pool first | ISL `orders candidates by the approved primary pool before major status`; ISL `selects one curated image per group, major first` (within the non-primary tier); API `classifies major milestones by special and badge threshold…` |
| Major priority — fill to cap | ISL `orders candidates…` and `balances selection…` |
| Major priority — thresholds unavailable | API `classifies major milestones… with a special-only fallback` |
| Treasures — has treasures | ISL `shows badges, milestone count and the compact trials line`; PW screenshot `impl-treasures-*` |
| Treasures — six badges fill two rows | ISL `shows badges, milestone count…`, `caps the badge grid at six…`; PW round-11 `fits two rows of three…` (390/1440) |
| Treasures — fewer than six badges | ISL `renders four badges in the three-column row without placeholder slots` (four discs, no filler cells, stats/trials/footer intact); SUM `renders four badges in the three-column row group without placeholder slots`; PW 7-card fixture |
| Treasures — quiet year | ISL `shows the quiet-year message when nothing was earned`; ISL `omits the trials line when no trial exists` |
| Resilience — badges fail | API `degrades every optional section independently without failing the response` |
| Resilience — all optional fail | Same API test (all optional failures) |
| Song — eligible verse | API `selects an eligible verse deterministically from the year range`; API `reaches both Khazad-dûm verses…`; ISL `sanitizes the song body…` |
| Song — no eligible verse | API `omits the song when the year passes only the A2 band with no verse` |
| Song — stable selection | API `selects an eligible verse deterministically…` (two identical runs) |
| Community — available | API `includes a community percentile only for a large cohort`; ISL `shows community totals, the derived roads-to-Mordor line and percentile` |
| Community — dormant | API `omits community when the aggregate is dormant or empty`; PW 11-card fixture |
| Community — small cohort | API `includes a community percentile only for a large cohort` (small branch); ISL `omits the percentile when it is unavailable` |
| Community — percentile fails | API `keeps community totals when the percentile query fails` |
| Sharing — title | PWS `saves seven 1080×1920 posters that rasterise the card DOM` (title copy) |
| Sharing — Road | PWS `saves seven 1080×1920 posters…` (Road copy) |
| Sharing — Words | PWS `saves seven 1080×1920 posters…` (Words copy) |
| Sharing — Rhythm longest day | PWS `saves seven 1080×1920 posters…` (Rhythm copy); ISL `gives every story card a share descriptor with its own id and a title` |
| Sharing — native unavailable | SHARE `downloads when native sharing is unavailable`; ISL `announces a successful download and a native share`; PW `journey banner…` (real download event) |
| Summary — open | PW `journey banner…` (Summary link); ISL `loads the year, renders the summary…`; SUM `renders the year distance…` |
| Summary — share | PWS summary poster + no-excerpt assertions; PW summary download; SUM `builds the share descriptor from the card identity only` |
| Summary — empty highlights | SUM `omits badges, month, verse and fellowship placeholders when absent`; SUM `renders from required journey data without any optional section` |
| Summary — zero metrics | SUM `renders a dash instead of a large zero for every zero metric` |
| Summary — six badges fill two rows | SUM `renders six badges in one three-column row group…`, `caps the summary at six badges…`; PW round-11 posters and frames |
| Summary — fewer than six badges | SUM `renders four badges in the three-column row group without placeholder slots` (four discs, no filler cells, metrics/month/verse intact) |
| Entry — return to the default view | ISL `returns to the user default view, journey or map`, `points the top-bar Exit…`, `exits to the map…`; PW `returns Exit, Escape and the Road Ahead CTA to the saved default view` |
| Empty/error — no walks | ISL `shows an intentional empty state with no share actions` |
| Empty/error — required fails | ISL `shows a retryable error without fabricated statistics`; ISL `retries a failed request…`; API `returns 500 when required journey data fails` |
| Empty/error — partial data | ISL `renders partial data without an error banner`; API `degrades every optional section independently…` |
| Entry — seasonal banner | PW `journey banner…` and `captures the merged Rhythm card and the site-wide banner…`; BAN `renders in December…`; LAYOUT site-wide mount; HTML single `/journey` mount |
| Entry — seasonal navigation item | DRAW `shows the item with the ending year in December, before Stats`, `shows the completed previous year in January`; PW `round 9 seasonal drawer › links to the ending year immediately before Stats and captures the drawer`; UTIL season helpers |
| Entry — navigation out of season | DRAW `omits the item and keeps Stats in February / June / November` |
| Entry — banner dismissed | DRAW `keeps the item after the banner was dismissed` |
| Sharing — poster omits navigation | CARD `removes the return-to-journey CTA but keeps the poster URL`; PWS share downloads |
| Entry — banner scope | LAYOUT minimal omission; PW `/year-in-review` + `/year-in-review/summary` absence and `/stats` visibility |
| Entry — out of season | BAN `does not render out of season` |
| Entry — non-admin | STATS `shows the Year in Review entry to non-admin users`; PW `non-admin Stats area links to the experience and opens it` |
| Accessible — keyboard | PW `story, summary, and journey banner have no serious or critical axe violations` (focus order) + PW `journey banner…` (Arrow/Home/End); ISL `supports Arrow keys, Home, End and Escape` |
| Accessible — touch swipe | PW `mobile swipe advances and retreats without hijacking vertical scroll`; ISL `advances on a horizontal swipe and ignores a vertical scroll` |
| Accessible — tap | PW `journey banner…` (tap/pointer); ISL `advances when the card is tapped outside interactive controls` |
| Accessible — reduced motion | PW `reduced motion disables card and route animation`; ISL `does not animate the route draw under reduced motion` |
| Accessible — screen reader position | PW `no "as of" copy…` asserts the live region `Current page 1 of 12…`; ISL `labels slides and hides inactive ones` |
| Sharing — former canvas visuals | Retired in round 4 with the canvas renderers and their `SHARE` tests; every card now rasterises its DOM. CARD `rasterises the inlined card at 1080 × 1920 and returns a PNG blob`, `replaces the share button with the small URL in the top line`, `removes the return-to-journey CTA but keeps the poster URL`; PWS `saves seven 1080×1920 posters…` covers Title, Road, Rhythm, The Year in Art, Words, Treasures and Summary |
| Summary — missing phase percentages | SUM `survives a route payload that omits the phase percentages`; UTIL `rejects a 200 whose route omits the phase percentages` |
