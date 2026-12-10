# Gap-filling story candidates

Research output from a read-only exploration subagent. **Where the Road Began** and **The Year in Art** are adopted; **The Shadow's Pursuit** is deferred to next year; the friends and closing-inventory cards are skipped.

## Current flow (historical — pre-round-3)

> This list is the research-time flow. It is kept for context only. Round 3 merged
> The Big Day into Rhythm and retired the separate card; the shipped order is
> Title → Where the Road Began → The Road → The Shape → Rhythm → The Year in Art? →
> Treasures → Fellowship? → Words? → A Song for the Road? → Community? → The Year,
> Bound → Road Ahead.

Title → Where the Road Began → The Road → The Shape → Rhythm → The Big Day → The Year in Art? → Treasures → Fellowship? → Words? → A Song for the Road? → Community? → Road Ahead.

## Top 3 recommendations

| # | Card | Gap it fills | Why it is strong |
|---|---|---|---|
| A | **Where the Road Began** | The sequence never establishes where the user stood when the year opened; Rhythm only covers the first *step* date. | `distBeforeYear` already exists in the handler, and the last milestone before Jan 1 can be resolved from `storyline_goals`. It gives the Road card a proper starting position. |
| B | **The Shadow's Pursuit** | Personal encounters and campaigns are compressed into one line on Treasures; they have their own badge art, arc, and language. | A dedicated trials chapter: "Three times the Black Riders caught your scent. Three times you outran them." Uses the existing Nazgûl badge art and campaign data. |
| E | **The Year in Art** | Milestones are a count + text list; the painted places are the app's strongest visual asset. | Fold a 2×2 or 2×3 art grid into Treasures (not a separate card). Uses existing milestone paintings; no new data. |

## Full candidate table

| # | Card | Data source | Conditional rule | Example copy | Visual | Share |
|---|---|---|---|---|---|---|
| A | Where the Road Began | `distBeforeYear`, last `storyline_goals` milestone before Jan 1 | Always; first-year variant when `distBeforeYear = 0` | "When 2026 opened, the borders of Lothlórien lay behind you — 412 km already on your feet." | Starting milestone art + small map fragment | Yes |
| B | The Shadow's Pursuit | `encounter_occurrences` (completed/failed), `event_participants.progress_distance`, `campaign_participants` / `campaign_runs` | ≥1 encounter or campaign in the year | "Three times the Black Riders caught your scent. Three times you outran them." | Nazgûl badge art, CSS ring | Yes |
| C | The Companions | `friendships` accepted, avatars, friend total km | ≥1 accepted friend | "N walked beside you this year, drawn by a shared code." | Avatar row | Weak — real people; keep private or omit from share |
| D | The Long Difference | prior-year `SUM(distance)` | prior-year km > 0 | "You walked 214 km farther than last year. The road rose to meet you." | Two-bar comparison | Partial — good second stat |
| E | The Year in Art | `treasures.milestones.items[].image_id` | ≥1 milestone with art | "You passed the Ford of Bruinen. You crossed the Argonath." | Existing milestone paintings; 2×2 grid | Yes — strongest art poster |
| F | The Weight You Carried | journal count, badge count, fellowship count, encounter count | Always; zeros render | "You carried N journals, N badges, and one unbroken road." | CSS inventory + one-ring motif | Yes |

## Owner decision

1. **Adopt A — Where the Road Began** as a card immediately after the title.
2. **Defer B — The Shadow's Pursuit** to next year, when Nazgûl pursuits are more likely to have been triggered.
3. **Adopt E — The Year in Art as its own card**, not folded into Treasures. Use a 2×3 grid, curated for quality and variety; avoid samey river crossings.
4. **Skip C** for this change: friend distances are a privacy expansion, and the card cannot be shared cleanly under the "every page shareable" rule without exposing other users' avatars/names.
5. **Skip F** as a separate card: The Year, Bound already carries the closing inventory.
6. **Optional D**: fold a "vs last year" line into Rhythm or The Road, not a new card.

## Data gaps and risks

- `goal_content` is **empty in migrations** (table exists, content is admin-CRUD only). The Song card's code-owned allowlist in `song-shortlist.md` is the reliable path; do not depend on authored rows for launch.
- Campaigns are disabled (`beacon-watch` `enabled=0`) and the only encounter definition is `nazgul-pursuit`; B will be conditional and sparse in 2026.
- Storyline milestone distances must use `storyline_goals`, not `goals`, for Pippin-path users.
- Friend year-km (C) expands the privacy surface; current friend profiles expose total distance, not year distance.
- The old `/api/stats/wrapped` is admin-only; this change already replaces it with per-user auth, so no additional prerequisite.

## Decision

- [x] Add **Where the Road Began** to the spec, design, tasks, and mockups.
- [x] Defer **The Shadow's Pursuit** to next year.
- [x] Add **The Year in Art** as its own 2×3 card.
- [x] Skip **The Companions**.
- [x] Skip **The Weight You Carried**.
- [ ] Fold **The Long Difference** into Rhythm or The Road.
