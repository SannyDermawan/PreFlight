const STEPS = [
  { n: "01", t: "Check", d: "Format and size against the Clothsy API rules, read from the file’s bytes. Then the pixels: resolution, sharpness, exposure, background, framing, crop, one item, and the product title. Runs in your browser; nothing is uploaded." },
  { n: "02", t: "Fix", d: "Auto-fix only does what it can do honestly: convert to JPEG, resize to 1600 px, compress under 4 MB, a light exposure correction, padding, and a better title. Blur, clutter and crop get a reshoot instruction instead." },
  { n: "03", t: "Prove", d: "Send the garment to Clothsy and see it on a model, with the time it took. Replay shows recorded try-ons for free; Live spends a real credit and needs a passcode and consent." },
];

export function HowItWorks() {
  return (
    <section id="how" className="section" aria-labelledby="how-title">
      <div className="wrap">
        <div className="section-head">
          <span className="label">(04) How it works</span>
          <h2 id="how-title" className="h2">Check. Fix. Prove.</h2>
        </div>
        <ol className="steps" style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {STEPS.map((s) => (
            <li key={s.n} className="step">
              <span className="num serif" aria-hidden>{s.n}</span>
              <h3 className="h3">{s.n} {s.t}</h3>
              <p>{s.d}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
