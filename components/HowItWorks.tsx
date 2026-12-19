import { catalog, findItem } from "@/lib/catalog";

const STEPS = [
  { n: "01", t: "Check", d: "Format and size by the Clothsy rules, then the pixels. In your browser.", img: findItem("09")!.thumb, alt: "Red floral midi dress, a blurred demo photo" },
  { n: "02", t: "Fix", d: "Auto-fix converts, resizes and lifts exposure. Blur and crop get a reshoot note.", img: findItem("07")!.thumb, alt: "Grey knit sweater, an underexposed demo photo" },
  { n: "03", t: "Prove", d: "Clothsy puts the garment on a model, and the time it took is shown.", img: catalog.person.thumb, alt: "The model used for try-ons" },
];

/** Three steps, each one photo and one line. */
export function HowItWorks() {
  return (
    <section id="how" className="section" aria-labelledby="how-title">
      <div className="wrap">
        <div className="look-head">
          <span className="label">(03) How it works</span>
          <h2 id="how-title" className="h2">Check. Fix. Prove.</h2>
        </div>
        <ol className="how">
          {STEPS.map((s) => (
            <li key={s.n} className="how-step">
              <div className="how-pic">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.img} alt={s.alt} loading="lazy" width={720} height={960} />
                <span className="how-n serif" aria-hidden>{s.n}</span>
                <span className="look-ai label">AI-generated</span>
              </div>
              <h3 className="h3">{s.n} {s.t}</h3>
              <p>{s.d}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
