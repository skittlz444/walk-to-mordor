# SDXL inpainting research — 2026-12-09

## Reachability

- `civitai.com` direct fetch returns **403** (Cloudflare). Web search still indexes the model pages, but direct downloads may be blocked.
- `civitaiarchive.com` / `civarchive.com` is reachable and carries model pages plus **HuggingFace mirror links**.
- `huggingface.co` is reachable, so mirror downloads are the practical route.
- Downloaded: `juggernautXL_XI.inpainting.safetensors` (6.46 GB), SHA256 `0ceb0a3dab75f7bb9d9f1f19045e347fd78df64153d6c89166386111b22695bb`, stored in `models/checkpoints/SDXL/`.

## Local inventory

- No FLUX Fill / FLUX inpaint model is installed.
- FLUX.2 Klein Base 4B is local, but outpainting needs the green-screen LoRA, 50 steps, and ~13 GB bf16; not a fit for 8 GB and not better than SDXL for this task.
- SDXL checkpoints present: `Juggernaut_X_RunDiffusion`, `sdXL_v10VAEFix`, Pony V6, Pony Realism V23, Prefect Pony, CyberRealistic Pony, animeArtDiffusionXL.
- No dedicated SDXL inpainting checkpoint is local.
- SD1.5 inpaint ControlNet is local; wrong resolution/tier.

## Local baseline result

Juggernaut X + `ImagePadForOutpaint` + `VAEEncodeForInpaint`, 32 steps, CFG 4.5, denoise 0.95.

**One pass (350 top / 350 bottom):** book preserved, but the top became a generic wall and a second candle; the bottom became a giant parchment sheet; visible horizontal blend bands.

**Four passes (175 top, 175 top, 175 bottom, 175 bottom):** style is closer to watercolour and no duplicate book, but the top is a large empty wash, a black pushpin/inkwell and a glass jar appeared, a white paper strip crosses the desk, and the bottom is a dark blur rather than a desk continuation. Visible seam bands remain.

**Verdict: not good enough.** The local Juggernaut X baseline is rejected; use a dedicated SDXL inpainting checkpoint.

## Candidate SDXL inpaint models

| Model | Size | Base | Notes / link |
|---|---:|---|---|
| **Juggernaut XL Inpainting XI** | 6.46 GB | SDXL 1.0 Inpainting | Closest inpaint version of the local Juggernaut X; 30–40 steps, DPM++ 2M SDE, CFG 3–6. [CivArchive](https://civarchive.com/models/862813) / [Civitai](https://civitai.com/models/862813/juggernaut-xl-inpainting-updated) |
| **Pony Realism v2.1 Inpaint_1.1** | 6.62 GB | Pony | Inpaint version of the local Pony Realism family; [CivArchive](https://civarchive.com/models/372465?modelVersionId=610021) |
| **Inpaint_SDXL_Pony** | 6.62 GB | Pony Inpainting | Pony V6-compatible inpaint; [Civitai](https://civitai.com/models/245423/inpaintsdxlpony) |
| **SDXL Inpainting 0.1** | ~5–7 GB | SDXL 1.0 | Official base inpaint; style-neutral, lower quality; [HuggingFace](https://huggingface.co/diffusers/stable-diffusion-xl-1.0-inpainting-0.1) |
| **RealVisXL V4 Inpainting** | ~6.5 GB | SDXL 1.0 | Photoreal alternative; [HuggingFace](https://huggingface.co/OzzyGT/RealVisXL_V4.0_inpainting) |
| **CyberRealistic XL v8.0-Inpainting** | 6.46 GB | SDXL 1.0 | Different base from the local CyberRealistic Pony; generation-license fee shown on Civitai, so treat as a fallback only. |
| **Hyper3D Inpainting (SDXL/Pony)** | 6.46 GB | SDXL 1.0 Inpainting | Needs its own ComfyUI workflow; [Civitai](https://civitai.com/models/1691927/hyper3d-inpainting-sdxl-or-pony) |

Existing checkpoints with no inpaint version found: Prefect Pony XL, animeArtDiffusionXL.

## Process followed

1. Ran the four-pass local Juggernaut X baseline; it was rejected.
2. Downloaded **Juggernaut XL Inpainting XI (6.46 GB)** through its HuggingFace mirror.
3. Tested one-pass and four-pass XI extensions; one-pass was usable, four-pass drifted.
4. Ran the approved 25-generation stepped matrix; chose `two95-s271828`.
5. Settings: two 350px passes, feather 60, grow 24, 32 steps, DPM++ 2M SDE/Karras, CFG 4.5, denoise 0.95; the book is composited back after every pass.

License notes: Juggernaut/Pony/SDXL inpaint models are OpenRAIL-family (commercial use with use-based restrictions). FLUX.1 Fill is non-commercial, so it remains a fallback only.


## Juggernaut XI test result

- **One pass (350/350), 32 steps, CFG 4.5, denoise 0.95:** book preserved, no second book, watercolour surround, desk continuation, candle glow. Usable. The top is a darker abstract wash rather than a literal shelf.
- **Four passes (175 x 4):** worse — the top became a green/mottled background and yellow blobs appeared; rejected.
- The FLUX.3 single-pass extension is cleaner and more literal; the XI two-pass options are more scenic. The selection favoured the more complete vertical scene.

Decision: use `two95-s271828` — two-pass Juggernaut XI, top 350px shelf prompt + bottom 350px desk prompt, seed 271828, denoise 0.95. It was the best balance of shelf, book, papers, and ink cup in the 25-generation round. The FLUX.3 extension remains a fallback asset.


## Round 2 — 25-generation stepped extend matrix

All 25 approved generations ran on Juggernaut XL Inpainting XI. The matrix covered:
- 5 one-pass seed variations.
- 5 two-pass side-specific (top shelf prompt, bottom desk prompt), denoise 0.95.
- 2 two-pass side-specific, denoise 0.85.
- 1 three-pass top-heavy.
- 1 three-pass bottom-heavy.

Best candidates:
- `two95-s141421` — shelf + large candle cup, book, papers; the most complete vertical scene.
- `two95-s271828` — shelf + framed panel, book, ink cup; calmer but the white frame at top is odd.
- `two85-s271828` — shelf, book, leather object at bottom; clean but sparse.

Rejected: the three-pass variants drifted into mottled backgrounds/artifacts; the one-pass top remains a dark abstract wash. `two95-s271828` was chosen for the final share; FLUX.3 remains the fallback.

## Share provenance

- The approved run `two95-s271828` corresponds to candidate `book-cover-extend-xi-r2-b.png`, which is the source for the integrated `public/img/year-in-review/book-cover-share.webp`.
