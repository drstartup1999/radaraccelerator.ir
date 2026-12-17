/**
 * Graphic language derived from the logo's GEOMETRY (diamond and chevrons), not the logo itself.
 * These are abstract patterns; the official logo is never redrawn.
 */
export function ChevronField({ className, stroke = 'currentColor' }: { className?: string; stroke?: string }) {
  const rows = Array.from({ length: 7 }, (_, r) => r);
  const cols = Array.from({ length: 9 }, (_, c) => c);
  return (
    <svg viewBox="0 0 360 280" className={className} aria-hidden fill="none">
      {rows.map((r) =>
        cols.map((c) => (
          <path key={`${r}-${c}`} d={`M${c * 40 + 8} ${r * 40 + 26} l12 -12 l12 12`} stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity={0.18 + ((r + c) % 4) * 0.12} />
        )),
      )}
    </svg>
  );
}

export function DiamondFrame({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 400" className={className} aria-hidden fill="none">
      <path d="M200 20 L380 200 L200 380 L20 200 Z" stroke="var(--color-border-strong)" strokeWidth="1.5" />
      <path d="M200 80 L320 200 L200 320 L80 200 Z" stroke="var(--color-primary)" strokeWidth="2" />
      <path d="M200 140 L260 200 L200 260 L140 200 Z" fill="var(--color-primary-soft)" />
    </svg>
  );
}

export function ChevronMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none">
      <path d="M6 15 L12 9 L18 15" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
