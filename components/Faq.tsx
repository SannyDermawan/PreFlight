import { findItem } from "@/lib/catalog";

const QA: { q: string; a: string }[] = [
  { q: "Is a READY photo guaranteed to work?", a: "No. Format, size, URL and request rules come from the Clothsy API docs and are checked exactly. The photo-quality checks are heuristics with thresholds we chose; they lower the chance of IMAGE_REJECTED or GARMENT_REJECTED but can’t rule it out. Every threshold is listed in the source." },
  { q: "Do my photos leave my device?", a: "Uploaded photos are checked in your browser and stay there. In URL mode our server downloads the URL once, the way Clothsy would, and sends the file back to your browser. A Live try-on sends the garment photo to Clothsy." },
  { q: "What does Clothsy do here?", a: "Clothsy runs the try-on itself. Preflight calls its API through a small server route to upload the garment, start the try-on, and poll for the result, and it measures how long that takes." },
  { q: "Are the demo photos real?", a: "No. Every demo photo, and the model used for try-ons, is AI-generated, so the demo borrows no one's product shots and shows no real person. Each problem photo carries a real defect: a real WebP file, a real 5.6 MB PNG, a real blur or crop." },
  { q: "What does auto-fix change?", a: "Only what it can change honestly: file format, size, pixel dimensions, a light global exposure correction, padding, and the title. It doesn’t remove backgrounds, sharpen, or invent pixels. Those get a reshoot instruction." },
  { q: "Does it cost anything?", a: "Checking and auto-fix are free and need no account. Replay shows recorded try-ons for free. Live try-on spends a Clothsy credit, so it asks for a consent tick, allows 3 per visitor every 10 minutes, and pauses before the credits run low. Replay always works." },
];

export function Faq() {
  const item = findItem("16")!;
  return (
    <section id="faq" className="section faq-section" aria-labelledby="faq-title">
      <div className="wrap faq-grid">
        <div className="faq-left">
          <span className="label">(07) Questions</span>
          <h2 id="faq-title" className="h2 display">Before<br />you ask.</h2>
          <div className="faq-pic" data-tilt>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.src} alt="" loading="lazy" width={1086} height={1448} />
          </div>
        </div>
        <div className="faq">
          {QA.map((x, i) => (
            <details key={x.q}>
              <summary><span className="faq-n label">{String(i + 1).padStart(2, "0")}</span><span className="faq-q">{x.q}</span><span className="pm" aria-hidden /></summary>
              <p className="answer">{x.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
