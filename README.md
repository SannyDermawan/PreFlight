<div align="center">
  <h1>
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/readme/logo-dark.png">
      <img alt="Preflight" src="docs/readme/logo-light.png" width="420">
    </picture>
  </h1>
  <p><strong>Know which product photos will fail try-on, before your shoppers do.</strong></p>
  <p>Preflight checks a store's product photos against the Clothsy AI try-on API's own rules and against photo quality, in the browser, for free. Each photo gets READY, FIX or BLOCKED, a 0–100 score and a reason with a number. Auto-fix repairs what it honestly can, and a real Clothsy try-on proves the result and shows how long it took.</p>
  <p>
    <a href="https://preflight-bice-seven.vercel.app"><strong>Live app</strong></a>
    &nbsp;|&nbsp;
    <a href="https://www.youtube.com/watch?v=vCSOrnoYRYo"><strong>Demo video</strong></a>
    &nbsp;|&nbsp;
    <a href="#try-it-in-two-minutes"><strong>Try it</strong></a>
    &nbsp;|&nbsp;
    <a href="#how-it-works"><strong>How it works</strong></a>
    &nbsp;|&nbsp;
    <a href="#how-preflight-uses-clothsy"><strong>Clothsy integration</strong></a>
    &nbsp;|&nbsp;
    <a href="lib/checks/thresholds.ts"><strong>Thresholds</strong></a>
    &nbsp;|&nbsp;
    <a href="#business-model-and-go-to-market"><strong>Business model</strong></a>
  </p>
  <p>
    <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white">
    <img alt="React 19" src="https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB">
    <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white">
    <img alt="Vitest 92 tests" src="https://img.shields.io/badge/Vitest_92_tests-6E9F18?style=for-the-badge&logo=vitest&logoColor=white">
    <img alt="three.js" src="https://img.shields.io/badge/three.js-000000?style=for-the-badge&logo=threedotjs&logoColor=white">
    <img alt="Clothsy try-on API" src="https://img.shields.io/badge/Clothsy-try--on_API-2E488A?style=for-the-badge">
    <img alt="Vercel" src="https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white">
    <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge"></a>
  </p>
</div>

<a href="https://www.youtube.com/watch?v=vCSOrnoYRYo"><img src="docs/readme/video-thumbnail.jpg" alt="Watch the 2:06 Preflight demo video on YouTube: a 3D striped top beside the words Preflight, Which photos will fail try-on? Know before shoppers do" width="100%"></a>

<p align="center"><a href="https://www.youtube.com/watch?v=vCSOrnoYRYo"><strong>▶ Watch the demo video (2:06)</strong></a>: the problem in 25 seconds, then the real app, including a live Clothsy try-on.</p>

<img src="docs/readme/landing.jpg" alt="Preflight landing page: a 3D striped top inside a dial, with the photo's format, size, sharpness and framing read out beside it" width="100%">

<img src="docs/readme/check-demo.gif" alt="Walkthrough of the check page: 16 demo photos are checked in the browser, item 08 opens with every check and its number, and Auto-fix shows what it can repair" width="100%">

| Live and free | Tested | Honest about what it knows |
|---|---|---|
| [The app](https://preflight-bice-seven.vercel.app) checks photos in the browser with no login, no key and no upload | 92 Vitest tests: format sniffing, size, every URL rule, auto-fix, the Live settings, and one test per demo photo that guards the verdict it should earn | API rules are checked exactly; photo quality is a heuristic, and the page and this README say which is which |

| Project | |
|---|---|
| Hackathon | HackTheFashion Global'26, Try-On Commerce track |
| Live app | https://preflight-bice-seven.vercel.app |
| Hosting | Vercel free tier, deployed from `main` |
| Clothsy API | Live on the deployed site. Tested on 21 Dec 2026: 5 real try-ons, all succeeded, in 16.9 to 37.6 s ([results](#live-test-21-december-2026)) |
| Replay try-ons | Items 01, 05 and 07 (auto-fixed, the re-run), replayed for free |
| Images | Every demo product photo and the try-on model are AI-generated: not a real store's photos and not a real person. Try-on results are AI-generated previews from Clothsy |
| Demo video | [https://www.youtube.com/watch?v=vCSOrnoYRYo](https://www.youtube.com/watch?v=vCSOrnoYRYo), 2:06. The first 25 seconds explain the problem; the rest is the real app, recorded from the production build, plus one Live try-on on the deployed site |
| License | [MIT](LICENSE) |

---

## The problem

A store that adds virtual try-on finds out a product photo doesn't work the moment a shopper taps "Try it on".

- **The API has rules, and catalogs break them.** Clothsy accepts JPEG or PNG up to 4 MB from a reachable HTTPS address. Catalogs are full of WebP files, 6 MB PNGs and image links that redirect.
- **Bad photos fail quietly.** A flat-lay on a messy bed, a blurred shot, a sleeve cut off by the frame or two garments in one photo can come back rejected or look wrong on the model.
- **Every failure costs something.** A wasted credit, a broken button in front of a shopper, or a shopper who leaves.
- **Nobody tells the store why.** An error code says that a photo failed, not which number or which part of the photo caused it.

## The solution

| Problem | How Preflight handles it |
|---|---|
| Files the API won't accept | Format is read from the file's bytes, not its name, and size is checked against the 4 MB limit, before any credit is spent |
| Links the API can't fetch | URL mode fetches the address once on the server the way Clothsy would: HTTPS, default port, public address, HTTP 200, no redirect, 12 s |
| Photos that may be rejected | Resolution, sharpness, exposure, plain background, framing, cropping, one item and the product title, each with its measured number |
| Not knowing why | Every result names the number, the limit and the place on the photo, and the Clothsy error code where one applies |
| Fixing it | Auto-fix converts to JPEG, resizes, compresses under 4 MB, lifts a dim photo (lightness only, with a capped correction for a lamp tint, so colours stay put) and suggests a better title. Blur, clutter and crops get a reshoot instruction instead |
| Proving it | A real Clothsy try-on puts the photo on a model and measures how long it took |
| Seeing the whole catalog | `/report` sums up the catalog score and the top reasons, and exports CSV or JSON |

## Why Preflight

- **Before the credit, not after.** Every check runs before a single try-on is spent.
- **Numbers over adjectives.** "36% of left edge" and "5.6 MB" instead of "bad photo".
- **Honest about its limits.** Exact checks and heuristics are labelled as such, every threshold is in [`lib/checks/thresholds.ts`](lib/checks/thresholds.ts), and auto-fix never invents pixels.
- **Private by default.** Uploaded photos are checked in the browser and stay there.
- **No barrier for a store or a judge.** No login, no key and no account to start.

## Built during the hackathon

Preflight was built from scratch for HackTheFashion Global'26, starting 18 December 2026. The full history is in this repo. The idea of measuring try-on readiness instead of only generating try-ons follows earlier try-on hackathon projects, CASTING and ShadeSpan (see [Credits](#credits)).

---

## Try it in two minutes

1. Open [the live app](https://preflight-bice-seven.vercel.app). The hero reads out the facts of a demo photo. Drag the 3D top to turn it.
2. Click **Run Preflight on the demo catalog**. All 16 demo photos are checked in your browser.
3. Click a **FIX** card, for example 08. The panel lists every check with its measured value, the red cross marks where the problem is, and **Auto-fix** shows what it can repair and what needs a reshoot.
4. Open **Your photos** and drop in your own product photo, or paste an image URL. No login, no key.
5. Open **/report** for the catalog score, the top reasons and the CSV or JSON export.

**Replay** shows recorded Clothsy try-ons for free: open item 01, 05 or 07. **Live** sends a photo to Clothsy for real. It spends a credit, so it needs a consent tick, allows 3 try-ons per visitor every 10 minutes, and pauses before the credits run low, pointing you to Replay instead.

## How it works

```mermaid
flowchart LR
  P[Product photo or URL] --> A[API rules: format, size, URL]
  A -->|fails| B[BLOCKED + Clothsy error code]
  A -->|passes| Q[Photo quality: resolution, sharpness, exposure, background, framing, crop, items, title]
  Q --> V[READY or FIX + score 0-100]
  V -->|FIX| F[Auto-fix or reshoot instruction]
  F --> A
  V -->|READY| T[Clothsy try-on: Replay or Live]
  T --> L[Result + latency]
```

### The checks

| Check | Kind | What it measures | Clothsy error it names |
|---|---|---|---|
| Format | Exact | Magic bytes: JPEG or PNG | `UNSUPPORTED_IMAGE` |
| Size | Exact | File size against 4 MB | `IMAGE_TOO_LARGE` |
| Image URL | Exact | HTTPS, default port, public address | `INVALID_IMAGE_URL` |
| Download | Exact | HTTP 200, no redirect, within 12 s | `IMAGE_DOWNLOAD_FAILED` |
| Resolution | Heuristic | Short side in pixels | — |
| Sharpness | Heuristic | Laplacian texture score and the width of the garment's outline | — |
| Exposure | Heuristic | Brightness percentiles and clipped highlights | — |
| Background | Heuristic | How flat the border ring of the photo is | — |
| Garment in frame | Heuristic | Share of the frame the garment fills | — |
| Not cropped | Heuristic | How much of the garment touches each edge | — |
| One item | Heuristic | A second large shape or a second colour cluster | `GARMENT_REJECTED` |
| Product title | Heuristic | Length, and whether it names the garment instead of a SKU | — |

The quality checks without a code raise the risk of a rejected or poor try-on, but Clothsy's docs don't tie them to one error, so Preflight doesn't name one.

## How Preflight uses Clothsy

> **Status:** built with the `clothsy-ai` SDK and checked against the live API on 21 Dec 2026: the key, `GET /account`, image upload, `POST /tryons` and polling all worked on the deployed site. The error codes in the table below still come from Clothsy's documentation; the test didn't send a BLOCKED photo, to save credits.

| Where | Clothsy API | What for |
|---|---|---|
| Format and size checks | The documented image rules: JPEG or PNG, max 4 MB | Exact checks, read from the file's bytes, before any credit is spent |
| URL mode (`/api/check-url`) | The URL rules: HTTPS, default port, public address, HTTP 200, no redirect, 12 s | Fetches the image once, the way Clothsy will |
| Each failed check | The documented error codes (`UNSUPPORTED_IMAGE`, `IMAGE_TOO_LARGE`, `INVALID_IMAGE_URL`, `IMAGE_DOWNLOAD_FAILED`, `GARMENT_REJECTED`) | Names the error a photo would most likely cause |
| Live try-on (`/api/tryon`) | `POST /images`, `POST /tryons` with consent and an Idempotency-Key, `GET /tryons/{id}` | Proves the photo on the AI-generated demo model and measures latency |
| Credit guard (`/api/credits`) | `GET /account` | Stops Live before credits drop below a reserve |
| Replay (`public/demo/tryons/`) | Same calls as Live | Recorded try-ons, so judges can see them without spending credits. `scripts/capture-demo.ts` can record more from a machine with the key |

### Live test, 21 December 2026

Try-ons run from the live site's **Live** button on the AI-generated demo model, one credit each. The credit balance went from 100 to 95: three first runs, a re-run of item 07 after the auto-fix change below, and one run recorded for the demo video.

| Item | Photo sent | Preflight verdict | Clothsy result | Latency | Try-on id |
|---|---|---|---|---|---|
| 01 Navy breton striped top | Original | READY 100/100 | Success | 32.2 s | `158e602f-860f-4aaa-b363-10a3f6343068` |
| 05 Red floral midi dress | Original | READY 100/100 | Success | 16.9 s | `ddd3f725-e1e9-45ba-8c5b-cc687e93f11b` |
| 07 Grey knit sweater | Auto-fixed, first version (per-channel brightening) | FIX 78/100 | Success | 29.5 s | `b88f014f-8a40-4caf-8651-9d351da600d0` |
| 07 Grey knit sweater, re-run | Auto-fixed, new version (lightness only, lamp tint reduced) | FIX 78/100 | Success | 18.4 s | `08962844-737b-497e-81ec-b502bdb26dd8` |
| 07 Grey knit sweater, demo video | Auto-fixed, new version | FIX 78/100 | Success | 37.6 s | `8fb41804-28c9-42bb-b6c2-22f51127cd9f` |

Latency is measured in the browser from the request that uploads the photo and starts the try-on to the poll that returns the result; polls run every 2.5 s. Five samples (16.9, 18.4, 29.5, 32.2 and 37.6 s) are a first look, not a benchmark. The same photo took 18.4 s once and 37.6 s the next time, so latency varies a lot from run to run.

What the results showed, from looking at them:

- **05** matches the dress closely: print, colour, neckline, puff sleeves and length.
- **01** kept the stripes and colours, but the long sleeves came out at three-quarter length.
- **07** first came out sage green rather than grey. Measuring the photo showed why: the dark original already carries a warm, yellow-green lamp tint (saturation 0.13), and brightening it made that tint visible. We changed auto-fix to raise lightness only and to pull a dark photo's average colour halfway toward neutral, capped at 10% per channel. The fixed photo's sweater went from saturation 0.11 to 0.04, and the re-run came back much greyer: saturation 0.13 before, 0.05 after, measured on the chest of each result. It still has a faint green-grey tint, so it is better, not perfect. Both runs show that Clothsy keeps the colour it is given, which is why the input photo matters. The fixed photo still scores FIX, because the bed behind it is not a plain background.
- **07, demo-video run:** the same fixed photo came out light grey again, and took 37.6 s.

<img src="docs/readme/sweater-fix-before-after.jpg" alt="Two try-ons of the same grey sweater: on the left, after the first auto-fix, it is sage green; on the right, after the new auto-fix, it is a light grey with a faint green tint" width="100%">

## What's exact and what's a heuristic

- **Exact:** format (magic bytes, not the file name), the 4 MB limit, and every URL rule. A photo that fails these breaks Clothsy's documented rules.
- **Heuristic:** resolution, sharpness, exposure, plain background, framing, cropping, one item and the product title. These aim to lower the chance of `IMAGE_REJECTED` or `GARMENT_REJECTED`; they can't rule it out. The thresholds in [`lib/checks/thresholds.ts`](lib/checks/thresholds.ts) were picked and tuned by hand on our 16 demo photos and a set of code-drawn test images. They are not a measured accuracy figure.
- **Known trade-off:** a bright white garment and an overexposed photo look alike to the exposure check, so the washed-out limit is set high and a slightly washed-out photo can pass.
- **Two items** is flagged as a warning, not a failure, because a colour-blocked garment looks the same to the check. The panel says so.

---

## Architecture

```
┌───────────────────────────────────────────┐
│ Browser                                   │
│  Landing, /check, /report (Next.js 16)    │
│  Check engine: lib/checks on a canvas     │
│  Auto-fix: lib/client/autofix             │
│  Hero 3D garment: three.js                │
└──────────────┬────────────────────────────┘
               │ only for URL mode and try-ons
               ▼
┌───────────────────────────────────────────┐        ┌──────────────────────────┐
│ Vercel server routes                      │        │ Clothsy try-on API       │
│  /api/check-url  fetch once, check rules  │        │  /images  /tryons        │
│  /api/tryon      consent, limits, floor ──┼──────▶ │  /tryons/{id}  /account  │
│  /api/tryon/[id] poll the result          │  key   │  (tested 21 Dec 2026)    │
│  /api/credits    credit reserve           │ server └──────────────────────────┘
└───────────────────────────────────────────┘  only
```

No database, no login and no paid AI services. The demo catalog and any recorded try-ons are static files in `public/demo/`.

## Privacy and security

- **Your photos stay in your browser.** Uploaded photos are decoded and checked on a canvas and are not sent to our server.
- **URL mode fetches once.** The server downloads the address once, refuses private addresses, follows no redirect, and sends the file back to your browser.
- **The Clothsy key never reaches the browser.** It lives only in server environment variables.
- **Live try-on is guarded without a passcode.** A consent tick, a fresh Idempotency-Key per click, a limit of 3 starts per visitor per 10 minutes, a total cap per server instance, and a credit floor: once the balance reaches it, Live pauses and the page points to Replay.
- **Rate limits on every server route.** URL checks and credit reads 20 a minute per visitor, result polling 30 a minute.
- **AI-generated images only.** Every demo photo and the try-on model are AI-generated, so the demo shows no real person and borrows no one's product shots.

---

## Running locally

Requires Node.js 22 or later.

```bash
npm install
npm run dev     # http://localhost:3000, no .env needed
```

Live try-on is optional. To turn it on, set these in `.env.local` (never committed) or in your Vercel project, then redeploy:

| Variable | Meaning |
|---|---|
| `CLOTHSY_API_KEY` | Your Clothsy key. Live turns on when it is set |
| `LIVE_TRYON_CAP` | Max Live try-ons per server instance (default 0, so Live stays off until you set it) |
| `LIVE_CREDIT_FLOOR` | Live stops when credits fall to this (default 30) |

Record Replay try-ons (a dry run by default; `--yes` spends credits):

```bash
npm run capture -- 01 05 07:fixed               # shows the plan and your balance
npm run capture -- --yes --max 3 01 05 07:fixed # runs it, writes public/demo/tryons/
```

### Tests

| Suite | Command | Result |
|---|---|---|
| Check engine: format sniffing, size, URL rules, verdicts, titles, exposure edge cases | `npm test` | 51 passed |
| Demo catalog: one test per demo photo guarding its expected verdict | `npm test` | 16 passed |
| Auto-fix plan and exposure correction, including hue kept and colour cast reduced | `npm test` | 12 passed |
| URL inspector: HTTPS, port, private addresses, redirects, status, timeout | `npm test` | 8 passed |
| Live settings: on with the key alone, cap and credit floor | `npm test` | 5 passed |
| Type check, lint and production build | `npx tsc --noEmit`, `npm run lint`, `npm run build` | clean |

All 92 run with `npm test` (Vitest). There are no automated browser tests yet; the pages were checked by hand and with scripted screenshots at desktop and 390 px phone widths.

## Repository structure

```
├── app/
│   ├── page.tsx            Landing page
│   ├── check/              The checker: demo catalog and your photos
│   ├── report/             Catalog report with CSV and JSON export
│   └── api/                check-url, tryon, tryon/[id], credits
├── components/             Hero, 3D garment, catalog rail, detail panel, proof slider, business model, FAQ
├── lib/
│   ├── checks/             The check engine: format, quality, title, URL, verdict, thresholds
│   ├── client/             Canvas decoding, analysis and auto-fix in the browser
│   └── server/             URL inspector, Clothsy client, rate limits
├── public/demo/            AI-generated demo catalog, 3D garment, recorded try-ons
├── scripts/                Demo catalog builder, thumbnails, fixtures, try-on capture, Blender garment build
├── test/                   Vitest suites and fixture images
└── docs/                   Design and research notes, README images
```

---

## Demo photos

All 16 demo product photos and the try-on model are AI-generated. They are not real products or people. Nine were made to carry one problem each (a real WebP file, a real 5.6 MB PNG, a dim room, a cluttered bed, blur, a crop, two items, a tiny file, a SKU as the title), so the demo checks genuine defects. That also means the demo stats are a demo, not a benchmark. Try-on results are labelled "AI-generated preview".

The 3D garment in the hero (`public/demo/garment-01.glb`) was built headless in Blender by `scripts/garment3d.py` from demo photo 01. Its outline is traced from the photo, the body is padded out from it, and the folds are shaped procedurally. No photo of the back exists, so the back shows the same photo as seen from behind. Rebuild it with `pip install bpy pillow` and `python scripts/garment3d.py <photo> <out.glb> <texture.jpg>`.

## Limitations

- **A small live test.** Five real try-ons have run, all on photos Preflight sent through. Whether Clothsy rejects BLOCKED photos with the predicted error codes hasn't been tested yet.
- **Heuristics, not a trained model.** The photo-quality checks are hand-tuned thresholds on 16 demo photos and code-drawn images. There is no measured accuracy figure.
- **One photo at a time.** There is no product-feed or store import yet; photos are added by upload or URL.
- **Live try-on caps are per server instance.** The count lives in memory, so it resets when Vercel starts a new instance.
- **The 3D hero is a demo piece.** It is built from one front photo, so the back is not real.

## Roadmap

Done:

- The check engine with exact API rules and photo-quality heuristics, each with its number and place on the photo.
- Auto-fix for format, size, dimensions, exposure and titles, with reshoot instructions for the rest. Exposure changes lightness only, so hue and saturation stay put.
- URL mode that fetches an image once the way Clothsy will.
- The catalog report with CSV and JSON export.
- The Live and Replay try-on flows with consent, Idempotency-Key, rate limits, caps and a credit floor.
- The landing page with a 3D garment built in Blender.
- A first live test against the Clothsy API: 5 try-ons, three recorded for Replay, and an auto-fix colour fix found by one of them.
- A 2:06 [demo video](https://www.youtube.com/watch?v=vCSOrnoYRYo), made with Remotion and three.js, voiced with the open-source Chatterbox model, with music synthesised in code.

Next:

- Send a few BLOCKED and FIX photos to Clothsy to see which predicted errors it confirms.
- Check a whole catalog from a product feed instead of one photo at a time.
- Use recorded try-on outcomes to tune the heuristic thresholds against real results.

## Business model and go-to-market

This is a proposed plan. Preflight hasn't launched, has no paying stores and has no prices set.

<img src="docs/readme/business-model.jpg" alt="The business model section of the landing page: three plans, a go-to-market path and a toggle for who it helps" width="100%">

- **Check (free):** every Clothsy rule and photo-quality check, auto-fix and the catalog report. It runs in the browser and spends no try-on credits, so it costs very little to serve.
- **Prove (paid, proposed):** real Clothsy try-ons on a sample of a store's catalog, with latency measured, as a report the store can share before launch.
- **Bundle (licensed, proposed):** Clothsy offers the check as a step in its own store onboarding.

Go-to-market starts inside Clothsy's own channel: stores adding Clothsy try-on to Shopify, WooCommerce or a custom site check their photos first, for free. The report shows which photos are READY before any shopper sees a try-on. As new products are added they get checked too, and stores with large or changing catalogs move to Prove. For Clothsy, the hoped-for gain is that more new stores get through onboarding and fewer rejected requests reach the try-on API.

## Credits

The "measure, don't just generate" idea follows earlier try-on hackathon projects CASTING and ShadeSpan, which scored try-on output across skin tones. Preflight applies it one step earlier: to whether a product photo will work at all. Research notes: [docs/RESEARCH.md](docs/RESEARCH.md). Design notes: [docs/DESIGN.md](docs/DESIGN.md).

---

## License

[MIT](LICENSE). Built for HackTheFashion Global'26, Try-On Commerce track.
