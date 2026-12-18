import type { Verdict } from "@/lib/checks";

const ICON: Record<Verdict, string> = { READY: "✓", FIX: "!", BLOCKED: "⊘" };

export function Chip({ verdict }: { verdict: Verdict | null }) {
  if (!verdict) return <span className="chip pending">Checking</span>;
  return (
    <span className={`chip ${verdict}`}>
      <span className="ic" aria-hidden>{ICON[verdict]}</span>
      {verdict}
    </span>
  );
}

export function StatusMark({ status }: { status: "pass" | "warn" | "fail" | "skip" }) {
  const glyph = { pass: "✓", warn: "!", fail: "×", skip: "–" }[status];
  const word = { pass: "Pass", warn: "Warning", fail: "Fail", skip: "Not measured" }[status];
  return <span className={`st ${status}`} title={word}><span aria-hidden>{glyph}</span><span className="sr-only">{word}</span></span>;
}
