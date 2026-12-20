# Preflight design system

A white, precise, editorial interface for a tool that inspects photos. It should feel like a
camera viewfinder laid over a fashion catalog: thin lines, numbers in mono, one red for problems.

## Principles

1. **The verdict is never colour alone.** READY, FIX and BLOCKED always carry a word and an icon.
2. **Numbers over adjectives.** Every FIX says what was measured and the limit ("Blur 5 var(∇²) · limit 60").
3. **Honest labels.** Replay vs Live, "AI-generated preview", "Synthetic demo garment" are visible, not tooltips.
4. **Motion explains, then gets out of the way.** No scroll hijacking, no custom cursor; everything
   respects `prefers-reduced-motion`.
5. **Mobile is designed, not squeezed.** One column, the detail panel becomes a bottom sheet, no
   horizontal scroll at 390 px.

## Tokens

| Token | Value | Use |
|---|---|---|
| `--bg` | `#FFFFFF` | Page |
| `--ink` | `#0B0B0B` | Text, READY, primary button |
| `--ink-2` | `#5C5C5C` | Secondary text, captions (6.7:1 on white, AA) |
| `--line` | `#E6E6E6` | 1 px rules, card borders, grid |
| `--panel` | `#F5F5F5` | Product tiles, inputs, code cells |
| `--accent` | `#E5321B` | FIX and BLOCKED, slider handle, crosshair, focus ring. 4.37:1 against white, so it is used for icons, borders, fills and large text, never for small body text |
| `--dark` | `#111111` | Stats block, detail-panel action button |
| Hero aura | `--aura-rgb: 46 72 138` (navy) | Halo rings, bloom, light sweep, floor shadow, 3D rim light and the 16 px cells near the pointer |

No cream, beige, off-white or gradients. No purple. Shadows: none, except a 1 px line.
Radius: 0 everywhere; 2 px only on chips and inputs.

## Type

All fonts through `next/font/google`, which downloads them at build time and serves them from our
own origin (no request to Google at runtime).

| Role | Font | Size / line | Weight | Notes |
|---|---|---|---|---|
| Hero tagline | IBM Plex Mono | 15 / 22 uppercase (mobile 13 / 20) | 500 | two lines, decoded on load; the real `<h1>` is visually hidden |
| Display words (section titles) | Instrument Serif italic | clamp(72px, 13vw, 160px) / 0.9 | 400 | letter-spacing −2% |
| H2 | Inter Tight | 44 / 48 (mobile 32 / 36) | 500 | letter-spacing −1.5% |
| H3 / card title | Inter Tight | 12 / 16, uppercase | 600 | letter-spacing 0.04em (A.P.C. product label) |
| Body / UI | Inter Tight | 15 / 22 (14 / 20 small) | 400–500 | |
| Nav | IBM Plex Mono | 12 / 16 uppercase (11 px under 560 px) | 400 | letter-spacing 0.06em |
| HUD, numbers, error codes | IBM Plex Mono | 11 / 14 uppercase; 13 / 18 in tables | 400–500 | tabular numbers |

## Layout

- 12-column grid, 24 px gutters, page padding 24 px (mobile 16 px), max width 1440 px.
- Header 56 px, static (no sticky blur; A.P.C.).
- Hairlines (`1px solid var(--line)`) separate everything; no card shadows.
- Hero: one large garment centred on a fine 16 px grid with no frame around it. Photo facts sit in
  bracketed mono blocks left and right; the tagline and one black button sit under the garment;
  two bordered cells in the bottom corners carry the verdict and the "Check your photos" link.
  Below 1000 px everything stacks: garment, facts in two columns, tagline, button, cells.
- Landing sections (light take on a dark tech-fashion layout): hero garment turns slowly in 3D and tilts
  toward the pointer, over a dial of rings and a layered navy aura (bloom, ring, slow light sweep), with a navy-tinted floor shadow; (01) one photo beside
  its ten checks as bordered rows; (02) catalog as bordered cards with number, score, verdict and Clothsy
  code tags, black Inspect bar on hover; (03) how it works as three tilted layers that pull apart; (04)
  proof slider; (05) Clothsy codes as tiles; (06) business model: three plan cells, a go-to-market path and a For stores / For Clothsy toggle, framed as a proposed plan; (07) FAQ grid beside a garment. Section titles are large mono
  uppercase. The page shares the 16 px grid, fainter below the hero.
- Hero 3D garment: public/demo/garment-01.glb, built headless in Blender (bpy 5.3) by
  scripts/garment3d.py from the front photo. The outline is traced from the photo and the body is padded
  out from it; the back reuses the photo as seen from behind, because no back photo exists. Drawn with
  three.js; drag sideways, arrow keys or double-click to face front; gentle sway when idle (off for
  reduced motion). The flat photo stays underneath until the model loads, and stays if WebGL is missing.
- Intro: the viewfinder counts real image loading, then grows into the hero garment's exact box while the
  white cover gives way to the grid; the nav, HUD blocks and buttons then come in one after another.
- Interactions: the catalog is one sideways row (swipe on touch, drag or sideways scroll with a mouse,
  arrow buttons and arrow keys, snap points, progress line) with All / Ready / Fix / Blocked filter chips;
  cards and code tiles tilt a few degrees toward the mouse with a faint red spot under it; pointing at a
  check moves the crosshair on its photo and shows the reason; code tiles open to show cause and fix;
  the layer stack lights up per step; footer wordmark letters lift on hover. Touch and reduced motion
  keep everything flat and still.
- Footer: brand line, three link columns, a "check a photo now" URL field that opens /check with it,
  a full-width PREFLIGHT wordmark, then copyright, Clothsy credit, the AI-generated note and back to top.
- `/check`: catalog grid 4 columns ≥ 1200 px, 3 at ≥ 900, 2 below; detail panel 420 px on the right
  (Kaleta), a bottom sheet under 900 px.

## Components

- **Verdict chip**: mono 11 px uppercase, 2 px radius, 20 px tall.
  READY = ink outline, ink text, ✓. FIX = accent outline, accent `!` icon, ink text.
  BLOCKED = accent fill, ink text, ⊘ icon (ink on accent is 4.5:1, AA). Text stays readable at 11 px.
- **Product card** (Halden + Artefakt): index `01` top-left (mono, ink-2), chip top-right, image on
  panel grey, uppercase title, one-line top reason in mono. Hover/focus: a full-width action bar
  slides up from the bottom ("Inspect →"); the card border turns ink.
- **Crosshair** (Saltbox): two 1 px accent lines across the image meeting at the problem point, a
  10 px ring, and a small callout with the check name and value.
- **Detail panel** (Kaleta): product name, verdict, score; list of checks as rows (status icon, label,
  value, limit, Clothsy code); actions at the bottom: Auto-fix, Download, Prove it (black button).
- **Proof slider** (Saltbox): 1 px white divider, 40 px accent circle handle with `‹ ›`, corner
  labels "Original" / "Try-on", latency badge in mono. Keyboard: ←/→ 5 %, Shift 20 %, Home/End.
- **Data table** (Kaleta): label left, value right, 1 px rules, row hover inverts on the dark block.
- **FAQ** (Saltbox): rows with `+` that turns into `–`, the answer under it.
- **Mode label**: always visible on proof results: "Replay: recorded try-ons" (ink outline) or
  "Live: uses Clothsy credits" (accent outline). Never both on one result.

## Motion (PRD 5E)

| Motion | Spec |
|---|---|
| Entrance | opacity 0→1 and translateY 12 px→0, 500 ms, `cubic-bezier(0.2,0.7,0.2,1)`, 40 ms stagger |
| HUD decode | characters from `A-Z0-9#%*` settle left to right over 600 ms (Artefakt) |
| Hero cell glow | 16 px cells within 4 cells of the mouse fill at 7 % ink and fade over 600 ms, nearer cells last longer; mouse only |
| Hero garment | floats 14 px up and down over 6 s; `mix-blend-mode: multiply` lets the white photo background disappear into the grid |
| Card scan | 900 ms sweep line top→bottom, then the crosshair lands on the problem point, chip flips in 200 ms |
| Loader | viewfinder corners around a small image, counter 0→100 %, then the corners expand to the hero frame (Halden) |
| Ordinary transitions | ≤ 200 ms for hover, ≤ 750 ms for anything else (A.P.C. upper bound) |

`prefers-reduced-motion: reduce` turns off decode, sweep, the hero cell glow and garment float, loader expansion and entrance offsets;
content appears in its final state.

## Images

Product photos and the try-on model are **AI-generated** (no real products, no real people), built into
the catalog by `scripts/build-demo-catalog.mjs` from source images kept outside the repo. Cards carry an
"AI-generated" tag, the footer says so, and try-on results are labelled "AI-generated preview". The
problem photos carry real defects: a real WebP file, a real 5.6 MB PNG, real blur, clutter, dim light,
crop and a second garment, so the checks are not staged.

## Don'ts

SaaS template patterns (gradient hero, feature-icon grid with rounded cards, testimonial carousel),
emoji, glassmorphism, drop shadows, scroll-jacking, custom cursors, colour-only status, fake numbers.
