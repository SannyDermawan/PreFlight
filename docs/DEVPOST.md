# Devpost draft: Preflight

Draft for the HackTheFashion Global'26 submission. Fields marked TODO need real data before
submitting (video link, recorded try-on numbers). Don't claim numbers that aren't in the app.

**Track:** Try-On Commerce

**Tagline:** Know which product photos will fail try-on, before your shoppers do.

**Links**
- Live demo: https://preflight-bice-seven.vercel.app
- Code (MIT): https://github.com/SannyDermawan/PreFlight
- Video: TODO

## Inspiration

A store that adds virtual try-on finds out a product photo doesn't work the moment a shopper taps
"Try it on". The Clothsy API is clear about what it accepts: JPEG or PNG, up to 4 MB, a reachable
HTTPS URL, one clear garment. Catalogs are full of WebP files, 6 MB PNGs, flat-lays on a messy bed and
photos with the sleeve cut off. Each of those is a failed try-on, a wasted credit or a shopper who
leaves. We wanted the store to know first.

## What it does

Preflight checks every product photo before it reaches a shopper:

- **Check.** Format and size against Clothsy's documented rules, read from the file's bytes. Then
  the pixels: resolution, sharpness, exposure, plain background, framing, cropping, one item, and the
  product title. Every result has a number and, where it applies, the Clothsy error code it would
  cause. Verdict: READY, FIX or BLOCKED, with a 0–100 score.
- **Fix.** Auto-fix does only what it can do honestly: convert to JPEG, resize to 1600 px, compress
  under 4 MB, correct a dim photo, suggest a better title. Blur, clutter and crops get a reshoot
  instruction instead.
- **Prove.** The photo goes to Clothsy and comes back on a model, with the latency measured. Replay
  shows recorded try-ons for free; Live runs a real one behind a passcode and a consent tick.
- **Report.** A catalog score, the top reasons, try-on latency p50 and p90, and CSV or JSON export.

It runs in the browser with no login, no key and no upload: a judge or a merchant can drop in their
own photo, or paste a URL, and get an answer in about a second (775 ms for one demo photo in our test browser).

## How we built it

- Next.js (App Router) and TypeScript on Vercel's free tier.
- The check engine is plain TypeScript working on canvas pixels: magic-byte format sniffing, a
  Laplacian texture score plus a silhouette-edge width for blur, percentile exposure, border-ring
  analysis for the background, a foreground mask for framing, crop and item count, and a two-cluster
  colour split to spot a second garment.
- Clothsy integration: `POST /images`, `POST /tryons` with consent and a fresh Idempotency-Key per
  click, `GET /tryons/{id}` polled every 2.5 s, and `GET /account` to keep a credit reserve. The key
  never reaches the browser.
- URL mode fetches the image once on the server the way Clothsy will: no redirects, 12 s limit,
  private addresses refused.
- 83 automated tests, including one per demo photo that guards the verdict it is meant to earn.

## Challenges

The first set of thresholds worked on code-drawn test images and failed on realistic photos: a
blurred dress passed, two garments read as one, a dark photo produced nonsense crop results. We
rebuilt blur detection around the garment's outline, added a colour split for a second item, skip
mask-based checks when a photo is too dark to trust them, and say so on the card. One trade-off is
still open: a bright white shirt and an overexposed photo look alike, so a slightly washed-out photo
can pass.

## What we're proud of

Every verdict comes with a number and a place on the photo, and the app is honest about which checks
are exact (API rules) and which are heuristics.

## What we learned

TODO: add what the first recorded try-ons showed (which predicted failures Clothsy confirmed, and the
measured latency).

## What's next

- Check a whole catalog from a product feed instead of one photo at a time.
- Use recorded try-on outcomes to tune the heuristic thresholds against real results.

## Built with

nextjs, typescript, react, vercel, clothsy-ai, canvas

## About the images

All demo product photos and the try-on model are AI-generated. They are not real products or people.
Try-on results are labelled "AI-generated preview".

## Credits

The "measure, don't just generate" idea follows earlier try-on hackathon projects CASTING and
ShadeSpan.
