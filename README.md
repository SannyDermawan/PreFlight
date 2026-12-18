# Preflight

Know which product photos will fail try-on, before your shoppers do.

> Work in progress for HackTheFashion Global'26 (Try-On Commerce track). This README will get the
> judge guide, demo link and GIF once the app is ready.

## What works today

- **Check engine** (`lib/checks`): checks a product photo against Clothsy's documented image rules
  (JPEG/PNG by magic bytes, ≤ 4 MB, public HTTPS URL on the default port, no redirect, HTTP 200
  within 12 s) and against photo quality heuristics (resolution, blur, exposure, plain background,
  cropping, more than one item) plus the product title. Each failure names the Clothsy error code it
  would cause, where one exists. Verdict: BLOCKED / FIX / READY with a 0–100 score.
- **`POST /api/check-url`**: fetches an image URL the way Clothsy does, without following redirects,
  with a 12 s limit and DNS-level protection against private addresses.
- **Tests**: `npm test` (vitest) runs the engine on code-drawn fixtures and on the 16 AI-generated demo
  photos, and the URL inspector against a local HTTPS server.

The quality thresholds in `lib/checks/thresholds.ts` are heuristics we picked and tuned on those test
images. They are not a measured accuracy claim. Demo product photos and the try-on model are
AI-generated: no real products, no real people.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm test
```

No `.env` file is needed for the checks. Research notes: [docs/RESEARCH.md](docs/RESEARCH.md).

## License

MIT
