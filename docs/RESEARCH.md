# Research notes

Checked on 18 Dec 2026. Sources are the official hackathon pages on Devpost, the official Clothsy AI API docs, and the `clothsy-ai` package on npm. Where two official pages disagree, both values are listed with the one we build against.

Order of authority used in this project: hackathon Rules, then official Clothsy docs, then our own spec.

## 1. HackTheFashion Global'26

| Topic | What the pages say | What we use |
|---|---|---|
| Deadline | Overview: 1 Jan 2027, 03:30 IST (= 31 Dec 2026, 22:00 UTC). Rules: 31 Dec 2026, 23:45 UTC. | The earlier one: **31 Dec 2026, 22:00 UTC**. Target submit 30 Dec. |
| Judging | Rules: 1–8 Jan 2027, winners around 31 Jan 2027. | — |
| Eligibility | Overview lists "Students only" next to "above the age of majority". Rules: individuals over the age of majority, teams and organizations; no student requirement. | Rules prevail on conflict. |
| What to build | A working web or mobile app that integrates the Clothsy AI try-on API; "not a thin wrapper around one API call"; a complete experience a first-time user understands in seconds. | — |
| New work | Newly created or significantly updated after 8 Dec 2026. | Repo started 18 Dec 2026. |
| Stage 1 | Pass/fail: fits the theme and uses the Clothsy try-on API. | — |
| Stage 2 | Four equally weighted criteria: Technological Implementation, Design, Potential Impact, Quality of the Idea. Ties go to the first criterion. | — |
| Overview criterion | "Tryon result: the latency and accuracy of tryon". | We measure latency and show results side by side. |
| Judges | Overview: Aaditya Singhal, Founder & CEO, ClothsyAI. Rules: chosen by the Sponsor. | — |
| Prizes | Overview: $2,500 / $2,000 / $500. Rules: $5,000 / $3,000 / $2,000. | Rules prevail. Not relevant to the build. |
| Submission | Repo URL (public with a license, or private and shared), English description with features, track and value, screenshots, public 1–3 min video, testing access, one representative. | MIT, public repo, video under 3 min. |
| Video | Explain how the Clothsy API was used, show the project running on its device, YouTube or Vimeo, no unlicensed trademarks or copyrighted music. Judges may not watch past 3 minutes. | 2:30 target; the final video is 2:06: https://www.youtube.com/watch?v=vCSOrnoYRYo |
| Testing access | Free to use for sponsor and judges until judging ends. Judges may judge from description, images and video alone. | Replay mode needs no key. |
| People and images | Consent from every person shown, no minors, nothing deceptive, explicit or hateful. | Demo photos and the model are AI-generated, labelled as such; no real people. |
| Tracks | Try-On Commerce, Styling & Wardrobe, Fashion for Everyone. | Try-On Commerce. |
| API access | 100 try-ons per team. Key by email: Resources says within 24 hours, Overview says within 96 hours. | Budget: dev ~25, demo ~30, live judges 15, reserve 30. |
| Updates page | No updates posted. | — |
| Discussions | Two topics: eligibility for Spanish educational centres, and "Is this legit?". No organizer answers visible to us. | — |

## 2. Clothsy AI API

Base URL `https://api.clothsyai.fabricvton.com/api/v1`, header `Authorization: Bearer <key>`. Keys must stay on the server.

### Endpoints

| Endpoint | Notes |
|---|---|
| `POST /images` | Multipart, field `file`, JPEG or PNG up to 4 MB. Returns `201 { id: "img_…", expiresAt }`. Free. Id valid 24 h for the same account, opaque, up to 600 chars. |
| `POST /tryons` | Headers `Idempotency-Key` (8–128 chars, `[A-Za-z0-9_-]`), `Content-Type: application/json`. Body: exactly one of `personImageUrl` / `personImageId`, exactly one of `garmentImageUrl` / `garmentImageId`, optional `title` (≤ 120 chars), required `consent: true`. Returns `202 { id, status: "pending", pollUrl }`. Reusing a key returns the original try-on and never charges twice. |
| `POST /tryons/sync` | Same body, waits and returns the result; falls back to 202 and polling. Wait time: "about 45 seconds" (Errors page) vs "up to about 55 seconds" (Introduction). Client timeout ≥ 70 s. We do not use it for latency measurements. |
| `GET /tryons/{id}` | `{ id, status: pending\|success\|failed, resultUrl, message? }`. `failed` is HTTP 200 with a `message`; credit returned. `resultUrl` needs no key and expires after 24 h. |
| `GET /account` | `{ credits, scope: "account" \| "key" }`. Free. `"key"` means the key has its own allowance; `"account"` means it draws on the shared account balance. |

### Image rules

- JPEG or PNG only, max 4 MB. The SDK defines `MAX_IMAGE_BYTES = 4 * 1024 * 1024` (4 MiB); we use the same number.
- By URL: HTTPS, default port, not a private address, HTTP 200, no redirects, responds within 12 seconds. Signed URLs work while valid.
- Uploaded images skip the URL rules.
- Docs recommend about 1600 px on the long side and re-encoding to JPEG (removes GPS metadata).
- "One garment per image works best." Garment photos work best as clean product shots or model photos on a plain background (Resources page).

### Error codes (Errors & limits page)

| HTTP | Code | Preflight can… |
|---|---|---|
| 400 | `MISSING_IDEMPOTENCY_KEY` | prevent: our route always sends one per click |
| 400 | `INVALID_IMAGE_URL` | prevent: URL check |
| 400 | `IMAGE_DOWNLOAD_FAILED` | prevent: URL check (status, redirect, 12 s) |
| 400 | `UNSUPPORTED_IMAGE` | prevent: magic-byte check |
| 400 | `INVALID_IMAGE_ID` | prevent: ids are used within minutes of upload |
| 401 | `INVALID_API_KEY` | — |
| 402 | `INSUFFICIENT_CREDITS` | warn: `/api/credits` before every live try-on |
| 403 | `CONSENT_REQUIRED` | prevent: consent checkbox, route refuses without it |
| 404 | `NOT_FOUND` | — |
| 405 | `METHOD_NOT_ALLOWED` | — |
| 413 | `IMAGE_TOO_LARGE` | prevent: size check and auto-fix |
| 422 | `PERSON_PHOTO_REJECTED` | out of scope (we check garment photos; the model photo is fixed) |
| 422 | `IMAGE_REJECTED` | reduce risk only: quality checks |
| 422 | `GARMENT_REJECTED` | reduce risk only: one item per photo, garment detected |
| 429 | `RATE_LIMITED` | respect `Retry-After` |
| 500 / 502 / 503 | `INTERNAL_ERROR` / `START_FAILED` / `UNAVAILABLE` | retry with the same Idempotency-Key |

A try-on can also end as `status: "failed"` during polling (for example a safety check); the credit is returned.

The PRD speaks of "9 preventable error codes" but lists 7. We show nine: `UNSUPPORTED_IMAGE`, `IMAGE_TOO_LARGE`, `INVALID_IMAGE_URL`, `IMAGE_DOWNLOAD_FAILED`, `INVALID_IMAGE_ID`, `CONSENT_REQUIRED`, `MISSING_IDEMPOTENCY_KEY` (prevented), plus `IMAGE_REJECTED` and `GARMENT_REJECTED` (risk reduced, not guaranteed).

### Rate limits

| Item | Errors page | Get try-on page / SDK README | We use |
|---|---|---|---|
| Starting try-ons | 12/min per account (shared by `/tryons` and `/tryons/sync`) | 12/min | 12/min |
| Polling | 30/min per try-on, 600/min per account | 60/min per account | **60/min per account**: poll every 2.5 s, at most two in flight |
| Uploads | 30/min per account | 30/min | 30/min |

`429 RATE_LIMITED` comes with `Retry-After` (seconds).

### Credits

1 credit per successful try-on; failed try-ons are refunded. New accounts get 20 free credits once. The hackathon key carries 100 try-ons. Whether that key is `"key"` or `"account"` scope is only visible from `GET /account` once the key arrives: **not checked yet**.

### AI content label

Every result carries one XMP block: IPTC Digital Source Type `compositeWithTrainedAlgorithmicMedia`, description "AI-generated virtual try-on preview made with Clothsy AI. Fit, colour and drape may differ from the real garment.", creator tool and credit `Clothsy AI`. No shopper data. It cannot be turned off; there is no visible watermark. Re-encoding can strip it, so we save result bytes exactly as downloaded. Docs recommend a visible caption on every result and the same in alt text. We caption every result "AI-generated preview".

### Product title

Optional, ≤ 120 chars; docs say it improves fit and placement. Preflight checks for it.

## 3. `clothsy-ai` SDK

- npm: `clothsy-ai`, latest **0.1.1** (published 3 Oct 2026 or earlier; registry `modified` 3 Oct 2026). MIT. ESM, zero dependencies, Node 18+.
- Entry points: `clothsy-ai`, `clothsy-ai/next` (`createTryOnRoute`), `clothsy-ai/react` (`TryOnButton`, `useTryOn`).
- `new Clothsy({ apiKey, baseUrl, timeoutMs = 60000, maxRetries = 2, fetch, dangerouslyAllowBrowser })`.
- `images.upload(data, { filename, contentType })`, `tryons.create(params)`, `tryons.retrieve(id)`, `tryons.waitFor(id, opts)`, `tryons.run(params, opts)`, `account.credits()` (returns a number; drops `scope`, so `/api/credits` calls `GET /account` directly).
- Retries network errors and 429/500/502/503 with 1 s / 2 s / 4 s backoff and `Retry-After`, reusing the idempotency key.
- We use `images.upload`, `tryons.create` (with our own key per click) and `tryons.retrieve`. We do not use `createTryOnRoute` because Preflight needs its own rate limit, a hard cap, a credit floor and the garment chosen from our own catalog or a fixed upload.

## 4. Competitors (Devpost search "clothsy", 48 projects, 18 Dec 2026)

All 48 projects we could see are shopper-side: try-on with size advice, resale and secondhand, wardrobe and outfit planners, storefronts. None audits a store's product photos for try-on readiness.

Closest neighbours, and how Preflight differs:

| Project | What it does | Difference |
|---|---|---|
| Trial Room | A "photo coach" stops bad **shopper** photos before a credit is spent. | Preflight checks the **store's garment photos** across a catalog, against the API's own rules. |
| TryRack | Client-side pre-check (resolution, exposure, Laplacian sharpness) of the user's photo in a wardrobe app. | Same: shopper-side, single photo. |
| Checked Try-On | Reads a try-on's colour/length back against the shop's listing, for the shopper. | Checks output after the fact; Preflight works before the try-on and for the merchant. |
| Drape, FitLens AI, TryBack, Mirrorroom, TryAm, WarungBatik | Storefronts or merchant-adjacent shopper tools. | None checks catalog readiness. |

Base projects named in our spec:

- **CASTING** (Devpost page shows "Winner 3rd–5th Place", YouCam API Skin AI & Apparel VTO Hackathon): a brand-facing tool that runs one product photo through apparel try-on across eight measured skin tones and scores catalog coverage. Verified on its Devpost page.
- **ShadeSpan** (2nd place in the same hackathon, per our spec): renders try-ons across skin tones and measures colour loss with ΔE2000. **Not verified**: we could not find its page; Perfect Corp's winners post covers a different edition (Skin AI & eCommerce VTO). Preflight borrows the "measure, don't just generate" approach and applies it to whether a product photo will work with Clothsy at all.

## 5. Open items

- Key scope (`account` or `key`): check with `GET /account` when the key arrives.
- Clothsy result quality for flat-lay vs hanger vs on-model garment photos: 3-credit test.
- Heuristic thresholds (blur, background, crop) need calibrating on the owner's real photos.
- The session that built this cannot reach `api.clothsyai.fabricvton.com` directly; API calls are tested from the deployed app or the owner's machine.
