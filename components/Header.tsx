import Link from "next/link";

export const REPO_URL = "https://github.com/SannyDermawan/PreFlight";

export function Header({ current }: { current?: "home" | "check" | "report" }) {
  return (
    <header className="header">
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

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <span>Try-on by Clothsy AI</span>
        <span className="label">Preflight · MIT licence · <a href={REPO_URL}>source</a></span>
        <span className="label">Demo photos and the model are AI-generated, not real products or people</span>
      </div>
    </footer>
  );
}
