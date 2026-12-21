import Link from "next/link";

export const REPO_URL = "https://github.com/SannyDermawan/PreFlight";

export function Header({ current }: { current?: "home" | "check" | "report" }) {
  return (
    <header className="header" id="top">
      <div className="wrap">
        <Link href="/" className="brand" aria-label="Preflight home">
          <span className="brand-mark" aria-hidden><span /></span>
          Preflight
        </Link>
        <nav className="nav" aria-label="Main">
          <Link href="/check" aria-current={current === "check" ? "page" : undefined}>check</Link>
          <Link href="/report" aria-current={current === "report" ? "page" : undefined}>report</Link>
          <Link href="/#how" className="hide-sm">how it works</Link>
          <a href={REPO_URL} className="hide-sm">github</a>
        </nav>
      </div>
    </header>
  );
}

const FOOT: { h: string; links: { t: string; href: string }[] }[] = [
  { h: "Product", links: [{ t: "Check photos", href: "/check" }, { t: "Demo catalog", href: "/check?run=demo" }, { t: "Report", href: "/report" }, { t: "How it works", href: "/#how" }] },
  { h: "Clothsy rules", links: [{ t: "The nine error codes", href: "/#codes" }, { t: "Proof and latency", href: "/#proof" }, { t: "Business model", href: "/#model" }, { t: "Questions", href: "/#faq" }] },
  { h: "Project", links: [{ t: "Demo video (2:06)", href: "https://www.youtube.com/watch?v=vCSOrnoYRYo" }, { t: "Source on GitHub", href: REPO_URL }, { t: "README for judges", href: `${REPO_URL}#readme` }, { t: "MIT licence", href: `${REPO_URL}/blob/main/LICENSE` }] },
];

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="foot-top">
          <div className="foot-brand">
            <Link href="/" className="brand" aria-label="Preflight home"><span className="brand-mark" aria-hidden><span /></span>Preflight</Link>
            <p className="label">Try-on readiness for product photos.<br />Built for HackTheFashion Global’26.</p>
          </div>
          {FOOT.map((col) => (
            <nav key={col.h} className="foot-col" aria-label={col.h}>
              <span className="label">{col.h}</span>
              {col.links.map((l) => (l.href.startsWith("http")
                ? <a key={l.t} href={l.href}>{l.t}</a>
                : <Link key={l.t} href={l.href}>{l.t}</Link>))}
            </nav>
          ))}
          <form className="foot-check" action="/check" method="get">
            <label className="label" htmlFor="foot-url">Check a photo now</label>
            <div className="foot-field">
              <input id="foot-url" name="url" type="url" inputMode="url" placeholder="https://…/product.jpg" required />
              <button type="submit" aria-label="Check this URL">→</button>
            </div>
            <span className="label foot-note">Free. No login, no key.</span>
          </form>
        </div>
        <div className="foot-word" aria-hidden>{"PREFLIGHT".split("").map((ch, i) => <span key={i}>{ch}</span>)}</div>
        <div className="foot-bottom label">
          <span>© 2026 Preflight · MIT licence</span>
          <span>Try-on by Clothsy AI</span>
          <span>Demo photos and the model are AI-generated, not real products or people</span>
          <a href="#top">Back to top ↑</a>
        </div>
      </div>
    </footer>
  );
}
