"use client";

import { useState } from "react";

// A proposed plan, not a launched business. The copy says so on the page, and
// no prices, customers or results are stated as fact.

const PLANS = [
  {
    n: "01",
    name: "Check",
    price: "Free",
    body: "Every Clothsy rule and photo-quality check, auto-fix and the catalog report. It runs in the browser and spends no try-on credits.",
  },
  {
    n: "02",
    name: "Prove",
    price: "Paid, proposed",
    body: "Real try-ons on a sample of the catalog with latency measured, as a report a store can share before launch. Price not set yet.",
  },
  {
    n: "03",
    name: "Bundle",
    price: "Licensed, proposed",
    body: "Clothsy offers the check as a step in its own store onboarding, so photos are fixed before the first try-on runs.",
  },
];

const STEPS = [
  { n: "01", t: "Start in Clothsy onboarding", d: "Stores adding Clothsy try-on to Shopify, WooCommerce or a custom site check their photos first, for free." },
  { n: "02", t: "Win the first launch", d: "The report shows which photos are READY before any shopper sees a try-on." },
  { n: "03", t: "Grow with the catalog", d: "New products get checked as they are added. Stores with large or changing catalogs move to Prove." },
];

const VALUE = {
  stores: [
    "Fewer try-ons that fail in front of shoppers.",
    "A reason and a number for every photo that needs work.",
    "No account, no key and no credits to start.",
  ],
  clothsy: [
    "More new stores get through onboarding.",
    "Fewer rejected requests reach the try-on API.",
    "A ready first step for stores that are new to try-on.",
  ],
} as const;

export function BusinessModel() {
  const [who, setWho] = useState<keyof typeof VALUE>("stores");
  return (
    <section id="model" className="section" aria-labelledby="model-title">
      <div className="wrap">
        <div className="section-head">
          <span className="label">(06) Business model</span>
          <div>
            <h2 id="model-title" className="h2 display">Free to check.<br />Paid to prove.</h2>
            <p>A proposed plan. Preflight hasn’t launched and has no paying stores yet. This is how we’d run it.</p>
          </div>
        </div>

        <ol className="bm-plans">
          {PLANS.map((p) => (
            <li key={p.n} className="bm-plan" data-tilt>
              <div className="bm-plan-top">
                <span className="label">{p.n}</span>
                <span className={`bm-price label${p.n === "01" ? " free" : ""}`}>{p.price}</span>
              </div>
              <h3 className="bm-name">{p.name}</h3>
              <p className="bm-body">{p.body}</p>
            </li>
          ))}
        </ol>

        <div className="bm-lower">
          <div className="bm-gtm">
            <span className="label">Go to market</span>
            <ol className="bm-steps">
              {STEPS.map((s) => (
                <li key={s.n} tabIndex={0}>
                  <span className="bm-step-n label">{s.n}</span>
                  <span className="bm-step-t">{s.t}</span>
                  <span className="bm-step-d">{s.d}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="bm-value">
            <div className="bm-toggle" role="group" aria-label="Who it helps">
              <button type="button" aria-pressed={who === "stores"} onClick={() => setWho("stores")}>For stores</button>
              <button type="button" aria-pressed={who === "clothsy"} onClick={() => setWho("clothsy")}>For Clothsy</button>
            </div>
            <ul className="bm-list" aria-live="polite">
              {VALUE[who].map((v) => <li key={v}>{v}</li>)}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
