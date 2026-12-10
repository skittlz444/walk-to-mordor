---
name: design-guide
description: Visual design system, CSS theming, UX patterns, and interaction conventions.
---

# Design Guide

*Last updated: 2026-12-10*

## Design Philosophy

- Dark fantasy theme inspired by LOTR cinematic aesthetics. Every interaction reinforces the "epic journey" narrative.
- Auth pages use a light-theme variant (`--light-*` vars) to distinguish public from authenticated views.
- Gold accent is the signature visual motif — use for distance values, headlines, and milestone highlights.
- Emotional payoff at milestones: goal detail modals are immersive storytelling moments (image + narrative + congratulations animation).
- Progressive disclosure over completionism — show just enough upcoming goals to motivate.
- Mobile-first. Always complete a walk log in < 30 seconds.

## CSS Architecture

- All CSS custom properties live in `:root` in `public/css/main.css`. Read that file for current values — not duplicated here.
- **Never hardcode hex/rgb values.** Always use `var(--variable-name)`.
- **No inline styles** in HTML templates — use classes that reference variables.
- **No CSS-in-JS.** Preact islands use CSS classes from domain stylesheets.
- Variable naming: prefix by role, not color (`--bg-primary`, `--text-muted`, `--status-error`).
- Semantic hierarchy: `-primary`, `-secondary`, `-muted`, `-dim` for intensity levels.
- State variants: append `-hover`, `-light`, `-dark`, `-alt`.
- Overlay/glow scale: `-light`, `-medium`, `-strong` (e.g. `--gold-glow-light`).
- Domain scoping: auth light-theme vars use `--light-*` prefix.

### File Organization

| File | Owns |
|---|---|
| `public/css/main.css` | Variable definitions, base layout, shared tokens |
| `public/css/calendar.css` | Calendar component |
| `public/css/progress.css` | Progress tracking and modals |
| `public/css/goals.css` | Goals display and interactions |
| `public/css/profile.css` | Profile settings page (form, Back button, auto-save status, Account card) |
| `public/css/profile-view.css` | Profile view chrome (hero affordances, skeleton) + shared avatar picker modal |
| `public/css/auth.css` | Authentication pages (light theme) |
| `public/css/party.css` | Fellowship/party pages |
| `public/css/friends.css` | Friends feature |
| `public/css/badge-display.css` | Earned badge grid (profile and friend profile) |
| `public/css/badge-award.css` | Badge award modal (global) |
| `public/css/year-in-review.css` | Year in Review / The Red Book experience (`.yir` subtree), including the seasonal banner |

- Each domain stylesheet owns its component styles. Do not put calendar styles in `main.css`.
- `main.css` defines variables, base layout, and shared tokens only — it has no `@import`.
- Base domain sheets are linked in cascade order by `BASE_STYLESHEETS` in `src/renderLayout.ts` (`calendar`, `progress`, `goals`, `profile`, `palantir`, then `main`, `drawer`, `badge-award`).
- New features get their own stylesheet added to the page renderer's `stylesheets` config, not to `main.css`.
- Page renderers (`src/render*.ts`) explicitly declare which stylesheets load. A class styled in `friends.css` won't apply on a page that only loads `party.css`.

## Component Patterns

### Distance Entry
- Tapping a calendar day opens the distance entry modal. Quick-entry buttons (+1, +2, +3, +5, +10 km) are primary; numeric input is fallback.
- Always show a "km" suffix on distance inputs to eliminate unit confusion.
- After submission, the calendar cell updates to show logged activity.

### Goal Cards & Detail Modal
- Always show "km to go" on upcoming goal cards — this is the primary motivator.
- Show only the last 3 completed goals by default; provide a "Show All Completed" toggle.
- Goal detail modal: progressive image loading (low-res thumbnail → high-res with blur-to-sharp CSS transition).
- On newly achieved goals, play congratulations animation (pulse + glow).
- Modal body must be scrollable for long lore descriptions.

### Avatar Selection
- Predefined LOTR-themed avatars only — no user uploads (avoids moderation).
- Current selection highlighted with gold border.
- Picker is the shared `AvatarPickerModal` component (styled by `profile-view.css`): radiogroup gallery, arrow-key cycling, "Use initials" resets to `null`, save-on-select via `PUT /api/user/preferences { avatarId }`, and a status line. The current avatar preview sits outside the gallery so it stays visible while the gallery loads.
- Thumbnails: 64×64 WebP (`public/img/avatars/thumbs/`); display size 128×128.

### Profile View (Self)
- `/profile` is read-only and reuses the friend-profile hero classes (`party-card friend-profile-header`, `friend-profile-stats`) inside the renderer-owned `.party-page`, so the hero, Settings CTA, Fellowships card, and badge grid share one width.
- The avatar is a button (`.profile-view-avatar-trigger`) wrapping `Avatar` at 128 px, labelled "Change avatar for <username>", with a gold ring and edit badge. Activating it opens the shared picker modal.
- Stats are Total Distance (storyline-adjusted, two decimals) and Member Since (formatted from the API's ISO date). "Heading to" renders only when `currentGoalTitle` is non-null; the active journey title is read-only.
- The Settings CTA is the only edit path; it is full-width on mobile with `box-sizing: border-box`.
- Fellowships render only when non-empty; earned badges follow via `BadgeDisplayIsland`.
- Loading uses `.profile-view-skeleton` shimmer blocks (same keyframe as the badge grid; reduced-motion already covered). Errors render a card with Retry instead of fabricated stats; a 401 redirects to `/login`.

### Profile Settings
- The SSR shell owns `.profile-page` and renders `.profile-back-button` (icon + "Back to profile", href `/profile`) plus the "Changes save automatically as you go." note before hydration. Back is the only page-level navigation/commit control: ≥44 px tall, bordered, with a visible focus ring; never `history.back()`.
- No Save button and no bottom action bar. Username/email auto-save on blur (trimmed, validated with the server's predicates) and report through a per-field `.profile-field-status` with `role="status"` + `aria-live="polite"`: starts empty, clears on input, then `Saving…` → `Saved` or an inline error. Server 409 conflicts stay inline.
- Every other control keeps save-on-change semantics: avatar picker, preference toggles, journey select + carry/reset dialog, push toggles.
- Logout sits last in the `ProfileAccountIsland` Account card; the view page exposes no editing or logout controls.
- A session-fetch 401 redirects to `/login` instead of rendering a blank form.

### Profile Stylesheet Ownership
- `profile-view.css` owns view chrome (avatar button, Settings CTA, stat skeleton) and the entire shared avatar picker modal. Both profile renderers load it so the modal renders identically on the view and settings pages.
- `profile.css` owns the settings page: form/card/toggle/push rules plus the Back button, per-field auto-save status, "Change avatar" trigger, and Account/Logout card. It no longer carries footer/action-bar styles.
- Do not put settings-only rules in `profile-view.css` or view/modal rules in `profile.css`.

### Friends & Social
- Friend code landing (`/friends/add/:friendCode`) must redirect unauthenticated users to login, then return them to the add-friend page.
- Pending requests always appear at top of friends list. Badge on nav link reflects pending count.
- Friend profiles show total distance and current goal for accepted friends only.

### Badge Grid (Profile & Friend Profile)
- Card anatomy, top to bottom: circular artwork → badge name → meta pills (rank label, collection position `index/size`, repeat count `×N` when `earned_count > 1`).
- Artwork is a circular image (`aspect-ratio: 1 / 1`, `object-fit: contain`). A null, malformed, or failed `image_slug` falls back to a dashed circular CSS placeholder — never an extra asset.
- Grid is `repeat(auto-fill, minmax(96px, 1fr))` with a 0.75rem gap; cards fill their column and keep a square art well.
- Collections render one section per collection, ordered by `collection.index`; the header is `label · earned/size`, with the label in `--accent-gold` and progress in `--text-secondary` over a `--border-gray` rule. Standalone badges trail in an "Other" section, newest-earned first.
- Rank palette maps label → artwork boss material: 1 bronze, 2 silver, 3 gold, 4 mithril. The rank pill uses the gold accent tokens (`--accent-gold`, `--gold-border-light`, `--gold-glow-light`) at every rank — rank distinction lives in the baked boss artwork, not in CSS color.
- **Rank and collection numbers are text, never baked into artwork.** Text stays crisp at every size, is localizable, and is readable by assistive technology.
- Loading: eight circular `--bg-dark-alt` shimmer skeletons render only after a ~175 ms delay so fast responses never flash; disable the shimmer under `prefers-reduced-motion`.
- Artwork tiers: 512 px cards, 200 px thumbs (`-thumb` suffix), 1024 px inspection assets under `full/`. Repeatable badges ship one variant per rank (`<image_slug>--<rank_label>`); fixed-rank badges use `<image_slug>`.
- Card activation: each earned card is a native button (`.badge-card__button`) whose accessible name includes rank, collection position, and repeat count; activating it dispatches `wtm:open-badge-modal` and opens the award modal view-only. The button reset and focus ring live in `badge-display.css`; the modal owns the rest.
- Stylesheet: `public/css/badge-display.css`. It is loaded on both `/profile` and `/friends/:userId`.

### Badge Award Modal
- One globally mounted `BadgeAwardModal` island serves two modes: **acknowledge** (pending awards fetched on page open, including the map) and **view-only** (opened by activating any earned badge card through the `wtm:open-badge-modal` document event). Never import the grid from the modal or the modal from the grid.
- Dialog semantics: overlay + dialog with `role="dialog"`, `aria-modal="true"`, and the badge name as `aria-label`. Focus moves into the dialog on open (primary action first in acknowledge mode) and returns to the activating card on close. Trap focus while open; Escape and overlay activation close.
- Queue behavior: one award at a time, oldest first, with "Badge x of n" exposed to assistive technology. The primary action acknowledges the shown instance and advances; the last award closes the modal and the queue does not reopen in that page view.
- Repeatability-aware dismiss: closing a repeatable award acknowledges it so it does not nag; closing a one-off award does **not** acknowledge, so it stays pending for a later visit. A failed acknowledgement keeps the same badge with a retry control and blocks advancement/close.
- View-only mode never acknowledges and never fetches pending awards. It preserves any in-memory pending queue and resumes it after closing. Friend-profile badges are always view-only.
- Artwork: 200 px thumbnail first, then the 1024 px `full/<name>.webp` crossfades in. Repeatables use the **awarding** rank label in acknowledge mode (`<image_slug>--<rank_label>`) and the grid's **current** rank in view-only mode; fixed-rank badges use `<image_slug>`. Apply the badge grid's slug validation and fallback chain; invalid artwork renders text only.
- Defer the acknowledge modal only while another real modal dialog is open; the map page is not a modal and never blocks it.
- Mobile-first: base styles are single-column with a full-width dialog and tight padding; `@media (min-width: 641px)` opts into the two-column desktop layout and wider dialog. Keep the overlay `box-sizing: border-box` and `100dvh` so padding can never push it past the viewport.
- Respect `prefers-reduced-motion` — disable entrance and celebration transitions. Style with design variables only; never hardcode colors.
- Stylesheet: `public/css/badge-award.css`, loaded globally by `src/renderLayout.ts`.

### Toast
- Never auto-dismiss error toasts — user must acknowledge errors.

### Year in Review (The Red Book)
- Routes: `/year-in-review` (story carousel) and `/year-in-review/summary` (deep link into the same carousel at The Year, Bound) render via `src/renderYearInReviewPage.ts` with `renderLayout({ minimal: true })`. There is no separate summary document flow. The minimal shell omits the global header/drawer and badge/PWA/push mounts but still loads base styles, the islands bundle, and `main.js`. Page routes are not server-gated; `main.js`'s session check redirects unauthenticated visitors to `/login`.
- Tokens: every colour plus the approved 390 px type/control scale is a `--yir-*` variable in `main.css` (layout and spacing literals may stay inline). They are for the `.yir` subtree only — never reference them from other domains.
- Stylesheet ownership: `public/css/year-in-review.css` owns all `.yir` rules (story stage, cards, art/map, controls, share status, seasonal banner, summary). It is **not** in `BASE_STYLESHEETS`. `renderLayout` adds it to every non-minimal page for the site-wide banner; the minimal experience page adds it explicitly. Every selector is scoped under `.yir`, and colours are `var(--yir-*)` or `color-mix()` over those tokens — no hex/rgb literals.
- Surfaces: every story card and The Year, Bound use the parchment A/B textures (`parchment.webp`, `parchment-b.webp`) and the parchment ink palette; the dark card branch is retired and the stage behind the cards stays dark. `--yir-card-radius` is `0` and inner rectangular surfaces (art, map, stat tiles, percentile tag, summary metrics, contribution bar, text buttons, banner) are square. Circles stay only for badge discs, progress dots, community rings/dots, the share icon button, and the wax seal.
- Fonts: self-hosted EB Garamond, `public/fonts/eb-garamond-{normal,italic}.woff2` (~92 KB total, weights 400–700 / italic 400–600, `font-display: swap`). Never load Google Fonts at runtime; the token stacks fall back to Georgia, then `"Times New Roman"`, then generic `serif`.
- Banner: `YearInReviewBannerIsland` wraps its markup in `.yir.yir--inline` so it can share the stylesheet without the full-viewport background. The inline wrapper is full-width (capped at 960 px) with 16 px side gutters, square corners, parchment/ink, and a CTA that opens the full-screen experience.
- Entry points: the Stats sub-navigation renders a normal `Year in Review` link to `/year-in-review` for every authenticated user — no admin gate. `renderLayout` mounts the seasonal banner on every non-minimal page immediately after the header; it appears in December–January and its CTA opens `/year-in-review?year=<seasonYear>` (the ending year in December, the completed previous year in January). Dismissal is season-scoped in `localStorage` under `yir-banner-dismissed-<seasonYear>`. Never mount it on minimal pages (`/year-in-review`, `/year-in-review/summary`) or the standalone auth pages, which do not use `renderLayout`.
- One implementation: the old admin-only Wrapped tab, embedded island, `wrapped.css`, and `/api/stats/wrapped` endpoint are retired. Do not reintroduce a second year-in-review surface.
- Motion: card transitions 250–300 ms, route draw ≤ 800 ms, hero count-up ≤ 600 ms. All non-essential motion is disabled under `prefers-reduced-motion` (see the CSS off-switch); JS must also read the media query and skip count-up/draw work.
- Responsive: mobile-first single card stage; `≥768px` centres the 420 px card with side arrows and a `min(760px, calc(100dvh - 6rem))` height. Type lands at the approved 390 px mockup: hero 56 px, page title 32 px, card title 20 px, body 16 px/1.55, card body 14 px/1.55, eyebrow 10 px with 0.2em tracking. Controls stay ≥44×44 px with a visible focus ring.
- Share images: every poster is 1080×1920 (9:16) — no 4:5 variant. The poster is a raster of the visible card DOM (the share control is replaced by a small `wtm.haydencarson.com` label), so its layout and footer are the card's. The wrapping SVG is sized to the page viewport (16:9 height) so the inlined `@media` rules match the device, while the card itself stays 390×693.333; assert it fits with `scrollHeight <= clientHeight`. No “as of” date, no journal excerpts or other users' names in the summary poster.
- Class API (stable; later stages render against these): `yir`, `yir--inline`; `yir-stage`, `yir-topline`, `yir-topline-actions`, `yir-progress` + `yir-progress-dot`/`--active`; `yir-slides`, `yir-slide` + `--active`/`--leaving`; `yir-card` + `--parchment`/`--parchment-a`/`--parchment-b` (`--dark` retired), `yir-card-topline`, `yir-eyebrow`, `yir-title`, `yir-page-title`, `yir-hero` + `yir-hero-unit`, `yir-body`, `yir-rule`, `yir-footer`, `yir-card-fill`; `yir-art` + `--parchment`/`--map`/`--map-return`/`--strip`, `yir-art-grid` + `--2x2`, `yir-art-label`, `yir-map`, `yir-route`, `yir-route-line`, `yir-route-path`, `yir-route-labels`, `yir-percent-row`; `yir-controls`, `yir-control` + `--primary`/`--icon`/`--prev`/`--next`, `yir-arrow` + `--prev`/`--next`, `yir-share`, `yir-poster-url`, `yir-share-status` + `--error`; `yir-banner`, `yir-banner-mark`, `yir-banner-copy`, `yir-banner-cta`, `yir-banner-close`; `yir-summary`, `yir-summary-title`, `yir-summary-hero`, `yir-summary-metrics`, `yir-summary-metric`, `yir-summary-note`, `yir-summary-verse`; `yir-state` + `--loading`/empty/error, `yir-state-orb`, `yir-state-cta`; card interiors `yir-stat`, `yir-stat-grid`, `yir-month-bars`, `yir-badge`, `yir-badge-disc`, `yir-quote`, `yir-community`, `yir-sunrise`, `yir-next-goal`, `yir-km-to-go`, `yir-rhythm`, `yir-rhythm-top`, `yir-rhythm-streak`, `yir-rhythm-day` + `--type`, `yir-rhythm-day-km`, `yir-rhythm-day-title`; state `yir-count`.

## Responsive Breakpoints

- **768px** — tablet/mobile boundary; layout shifts across most components.
- **600px** — secondary breakpoint for goals and social layouts.
- **480px** — small mobile; tighter spacing and font adjustments.
- All touch targets ≥ 44×44 px (PRD NFR_ACC_02).
- Goals section max-width 700px, centered. Calendar fixed at viewport bottom.
- Modals scroll internally — never let content overflow the viewport.
- Breakpoints are inline per domain stylesheet (not centralized) because each component has different layout needs.

## Map UX

- Rendering: Konva.js → `client/src/islands/MapIsland.tsx`.
- Social panel consolidates fellowship selector + friends toggle in one collapsible panel.
- Always collapse the social panel to an icon button by default to preserve map immersion.
- Friend markers show avatar + username tooltip on tap.

## Animation & Motion

- Goal image reveal: CSS blur transition from thumbnail to high-res (no JS animation).
- Milestone congratulations: CSS `pulse` + `glow` keyframes on the achievement card.
- Keep all animations under 300ms.
- Respect `prefers-reduced-motion` — disable non-essential animations.

## Accessibility

- Target WCAG AA contrast. Gold on dark passes; verify all gray text (#888, #aaa) meets ratio.
- All color pairings must meet WCAG AA minimum contrast ratios.
- Trap focus inside open modals. Return focus to the trigger element on close.
- All interactive elements must be keyboard-navigable.
- Add `aria-label` to icon-only buttons (profile, social panel toggle).

## Page Layout Patterns

- Server-rendered shell + Preact islands. Islands are rendered inside HTML that already loads appropriate stylesheets.
- If an island needs styles from a stylesheet not loaded by its host page, update the page renderer to include it.
- Never rewrite working legacy vanilla JS in `public/js/` without explicit permission. New UI → `client/src/`.

## Pitfalls

- Hardcoding colors instead of using CSS variables.
- Adding styles to an unrelated domain stylesheet.
- Forgetting to update `src/render*.ts` when an island needs a new stylesheet.
- Assuming a stylesheet is loaded when it isn't — check the page renderer.
- Auto-dismissing error toasts.
- Ignoring `prefers-reduced-motion`.

## Open Design Items

- **Onboarding flow** — new user first-run experience (not yet designed).
- **Goals list sections** — group milestones by location headers to reduce scroll fatigue.
- **Calendar day labels** — show distance logged directly on day cells.
- **Progress bar** — simple visual under total distance on the dashboard.

## Related Docs

- [Frontend Guide](frontend-guide.md) — frontend architecture and islands pattern
- [Architecture](architecture.md) — system architecture and component structure
