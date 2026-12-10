# Artwork render plan — approved and generated

**Status: complete. The approved picks are integrated and the final WebPs are produced at the slot dimensions (tasks 2.1, 2.3, 2.5); asset-version, service-worker, and image-manifest regeneration (task 2.4) ran and all four drift checks pass.**

## Scope

This plan covers only the **deferred frame assets** from the design asset-slot table:

- `book-cover.webp` / `book-cover-share.webp` — title card and title share
- `parchment.webp` — parchment surfaces and share posters
- `wax-seal.webp` — title and closing accent
- `lone-walker.webp` — optional Road Ahead / closing accent
- `ornaments/*.svg` — corners, dividers, ring motif

**Not in this plan:** new Year in Art milestone paintings. The card uses the 229 existing `public/img/highres/` paintings, which are already tied to goals through `image_id`; the primary six and sample six are group-distinct. Generating replacements would require new goal mappings/migrations and is a separate decision. The map fragments are real crops from the existing map tiles and need no render.

## Fixed constraints

- Style: painterly Middle-earth watercolour matching the existing milestone paintings; visible paper grain, loose ink linework, muted earth palette, dramatic natural light. No photoreal, anime, cartoon, or glossy 3D.
- No text, letters, runes, titles, watermarks, or signatures in any raster render.
- Palette anchors: oxblood `#6b1f1f`, parchment `#e8dcc0`, gold `#d4af37`, deep ink `#1a1208`.
- Parchment, wax seal, and lone walker masters use the local ComfyUI FLUX.3 Klein stack (16 steps, cfg 1.0, `er_sde` / `simple`). The title-card landscape was reviewed at 1024×576; the slot is 2048×1152. The share extension uses **SDXL Juggernaut XL Inpainting XI** in two passes (top 350px, bottom 350px), 32 steps, CFG 4.5, denoise 0.95, feather 60; output 576×1024 review / 1152×2048 final, with the book composited back after each pass.
- Multiple candidates are generated per asset; the owner picks from a contact sheet before integration.
- Final outputs follow `docs/asset-workflow.md` for WebP quality, slot dimensions, and size budgets. The two covers use the approved review renders with a high-quality 2× Lanczos/unsharp upscale; if the upscale fails QA, re-render at the largest GPU-safe resolution and use a dedicated upscaler.

## Approved picks (2026-12-09)

- **Landscape cover:** seed `141421` (option C). Used on the title card.
- **Parchment:** use `161803` (A) and `314159` (B) alternating across surfaces; `271828` (C) rejected because the crease is too strong.
- **Wax seal:** seed `112358` (A), placed as a 180px advance button below “Tap to open” — never over the book.
- **Lone walker:** seed `112358` (A), Road Ahead card.
- **Share portrait:** two-pass 9:16 extension of landscape seed `141421` with **Juggernaut XL Inpainting XI**, pass seed `271828`: top 350px shelf prompt, then bottom 350px desk prompt. The book region is composited back after each pass. Chosen from the 25-generation stepped matrix; the earlier FLUX.3 single-pass extension remains a fallback asset.

## Share portrait approach — chosen

The portrait slot is only used by the 9:16 title poster. The share uses a **two-pass vertical extension of the chosen landscape** (seed `141421`) with **Juggernaut XL Inpainting XI**: the book region is preserved and composited back after each pass. The chosen run is `two95-s271828`: top 350px with a shelf/shadowed-wall prompt, then bottom 350px with a desk/papers/quill prompt, 32 steps, CFG 4.5, denoise 0.95, feather 60. It was chosen from the approved 25-generation stepped matrix. The earlier FLUX.3 single-pass extension remains a fallback asset; the separate portrait batch is retired.

## Asset plan

### 1. `book-cover.webp` / `book-cover-share.webp` — title card and title share

| Field | Value |
|---|---|
| Output | `public/img/year-in-review/book-cover.webp` (landscape) and `book-cover-share.webp` (9:16 vertical extension) |
| Size / format | 2048×1152 landscape; 1152×2048 share extension; WebP q90; each target < 1 MB |
| Used by | Landscape: title card hero. Share extension: 9:16 title poster (two-pass Juggernaut XI) |
| Fallback | CSS leather gradient + gold border |
| Reason | The title card is the first emotional signal and currently has a large empty slot. A closed oxblood leather book with gold tooling and a ring-and-leaf emblem reads instantly as the Red Book. The share uses a two-pass vertical extension of the chosen landscape: the book region is preserved and composited back, and only the shelf/desk/papers above and below are generated, so the same book appears in both views. |

**Landscape prompt:** A closed octavo-sized book lying on a dark oak desk, deep oxblood-red leather cover, aged gold-tooled border, a central circular emblem of a plain ring and a small leaf, three-quarter top-down view, warm candlelight from the left, deep shadows, a few loose parchment sheets and a quill at the edges, painterly Middle-earth watercolour illustration, watercolour wash, visible paper grain, loose ink linework, rich but muted earth palette, cinematic still life, centered composition with generous margins, no readable text, no letters, no runes, no watermark.

**Share-extension prompts:** Top pass — a dark oak shelf and shadowed wall above a candlelit desk, watercolour, muted earth palette, soft warm glow, no books, no text. Bottom pass — a dark oak desk surface with loose parchment sheets and a quill, watercolour, muted earth palette, candlelight, no books, no text.

**Negative:** text, letters, runes, title, author name, watermark, signature, modern book, glossy plastic, bright saturated colors, cartoon, anime, photorealistic, frame, border, UI elements.

**Composition:** landscape keeps the emblem inside the central 60%. The share is a two-pass 9:16 extension: top 350px shelf pass, then bottom 350px desk pass, review 576×1024 / final 1152×2048, with the book region composited back unchanged after each pass. The chosen run is `two95-s271828`. Upscale only after approval.

### 2. `parchment.webp` / `parchment-b.webp` — parchment surfaces and posters

| Field | Value |
|---|---|
| Output | `public/img/year-in-review/parchment.webp` (seed 161803 / A) and `parchment-b.webp` (seed 314159 / B) |
| Size / format | 1024×1024 seamless to visual tolerance each, WebP q90, target < 400 KB |
| Used by | Title, Words, Summary, share posters; A and B alternate by surface |
| Fallback | CSS parchment gradient + inline SVG noise |
| Reason | The text surfaces need a quiet, low-contrast texture that tiles. Real fiber and faint tea stains add tactility without competing with EB Garamond; the share posters benefit more from grain than from a flat CSS gradient. Seamlessness to visual tolerance is the hard requirement: the measured boundary discontinuity is ~1–2 grey levels, invisible at 1:1 and at 8× amplified inspection. |

**Prompt:** A seamless tile of aged ivory parchment, subtle paper fibers, faint tea-colored stains and soft creases, warm cream and pale ochre, even diffuse lighting, no central focal point, no shadows, no text, no letters, no illustration, high-resolution flat scan.

**Negative:** text, letters, maps, drawings, borders, burnt edges, heavy stains, dark vignette, visible seams, watermark, desk, objects.

**Post:** generate 3 seeds; test a 2×2 tile at 100%; if a seam is visible, offset the tile by half and heal the cross with ImageMagick/Pillow, or regenerate with a stronger "seamless tile" clause. Reject any tile with a focal stain.

### 3. `wax-seal.webp` — title and closing accent

| Field | Value |
|---|---|
| Output | `public/img/year-in-review/wax-seal.webp` |
| Size / format | 512×512, transparent RGBA WebP, target < 120 KB |
| Used by | Title card, closing accent |
| Fallback | CSS red disc + ring glyph |
| Reason | A wax seal is the visual signature of the Red Book. At 44–96 px it must read as a red disc with an embossed ring/leaf; generated wax gives irregular dripped edges that CSS cannot fake convincingly. |

**Prompt:** A single deep crimson wax seal, top-down, irregular dripped edge, embossed circular emblem of a plain ring with a small leaf, glossy highlights and soft matte wax, painterly watercolour still life, isolated on a flat pure black background, centered, high contrast, no text, no letters, no runes, no ribbon, no paper, no shadow outside the seal.

**Negative:** text, letters, runes, ribbon, paper, envelope, multiple seals, blurry, low contrast, watermark, background texture.

**Post:** BiRefNet/rembg cutout, trim to the seal edge, 512×512 alpha, verify at 44 px and 96 px on the dark card. Two variants: (a) cleaner ring, (b) more irregular wax. Seeds `112358`, `271828`.

### 4. `lone-walker.webp` — optional Road Ahead / closing accent

| Field | Value |
|---|---|
| Output | `public/img/year-in-review/lone-walker.webp` |
| Size / format | 1024×1024, WebP, target < 300 KB (q90 overshoots to 314 KiB, so the final encode is q88) |
| Used by | Road Ahead / closing, optional |
| Fallback | Type-only closing; no image |
| Reason | The closing card has a lot of air. A small back-view traveler on a road at dusk gives scale and a silent emotional beat. It is optional so it can be dropped if it competes with the verse or feels sentimental. |

**Prompt:** A small cloaked traveler with a staff, seen from behind, walking a winding dirt road into a vast dusk landscape, distant blue mountains, warm gold sky fading to deep indigo, painterly Middle-earth watercolour illustration, watercolour wash, visible paper grain, loose ink linework, muted earth palette, cinematic scale, no face visible, no text, no letters, no watermark.

**Negative:** text, letters, runes, close-up face, detailed armor, modern clothing, bright saturated colors, cartoon, anime, photorealistic, frame, border.

**Composition:** (a) wide road with the figure small at lower third; (b) ridge path with the figure at the right third. Seeds `112358`, `271828`. If used as an inset, cut out the sky; if full-bleed, keep the dark gradient overlay.

### 5. `ornaments/*.svg` — corners, dividers, ring motif

| Field | Value |
|---|---|
| Output | `public/img/year-in-review/ornaments/corner.svg`, `divider.svg`, `ring.svg` |
| Format | Hand-authored SVG, no GPU |
| Used by | Card corners, section dividers, summary |
| Fallback | CSS rules/borders |
| Reason | Vector linework stays crisp at every size, costs almost nothing, and matches the gold rules already in the mockups. A generated raster ornament would be heavier, inconsistent at small sizes, and harder to recolor. |

No prompt. The set is three simple gold-line motifs: a corner flourish, a centered divider with a ring, and a small ring glyph. If the owner prefers a hand-drawn look, we can trace one generated ornament into SVG later, but the default is clean vector.

### 6. Map fragments — no render

Both fragments are already real crops from `public/img/map/tiles/0`; they match the mockups and need no generation. Keep them as the only map imagery.

## Candidate and approval flow

1. **Approve this plan** (scope, prompts, candidate counts, sizes).
2. Run the raster batch serially: book cover → parchment → wax seal → lone walker. Ornaments are authored in parallel (no GPU).
3. Present a contact sheet per asset with the candidates and a recommendation.
4. Owner picks or requests changes.
5. Integrate the picks into `mockups/index.html` / `mockup.css`, recapture the 28 screens, and run the size/crop/tile checks.
6. Only then run the asset pipeline and version/manifest checks from tasks 2.3–2.5.

## QA checks

- **Book cover:** `book-cover-share` (the chosen two-pass Juggernaut XI extension) fills the 9:16 poster full-bleed without clipping the book or emblem; `book-cover` reads at the title-card slot height; no text artifacts; each < 1 MB.
- **Parchment:** 2×2 tile is seamless to visual tolerance — the measured boundary discontinuity is ~1–2 grey levels, invisible at 1:1 and at 8× amplified inspection; text contrast unchanged; < 400 KB.
- **Wax seal:** alpha edge is clean at 44 px; no black halo; < 120 KB.
- **Lone walker:** figure is legible at card width; sky gradient blends with the dark card; optional omission leaves no gap.
- **Ornaments:** stroke widths match the mockup rules; recolor via `currentColor`.
- **All:** no generated text/letters/runes; palette matches the existing paintings; no upscaling artifacts.

## Resolved decisions

- Book cover: closed book, landscape seed `141421`.
- Share extension: `two95-s271828`, two-pass Juggernaut XL Inpainting XI.
- Lone walker: included, seed `112358`.
- Year in Art: keep the existing 229-image pool.
- Parchment: A/B alternation (`parchment.webp` seed 161803, `parchment-b.webp` seed 314159); C rejected.

## Completed asset tasks

- Regenerated asset versions, service worker, and image manifest (task 2.4); `npm run check:assets`, `npm run check:assets:versions`, `npm run check:image-manifest`, and `npm run check:service-worker` all pass.
- Recorded the final WebP sizes and QA results in the change verification notes.
