# The Red Book — Year in Review mockups

> **Historical round-1 approval artifact — superseded by the shipped experience.**
> The current layout, copy, and share behaviour are defined in `../design.md` and
> `../specs/year-in-review/spec.md`. The shipped share poster is a raster of the
> real card DOM, not the mock share plates in this gallery.

Open `index.html` in a browser. The final sources — `index.html` and `share-extend.html` — are self-contained: every font, image, and stylesheet they use is local under `assets/`, with no external requests.

Rendered review captures are in `screens/` for quick viewing on a phone; the HTML is the source of truth. Historical exploration pages (`candidates.html`, `candidates-2.html`, `share-plate*.html`, `share-round2.html`, `share-xi-compare.html`) are comparisons, not the final design; the final source is `index.html`, with the chosen share shown in `share-extend.html`. The display-font comparison is `fonts.html` / `screens/24-fonts.png`. Asset candidates are compared in `candidates.html`, with section captures in `candidates/`.

The historical comparison pages listed above (`candidates.html`, `candidates-2.html`, and `share-*.html`) intentionally still reference the raw candidate renders under `assets/candidates/`. Those renders are git-ignored (see `.gitignore`) and are not part of the committed mockups, so the historical pages may show broken images in a fresh clone; they are kept for reference only. The `candidates/` section captures are ignored for the same reason.

## What is real

- Palette values, type scale, spacing, card radii, control sizes, and breakpoints from `design.md`.
- Mobile frames are 390×844. Story cards are 358×696 inside the frame.
- Desktop stages are 1440×900 shown at 65% scale. Story cards are 420×760.
- Share posters are 1080×1920 (9:16) shown at 28% scale.
- The twelve story cards (seven always-on, eleven with community dormant, twelve with every optional card), including Where the Road Began and The Year in Art (2×3), conditional Fellowship/Words/Song/Community behavior, progress indicator, per-page share control, The Year, Bound summary view, share posters, the site-wide seasonal banner, loading, empty, and error states, and the 7/11/12 card-count variants.

## What is real vs placeholder

The Year in Art paintings, map fragments, approved landscape cover, 9:16 share extension, parchment textures, wax seal, and walker are real assets used in the mockups. Badge discs, avatar circles, and ornaments remain CSS/SVG placeholders. The remaining asset tasks are the clean seal alpha, ornament SVGs, final WebP optimization, and version/manifest checks from `../artwork-plan.md`.

- `book-cover.webp` — approved landscape C
- `book-cover-share.webp` — two-pass 9:16 Juggernaut XI extension of the landscape
- `parchment.webp` — alternating A/B seamless textures
- `wax-seal.webp` — approved seal A, as the title advance button
- `map-fragment.webp` / `map-fragment-return.webp` — real crops from the existing map tiles
- `ornaments/*.svg` — still to be authored
- existing badge and milestone art — Treasures and The Year in Art
- `lone-walker.webp` — approved walker A on Road Ahead

The layout must remain legible if any of those files are missing.

## States not separately mocked

These are specified but not captured as their own frames; review them during implementation against the spec:

- First-year `Where the Road Began` variant.
- `The Year in Art` 2×2 grid for four or five images.
- Treasures quiet-year message.
- The Shape single-active-month copy.
- Summary empty-highlights (verse or badges omitted).

## Review checklist

- The title card reads as the opening of a book with the approved cover and seal button.
- Where the Road Began shows the start milestone and position; The Road shows the raw year distance, full-route percentage, and the phase-aware secondary line without crowding.
- The Year in Art is its own 2×3 card (2×2 for four/five), with varied, non-samey paintings curated in `year-in-art-candidates.md`; Treasures does not repeat the art.
- The Shape card shows all twelve months and makes the strongest month obvious at a glance.
- Rhythm uses "days on the road" and "average per active day", never "walks logged".
- Rhythm's lower half is the longest day: one date, one distance, and at most one milestone with its art strip.
- Treasures fits three badges (the round-1 design; the shipped card shows up to six in two rows of three), three stat blocks, and the compact trials line without the art grid.
- Fellowship disappears cleanly when absent; the progress indicator changes to the rendered count.
- A Song for the Road disappears cleanly when no eligible verse exists.
- Community disappears cleanly when no aggregate data exists (dormant in 2026).
- Words disappears cleanly when absent; the per-card share includes the journal excerpt only on that card.
- The Song card shows one stable verse from a goal passed this year; its share includes that verse.
- Community reads as aggregate, never as a leaderboard; the percentile can be removed without breaking the layout, and the card is omitted when dormant.
- Road Ahead always has a closing action; the goal-less and ended-route variants still read as a closing.
- The Year, Bound is key metrics only — six large numbers, three badges (the round-1 design; the shipped card shows up to six), strongest month, and the verse, with no art grid; it fits 1080×1920 with the footer visible.
- Every page, including the title card and The Year, Bound, has a visible share control with a 44px hit area.
- The title share is a book-cover poster with the year and user name; no stats required.
- No partial-year label appears anywhere.
- The title card has no active story dot; the first story card is 1 of N.
- The summary poster footer is brand + URL, not gallery instructions.
- The goal-less Road and Road Ahead frames are shown in the States section.
- Controls meet the 44px minimum and the contrast pairs are readable.

## Notes for the artwork pass

The mockups use self-hosted EB Garamond for everything — titles, card titles, hero numerals, quotations, UI labels, and body. `fonts.html` records the comparison. All share posters are 1080×1920 (9:16).

The artwork pass is a separate planning pass. Do not generate or commit images from this mockup review.
