const CODES: { code: string; http: number; cause: string; how: string; kind: "prevent" | "risk" }[] = [
  { code: "UNSUPPORTED_IMAGE", http: 400, cause: "WebP, HEIC, AVIF or a renamed file", how: "Reads the file’s first bytes, not its name. Auto-fix converts to JPEG.", kind: "prevent" },
  { code: "IMAGE_TOO_LARGE", http: 413, cause: "Over 4 MB", how: "Exact byte count. Auto-fix resizes to 1600 px and compresses.", kind: "prevent" },
  { code: "INVALID_IMAGE_URL", http: 400, cause: "Not HTTPS, odd port, private address", how: "URL mode checks the address the way Clothsy will.", kind: "prevent" },
  { code: "IMAGE_DOWNLOAD_FAILED", http: 400, cause: "Redirect, non-200, slower than 12 s", how: "URL mode fetches it once, without following redirects.", kind: "prevent" },
  { code: "INVALID_IMAGE_ID", http: 400, cause: "Upload id used after it expired", how: "The proxy uploads and starts the try-on in one request.", kind: "prevent" },
  { code: "CONSENT_REQUIRED", http: 403, cause: "Try-on started without consent", how: "Live mode needs the consent box ticked; the server checks it again.", kind: "prevent" },
  { code: "MISSING_IDEMPOTENCY_KEY", http: 400, cause: "Retry without a key, possible double charge", how: "Every click gets its own key, reused only for retries.", kind: "prevent" },
  { code: "IMAGE_REJECTED", http: 422, cause: "Blurry, dark, busy or tiny photo", how: "Photo-quality heuristics. Lowers the risk, can’t guarantee it.", kind: "risk" },
  { code: "GARMENT_REJECTED", http: 422, cause: "No clear garment, or several items", how: "Item count, framing and crop heuristics. Lowers the risk only.", kind: "risk" },
];

/** The nine Clothsy error codes as tiles; the full handling table sits behind one toggle. */
export function ProblemStrip() {
  return (
    <section id="codes" className="section" aria-labelledby="codes-title">
      <div className="wrap">
        <div className="look-head">
          <span className="label">(05) The Clothsy rules</span>
          <h2 id="codes-title" className="h2 display">Nine ways a try-on fails before it starts.</h2>
        </div>
        <ul className="code-tiles">
          {CODES.map((c) => (
            <li key={c.code} className={c.kind === "risk" ? "risk" : ""}>
              <span className="code-name">{c.code}</span>
              <span className="label">{c.http} · {c.kind === "prevent" ? "Prevented" : "Risk lowered"}</span>
            </li>
          ))}
        </ul>
        <details className="codes-more">
          <summary>How Preflight handles each one<span className="pm" aria-hidden /></summary>
          <p className="muted codes-note">All nine come from the Clothsy API docs. Seven can be ruled out before a credit is spent. The two photo rejections can only be made less likely.</p>
          <div className="codes-scroll">
            <table className="codes">
              <thead><tr><th scope="col">Clothsy code</th><th scope="col">Usual cause</th><th scope="col">What Preflight does</th><th scope="col">Result</th></tr></thead>
              <tbody>
                {CODES.map((c) => (
                  <tr key={c.code}>
                    <td className="code">{c.code} <span className="muted">{c.http}</span></td>
                    <td>{c.cause}</td>
                    <td className="how">{c.how}</td>
                    <td><span className={`tag${c.kind === "risk" ? " risk" : ""}`}>{c.kind === "prevent" ? "Prevented" : "Risk lowered"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </div>
    </section>
  );
}
