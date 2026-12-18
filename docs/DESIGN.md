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
| `--grid-hover` | `#F2F2F2` | Hero grid cell under the pointer (PRD 5E) |

No cream, beige, off-white or gradients. No purple. Shadows: none, except a 1 px line.
Radius: 0 everywhere; 2 px only on chips and inputs.

## Type

All fonts through `next/font/google`, which downloads them at build time and serves them from our
own origin (no request to Google at runtime).

| Role | Font | Size / line | Weight | Notes |
|---|---|---|---|---|
| Hero words ("Photo", "Fit") | Instrument Serif italic | clamp(72px, 13vw, 160px) / 0.9 | 400 | letter-spacing −2% |
| H2 | Inter Tight | 44 / 48 (mobile 32 / 36) | 500 | letter-spacing −1.5% |
| H3 / card title | Inter Tight | 12 / 16, uppercase | 600 | letter-spacing 0.04em (A.P.C. product label) |
| Body / UI | Inter Tight | 15 / 22 (14 / 20 small) | 400–500 | |
| Nav | Inter Tight | 15 / 20, lowercase | 500 | A.P.C. |
| HUD, numbers, error codes | IBM Plex Mono | 11 / 14 uppercase; 13 / 18 in tables | 400–500 | tabular numbers |

## Layout

- 12-column grid, 24 px gutters, page padding 24 px (mobile 16 px), max width 1440 px.
- Header 56 px, static (no sticky blur; A.P.C.).
- Hairlines (`1px solid var(--line)`) separate everything; no card shadows.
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
| Grid cell under pointer | fill `#F2F2F2` + 1 px ink border, fades out over 400 ms |
| Card scan | 900 ms sweep line top→bottom, then the crosshair lands on the problem point, chip flips in 200 ms |
| Loader | viewfinder corners around a small image, counter 0→100 %, then the corners expand to the hero frame (Halden) |
| Ordinary transitions | ≤ 200 ms for hover, ≤ 750 ms for anything else (A.P.C. upper bound) |

`prefers-reduced-motion: reduce` turns off decode, sweep, loader expansion and entrance offsets;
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
