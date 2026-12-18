import type { Point } from "@/lib/checks";

/** Two thin accent lines meeting at the problem point, a ring and a small callout. */
export function Crosshair({ point, text, on = true }: { point?: Point | null; text?: string; on?: boolean }) {
  if (!point) return null;
  const left = `${(point.x * 100).toFixed(2)}%`;
  const top = `${(point.y * 100).toFixed(2)}%`;
  const callLeft = point.x > 0.55;
  const callUp = point.y > 0.8;
  return (
    <div className={`xh${on ? " on" : ""}`} aria-hidden>
      <span className="xh-h" style={{ top }} />
      <span className="xh-v" style={{ left }} />
      <span className="xh-ring" style={{ left, top }} />
      {text && (
        <span className="xh-call" style={{
          top: callUp ? undefined : `calc(${top} + 12px)`, bottom: callUp ? `calc(${100 - point.y * 100}% + 12px)` : undefined,
          left: callLeft ? undefined : `calc(${left} + 12px)`, right: callLeft ? `calc(${100 - point.x * 100}% + 12px)` : undefined,
        }}>{text}</span>
      )}
    </div>
  );
}
