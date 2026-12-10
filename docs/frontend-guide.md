---
name: frontend-guide
description: Island hydration architecture, component patterns, build tooling, and frontend development rules.
---

# Frontend Guide

Last updated: 2026-12-09

## Frontend Shape

This is **not an SPA** — route handling is server-driven. The UI combines SSR shells with client-side island hydration.

- SSR page composition: `src/renderLayout.ts` and page renderers in `src/render*.ts`
- Legacy runtime: `public/js/*.js` — **do not rewrite without explicit permission**
- Islands runtime: `client/src/` (Preact + Signals)
- Shared island bundle: `/js/client/islands.js`
- New interactive features go in `client/src/` islands unless a change is explicitly legacy-only.

```text
client/src/
  components/   # Reusable TSX components (Avatar, map primitives)
  data/         # Static map/waypoint datasets
  islands/      # Mountable page islands
  stores/       # Preact Signals state stores (map, party, friends)
  types/        # Shared client types
  utils/        # Client utilities and cache helpers
  index.tsx     # Island registry and hydration entry
```

## Key Commands

| Command | Purpose |
|---|---|
| `npm run build:client` | One-off client build |
| `npm run dev:client` | Watch mode rebuilds |
| `npm run dev` | Full local app (worker + client watch + local D1 migrations) |
| `npm run build` | Production build: client + generated maps + service worker + image manifest |
| `npm run lint` | Run ESLint across all configured scopes |
| `npm run lint:fix` | Run ESLint with auto-fix for fixable rules |
| `npm run test:client` | Client unit tests (Vitest, happy-dom) |
| `npm run test:client:coverage` | Client coverage |
| `npm run test:ui` | UI tests (Chromium, Playwright) |
| `npm run test:ui:all` | UI tests (all browsers sequentially) |

## Dev Pipeline

`npm run dev` is the single command for local development. It orchestrates setup steps and two long-running processes in one terminal.

### Lifecycle

1. **`seedLocalD1`** — applies D1 migrations to the local SQLite database.
2. **`build:client`** — runs a one-off Vite build so `public/js/client/` exists before Wrangler starts (critical on fresh clones where the directory is `.gitignore`d).
3. **`generate:assets` + `generate:sw`** — regenerate the version maps and `public/sw.js` once from the built bundle (stale hashes during watch are accepted).
4. **Concurrent processes** via `concurrently`:
   - **`[vite]`** (cyan) — `npm run dev:client` watches `client/src/` and rebuilds `public/js/client/islands.js` on change.
   - **`[wrangler]`** (yellow) — `wrangler dev` serves the Worker and static assets from `public/`, with its own file-watching for `src/` changes.

### How It Works

Vite watch mode writes build output to `public/js/client/`. Wrangler's Assets binding (`wrangler.json` → `assets.directory: "./public"`) serves that directory. When you edit a client file, Vite rebuilds the bundle; refresh the browser to pick up changes.

The `--kill-others-on-fail` flag ensures that if either process crashes, the other is terminated immediately — no half-working dev server.

### Standalone Commands

| Command | What It Does |
|---|---|
| `npm run dev:client` | Vite watch only (no Worker) |
| `npx wrangler dev --var ALLOW_TEST_AUTH:true` | Worker dev server only (no client rebuild) |
| `npm run build:client` | One-off Vite production build |

### Troubleshooting

- **Missing islands bundle on first page load?** — Delete `public/js/client/` and re-run `npm run dev`. The initial `build:client` step will recreate it.
- **Stale client code?** — Stop the dev server, run `npm run build:client`, then restart `npm run dev`.
- **Port conflict?** — Wrangler defaults to port 8787. If it's in use, Wrangler will pick the next available port and print the URL.
- **One process keeps running after Ctrl+C?** — This shouldn't happen with `concurrently` v9+, but if it does, kill orphaned `node` or `workerd` processes manually.

## Island Hydration

Islands are registered in `client/src/index.tsx`. Two hydration modes:

### Auto-hydrated

Any `<div data-island="IslandName">` is discovered and hydrated on page load. Props via `data-props` JSON attribute. Most page-level islands use this.

### Programmatic

Legacy vanilla JS mounts islands into DOM containers at runtime — used for modals and inline components (e.g., `DistanceModal`, `GoalModal`, `NextGoalCard`).

```js
const { render, h } = window.preact;
const { DistanceModal } = window.preactIslands;
render(h(DistanceModal, { ...props }), containerEl);
```

### GoalModal Journal (MVP)

The `GoalModal` component now includes a milestone journal section for goal reflections:

- **Fetching:** On mount, `GoalModal` fetches `GET /api/goals/:goalId/journals[?partyId=NN]` to load journal state.
- **States:** Handles loading, error, create (no entry + write access), view (entry exists), and edit modes.
- **Own entry:** Author, edit, and delete the viewer's own journal entry. Editing shows a textarea with a 2000-character counter. Body is rendered as plain text with `white-space: pre-wrap` to preserve line breaks.
- **Friend entries:** When `canReadFriends` is true, friend journal entries are shown newest first with author username and date. Hidden when no entries are visible under friendship and milestone preview rules.
- **Locked goals:** Journal section is hidden entirely when the modal is in locked (preview) mode.
- **Context:** Pass `partyId` prop for fellowship-context journal access. Pass `storylineGoalId` for storyline-aware context.
- **No standalone page:** There is no `/journals` page or journal archive in MVP — GoalModal is the only journal surface.

### GoalModal Goal Content (Campfire Lore)

`GoalModal` also renders unlocked goal content attached to the same canonical goal:

- **Fetching:** On open, unlocked modals request `GET /api/goals/:goalId/content`; fellowship contexts pass `partyId` so the API evaluates the same fellowship unlock state as the modal.
- **Locked goals:** Locked modals do not fetch content bodies. `NextGoalCard`, `UpcomingGoalCard`, and legacy `public/js/goals.js` use `has_content` to show only a blurred or obscured teaser placeholder on locked goal cards.
- **Empty state:** If the API returns an empty `entries` array, the content section stays hidden.
- **Rendering:** Entries are shown in `sort_order` with type badges. `story` entries use the campfire-story treatment, `poetry` entries use centered stanza-friendly presentation, and `appendix` entries use structured long-form presentation.
- **Markdown:** Bodies render through `marked` and then `DOMPurify`; only sanitized HTML is inserted into the DOM.
- **Appendices:** Appendix entries show attribution when present. If stripped body text is more than 500 words, the appendix is collapsed by default and provides an expand control.
- **Admin authoring:** Admins manage entries in the existing `AdminGoalEditIsland`, including Markdown preview with `marked` and `DOMPurify`.

### Year in Review Card Model and Sharing

- `client/src/islands/YearInReviewIsland.tsx` selects story vs summary from `window.location.pathname`, owns fetching and the loading/empty/error state, and implements card navigation (keyboard, swipe, tap, reduced motion) plus the per-page share handler. `client/src/islands/YearInReviewBannerIsland.tsx` is the site-wide seasonal entry rendered by `renderLayout`; during December–January `DrawerIsland` also carries its own top-level link. Both use `isYearInReviewSeason` / `resolveSeasonYear` from `client/src/utils/yearInReview.ts`; the drawer item must not read the banner dismissal key.
- The Year in Art grid opens paintings in `client/src/components/year-in-review/ArtLightbox.tsx`, a modal rendered outside `.yir-card` (so posters cannot capture it). Keep Escape/backdrop/close, the Tab trap, and focus return intact.
- The Words and Song quotations render through `FitText` (`client/src/components/year-in-review/FitText.tsx`): design size first, shrink to the 14 px floor, internal scroll below that. The fitted size is inline DOM, so the poster inherits it — do not replace it with a fixed `clamp()`.
- `client/src/components/year-in-review/cards.tsx` owns the card sequence. `buildYearInReviewCards(data)` returns ordered story descriptors; `buildYearInReviewTitle(data)` builds the cover. Each descriptor carries `id`, `title`, `eyebrow` (renumbered Roman numerals), `theme`, `render(onAdvance, { reducedMotion })`, and `share`.
- Conditional cards are filtered in the builder, not the renderer: Year in Art needs ≥4 curated images, Fellowship a non-empty list, Words `count > 0`, Song non-null, Community non-null. Progress is derived from the built array, never a fixed count.
- Rhythm owns both halves of its card: cadence metrics on top and the year's longest walk (date, distance, crossed milestone, art strip) below. There is no separate Big Day card.
- `share` is a `YearInReviewShareDescriptor` (`id`, `title`). The poster is not a second layout: the island captures the active `.yir-card` and `client/src/utils/cardPoster.ts` rasterises that DOM. Changing a card changes its poster automatically.
- `client/src/utils/cardPoster.ts` deep-clones the card into a 390×693.333 (9:16) frame, replaces the share control with a small `wtm.haydencarson.com` label, inlines both stylesheets (fonts, parchment), every image, and every route-map SVG tile, then renders the clone through `<foreignObject>` to a 1080×1920 canvas. `client/src/utils/yearInReviewShare.ts` only converts the blob, drives `navigator.share` with files when `canShare` accepts the PNG, and otherwise downloads via `downloadBlob`.
- Sharing is per page, including the title and the summary. Share status is announced through `role="status"`; the island's share handler catches canvas failures and exposes a retry.
- One implementation: `WrappedIsland`, `utils/wrapped`, `wrapped.css`, `/api/stats/wrapped`, and the admin-gated Stats tab are retired. Never reintroduce a second year-in-review surface.

## Creating a New Island

1. Create `client/src/islands/YourIsland.tsx`.
2. Register it in `client/src/index.tsx` (auto or programmatic registry).
3. Add `<div data-island="YourIsland">` in the SSR renderer, or mount via `window.__islands.render()` from vanilla JS.
4. Use Preact Signals for state; create a store in `client/src/stores/` if shared state is needed.
5. Build/run and verify hydration in browser.

## Naming & Registration Rules

- Island file names must be PascalCase ending with `Island.tsx`.
- Every island must be registered in `client/src/index.tsx` to be hydrated.
- SSR renderers in `src/render*.ts` control which CSS and islands are included per page.
- Extra stylesheets must be explicitly added in `renderLayout` config — they are **not** inherited automatically.

## Client Image URLs

- **Never hardcode `/img/...` in `client/src/`.** Build image URLs with `assetUrl()` from `client/src/utils/assetUrl.ts`; `npm run check:assets:refs` fails on raw literals outside the helpers, tests, and generated-artifact fetches.
- `assetUrl(path)` appends `?v=<hash>` when the runtime map knows the path, preserves existing query parameters, and returns unknown paths unchanged. `assetUrl(path, version)` takes an explicit version (used for map tiles).
- The runtime map is `public/img/image-versions.json`, shaped `{ "version": "<map hash>", "assets": { "/img/...": "<hash>" } }`. Images are excluded from the client bundle, so an image change never changes `islands.js`.
- `client/src/index.tsx` loads the map with `loadAssetVersions()` in parallel with `initializeAppStore()`. Fallback chain: network (bounded at 1.5 s) → cached `localStorage` copy → unversioned path. Hydration waits no longer than the bound and still runs when the fetch fails.
- Map tiles are not in the runtime map. They share one tile-set version from `/img/map/tiles/metadata.json`; build tile URLs with `tileUrl()` in `client/src/islands/MapIsland.tsx`, which leaves URLs unversioned when the metadata has no version.

## State Management

- **New code**: Preact Signals stores in `client/src/stores/` (e.g., `mapStore.ts`, `partyStore.ts`).
- **Legacy code**: Module-scoped state and browser storage.
- Server state is source-of-truth via API responses.
- Use `localStorage` only for lightweight UX preferences or client cache hints.
- Bridge globals allow gradual interop between the two systems.

## Page Shell → Island Mapping

Each `src/render*.ts` file produces an SSR shell mounting one or more islands. Key patterns:

- `/journey` (`src/renderHtml.ts`) — mixes vanilla JS modules with programmatic islands; the seasonal `YearInReviewBannerIsland` and its stylesheet come from `renderLayout` for every non-minimal page, not from this renderer
- `/stats` (`src/renderStatsPage.ts`) — auto-hydrates `StatsIsland`, whose sub-navigation exposes the Year in Review entry to every authenticated user
- `/year-in-review` and `/year-in-review/summary` (`src/renderYearInReviewPage.ts`) — minimal shell, one story carousel; the summary path deep-links to The Year, Bound card, auto-hydrates `YearInReviewIsland`. Reachable year-round via Stats, and in December–January also from its own drawer link
- `/map` (`src/map-handlers.ts`) — auto-hydrates `MapIsland`
- `/profile` (`src/renderProfileViewPage.ts`) — read-only view; auto-hydrates `ProfileViewIsland` + `BadgeDisplayIsland` inside one `.party-page` wrapper
- `/profile/settings` (`src/renderProfileSettingsPage.ts`) — editable settings; the renderer owns the `.profile-page` wrapper and the SSR-rendered Back to profile row (visible before hydration and on 401), then auto-hydrates `ProfileSettingsIsland`, `PushPermissionIsland`, `ProfileAccountIsland`
- Fellowship pages — `src/renderParty*.ts`, each auto-hydrating a `Party*Island`
- Friends pages — `src/renderFriend*.ts`, each auto-hydrating a `Friend*Island`
- Admin pages — `src/renderAdmin*.ts`, each auto-hydrating an `Admin*Island`; all use `/css/admin.css`

## Feature → File Map

| Feature | Entry Point |
|---|---|
| Map + Social Panel | `client/src/islands/MapIsland.tsx` |
| Admin Dashboard | `client/src/islands/AdminDashboardIsland.tsx` |
| Admin Goals CRUD | `client/src/islands/AdminGoalsListIsland.tsx`, `AdminGoalEditIsland.tsx` |
| Admin Goal Content | `client/src/islands/AdminGoalEditIsland.tsx` with `marked` + `DOMPurify` Markdown preview |
| Goal Content Display | `GoalModal`, `NextGoalCard`, `UpcomingGoalCard`, and legacy `public/js/goals.js` |
| Admin Storylines | `client/src/islands/AdminStorylinesIsland.tsx` |
| User Profile View | `client/src/islands/ProfileViewIsland.tsx` |
| User Profile Settings | `client/src/islands/ProfileSettingsIsland.tsx` |
| Profile Account / Logout | `client/src/islands/ProfileAccountIsland.tsx` |
| Avatar Picker | `client/src/components/AvatarPickerModal.tsx` (shared by view + settings) |
| User Storyline Selector | `client/src/islands/ProfileSettingsIsland.tsx` |
| Fellowship Storyline Selector | `client/src/islands/PartyManageIsland.tsx` |
| Friends | `client/src/islands/FriendsListIsland.tsx`, `FriendProfileIsland.tsx`, `FriendAddIsland.tsx` |
| Year in Review story + summary | `client/src/islands/YearInReviewIsland.tsx` |
| Seasonal Year in Review banner | `client/src/islands/YearInReviewBannerIsland.tsx` |
| Stats hub / Year in Review entry | `client/src/islands/StatsIsland.tsx` |
| Reusable Avatar | `client/src/components/Avatar.tsx` |
| Avatar slug inventory | `src/avatar-slugs.ts` (`VALID_AVATAR_SLUGS`) |

## Legacy JS Interop

Legacy vanilla JS lives in `public/js/`. Key modules: `main.js` (bootstrap), `calendar.js`/`progress.js` (CRUD), `goals.js` (goal list), `validators.js` (shared validation; generated by `npm run build:validators` from `src/validators.ts` — never edit by hand). Profile surfaces are Preact islands: the read-only view at `/profile` (`ProfileViewIsland`), editable settings at `/profile/settings` (`ProfileSettingsIsland`), account/logout in `ProfileAccountIsland`, and the shared `AvatarPickerModal` component. `ProfileIsland` no longer exists. Goal-content teaser placeholders still touch `goals.js` because the journey goal list has not been fully migrated to islands.

### Bridge Globals

`client/src/index.tsx` exposes globals consumed by legacy scripts:

- `window.__islands.render(name, container, props)` — programmatic island mounting
- `window.preact` / `window.preactIslands` — Preact runtime references
- `window.partyStore` — fellowship state (`client/src/stores/partyStore.ts`)
- `window._personalDistance` and `window._activeStoryline` — legacy journey display state from `/api/total-distance`
- `storylineChanged` CustomEvent — emitted by `ProfileSettingsIsland` after user storyline switches; `appStore` consumes it to update signals
- `wtm:open-badge-modal` CustomEvent — dispatched by `BadgeDisplayIsland` when an earned badge card is activated; `BadgeAwardModal` consumes it. `detail` is the badge summary entry plus its `presentation` block. The two islands stay independent and never import each other.

Never remove these without migrating all dependent legacy code. Prefer signals and stores over adding new bridge globals.

## Styling

- Global: `public/css/main.css`; feature-specific CSS alongside (e.g., `party.css`, `map.css`, `auth.css`)
- Theme variables and conventions → `docs/design-guide.md`

## Navigation

- `DrawerIsland` provides nav links: Journey, Map, Fellowships, Friends
- During December–January the drawer also shows Year in Review as its own link immediately before Stats (`/year-in-review?year=<seasonYear>`); from February it disappears and Stats stays the entry. The season/year rule lives in `client/src/utils/yearInReview.ts` (`isYearInReviewSeason`, `resolveSeasonYear`) — never re-implement it per entry point.
- Badge counts on Fellowships and Friends for pending invites/requests
- Home route (`/`) performs auth-aware redirect based on session preferences
- **Route precedence**: Static routes before dynamic — `/party/join/:inviteCode` before `/party/:id`; `/friends/add/:friendCode` before `/friends/:id`

## Linting

The project uses **ESLint v9+** with flat config (`eslint.config.mjs`) targeting three directory scopes:

### Three-Scope Strategy

| Scope | Files | Rules |
|---|---|---|
| **Strict TypeScript** | `src/**/*.ts` | `no-explicit-any` (error), `no-unused-vars` (error), `consistent-type-imports` (warn) |
| **Strict TypeScript + JSX** | `client/src/**/*.{ts,tsx}` | Same rules with JSX/Preact support |
| **Legacy JS (deprecated)** | `public/js/*.js`, `public/sw.js` | Relaxed — deprecation warning only |

### Why `public/js/client/` is Excluded

`public/js/client/` contains **Vite build output** (`islands.js`, CSS chunks). It is globally ignored because linting generated code produces hundreds of false positives. Never add this directory to lint scope.

### Legacy Deprecation

Every file in `public/js/` emits a **warning** (not error):

> _"Legacy JS: New code should be added to client/src/ (Preact islands). Do not expand legacy modules."_

This fires automatically via a `no-restricted-syntax` rule on the `Program` AST node. Existing legacy code is not required to be fixed — the warning exists as a guardrail against expanding legacy modules. To suppress the warning for a justified change, add `/* eslint-disable no-restricted-syntax */` at the top of the file with a comment explaining why.

### Commands

```bash
npm run lint          # Check all scopes (exit 0 = no errors; warnings allowed)
npm run lint:fix      # Auto-fix fixable issues (e.g., import type suggestions)
```

## Testing Conventions

- Use explicit waits/assertions (`expect(...).toBeVisible`, `waitForURL`).
- Avoid `waitForTimeout` except tiny gesture simulation delays.
- Use unique mock-auth tokens per test worker for isolation.
- Playwright route interception blocks auth/hydration — use API pre-configuration (e.g., `PUT /api/user/preferences`) instead of `page.route` for session-dependent test setup.
- Maintain >90% coverage for new client code.
- Goal-content client tests should cover admin Markdown preview, locked `has_content` teaser rendering, unlocked content rendering, and appendix truncation/expand behavior.
- Playwright coverage for goal content should include admin authoring plus user-facing locked versus unlocked flows.

## Pitfalls & Gotchas

- **CSS scoping**: Each SSR renderer controls its own stylesheet list. If your island needs styles from another page's CSS, add the stylesheet in the renderer.
- **Session contract**: `GET /api/session` returns camelCase fields (`avatarId`, `showFutureGoalsUnlocked`). Other endpoints may use snake_case — don't mix them up.
- **Vite config**: `client/package.json` must keep `"type": "module"` — required by `@preact/preset-vite` dependencies (zimmerframe is ESM-only). Removing it breaks the build.
- **Avatar fallbacks**: Components must fall back gracefully on missing avatars (initials circle for Avatar, gold ring for map marker). Never break layout on missing images.
