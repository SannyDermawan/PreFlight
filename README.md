# Preflight

**Know which product photos will fail try-on, before your shoppers do.**

Preflight checks a store's product photos against the Clothsy AI try-on API's own rules and against
photo quality, in the browser, for free. Each photo gets READY, FIX or BLOCKED, a 0–100 score and a
reason with a number ("36% of left edge", "5.6 MB"). Auto-fix repairs what it honestly can. A real
Clothsy try-on then proves the result and shows how long it took.

Built for HackTheFashion Global'26, Try-On Commerce track.

Live: https://preflight-bice-seven.vercel.app

## For judges

1. Open the live site. The hero checks a demo photo as you watch. Click **Run Preflight on the demo
   catalog** to check all 16 demo photos in your browser.
2. Click a **FIX** card, for example 08. The panel lists every check with its measured value, the red
   cross marks where the problem is, and **Auto-fix** shows what it can repair and what needs a
   reshoot.
3. Open **Your photos** and drop in your own product photo, or paste an image URL. No login, no key.
   **/report** sums everything up and exports CSV or JSON.

**Replay** shows recorded Clothsy try-ons for free. **Live** sends a photo to Clothsy for real; it
spends a credit, so it needs the demo passcode and a consent tick.

## How Preflight uses Clothsy

| Where | Clothsy API | What for |
|---|---|---|
| Format and size checks | The documented image rules: JPEG or PNG, max 4 MB | Exact checks, read from the file's bytes, before any credit is spent |
| URL mode (`/api/check-url`) | The URL rules: HTTPS, default port, public address, HTTP 200, no redirect, 12 s | Fetches the image once, the way Clothsy will |
| Each failed check | The documented error codes (`UNSUPPORTED_IMAGE`, `IMAGE_TOO_LARGE`, `IMAGE_REJECTED`, `GARMENT_REJECTED`, …) | Names the error a photo would most likely cause |
| Live try-on (`/api/tryon`) | `POST /images`, `POST /tryons` with consent and an Idempotency-Key, `GET /tryons/{id}` | Proves the photo on the AI-generated demo model and measures latency |
| Credit guard (`/api/credits`) | `GET /account` | Stops Live before credits drop below a reserve |
| Replay (`scripts/capture-demo.ts`) | Same calls as Live | Records try-ons once, so judges can see them without spending credits |

The API key stays on the server. The browser never sees it.

## What's exact and what's a heuristic

- **Exact:** format (magic bytes, not the file name), the 4 MB limit, and every URL rule. A photo
  that fails these will be rejected by Clothsy.
- **Heuristic:** resolution, sharpness, exposure, plain background, framing, cropping, one item and
  the product title. These lower the chance of `IMAGE_REJECTED` or `GARMENT_REJECTED`; they can't
  rule it out. The thresholds in `lib/checks/thresholds.ts` were picked and tuned by hand on our 16
  demo photos and a set of code-drawn test images. They are not a measured accuracy figure.
- **Known trade-off:** a bright white garment and an overexposed photo look alike to the exposure
  check, so the washed-out limit is set high and a slightly washed-out photo can pass.
- **Two items** is flagged as a warning, not a failure, because a colour-blocked garment looks the
  same to the check. The panel says so.

## Business model and go-to-market

This is a proposed plan. Preflight hasn't launched, has no paying stores and has no prices set.

- **Check (free):** every Clothsy rule and photo-quality check, auto-fix and the catalog report. It
  runs in the browser and spends no try-on credits, so it costs very little to serve.
- **Prove (paid, proposed):** real Clothsy try-ons on a sample of a store's catalog, with latency
  measured, as a report the store can share before launch.
- **Bundle (licensed, proposed):** Clothsy offers the check as a step in its own store onboarding.

Go-to-market starts inside Clothsy's own channel: stores adding Clothsy try-on to Shopify,
WooCommerce or a custom site check their photos first, for free. The report shows which photos are
READY before any shopper sees a try-on. As new products are added they get checked too, and stores
with large or changing catalogs move to Prove. For Clothsy, the hoped-for gain is that more new
stores get through onboarding and fewer rejected requests reach the try-on API.

## Demo photos

All 16 demo product photos and the try-on model are AI-generated. They are not real products or
people. Nine were made to carry one problem each (a real WebP file, a real 5.6 MB PNG, a dim room, a
cluttered bed, blur, a crop, two items, a tiny file, a SKU as the title), so the demo checks genuine
defects. That also means the demo stats are a demo, not a benchmark. Try-on results are labelled
"AI-generated preview".

The 3D garment in the hero (`public/demo/garment-01.glb`) was built headless in Blender by
`scripts/garment3d.py` from demo photo 01. Its outline is traced from the photo and the body is padded
out from it. No photo of the back exists, so the back shows the same photo as seen from behind.
Rebuild it with `pip install bpy pillow` and `python scripts/garment3d.py <photo> <out.glb> <texture.jpg>`.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000, no .env needed
npm test        # engine, demo catalog, auto-fix and URL inspector tests
```

Live try-on is optional. To turn it on, set these in `.env.local` (never committed) or in your
Vercel project, then redeploy:

| Variable | Meaning |
|---|---|
| `CLOTHSY_API_KEY` | Your Clothsy key |
| `DEMO_PASSCODE` | Passcode a visitor must type to run Live |
| `LIVE_TRYON_CAP` | Max Live try-ons per server instance (default 0, so Live stays off until you set it) |
| `LIVE_CREDIT_FLOOR` | Live stops when credits fall to this (default 30) |

Record Replay try-ons (a dry run by default; `--yes` spends credits):

```bash
npm run capture -- 01 05 07:fixed               # shows the plan and your balance
npm run capture -- --yes --max 3 01 05 07:fixed # runs it, writes public/demo/tryons/
```

## Stack

Next.js (App Router) and TypeScript on Vercel's free tier. All checks run in the browser on a canvas.
Server routes exist only for URL mode and the Clothsy proxy. No database, no login, no paid AI
services. Research notes: [docs/RESEARCH.md](docs/RESEARCH.md). Design: [docs/DESIGN.md](docs/DESIGN.md).

## Credits

The "measure, don't just generate" idea follows earlier try-on hackathon projects CASTING and
ShadeSpan, which scored try-on output across skin tones. Preflight applies it one step earlier: to
whether a product photo will work at all.

## License

MIT
