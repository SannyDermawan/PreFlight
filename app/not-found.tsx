import Link from "next/link";
import { Footer, Header } from "@/components/Header";

export default function NotFound() {
  return (
    <>
      <Header />
      <main id="main" className="nf">
        <div className="wrap nf-inner">
          <span className="label">Error 404</span>
          <h1 className="h2 display">This page didn’t pass preflight.</h1>
          <p className="look-sub">The address doesn’t match any page here.</p>
          <div className="nf-links">
            <Link className="bracket-btn" href="/"><span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" />Back to the start <span aria-hidden>→</span></Link>
            <Link className="bracket-btn" href="/check"><span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" />Check photos <span aria-hidden>→</span></Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
