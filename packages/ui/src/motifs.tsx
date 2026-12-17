/**
 * Graphic language derived from the logo's GEOMETRY (chevrons), not the logo itself.
 * Abstract patterns only; the official logo is never redrawn (brandbook rule).
 */
export function ChevronField({ className, rows = 7, cols = 9 }: { className?: string; rows?: number; cols?: number }) {
  return (
    <svg viewBox={`0 0 ${cols * 40} ${rows * 40}`} className={className} aria-hidden fill="none">
      {Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) => (
          <path key={`${r}-${c}`} d={`M${c * 40 + 8} ${r * 40 + 26} l12 -12 l12 12`} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity={0.18 + ((r + c) % 4) * 0.12} />
        )),
      )}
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
