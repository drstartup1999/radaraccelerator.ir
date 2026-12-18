'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { cn } from './cn';

/**
 * SVG text inherits direction=rtl: textAnchor start = right edge, end = left edge.
 * Charts follow the dataviz method: colour comes from validated --chart-* tokens (light and dark),
 * thin marks, one axis, hairline grid, legend for ≥2 series, hover tooltip, and a table view so
 * nothing depends on colour or hover alone. Axis runs right-to-left (RTL reading order).
 */
export interface Series {
  name: string;
  values: number[];
}

const fa = (n: number) => n.toLocaleString('fa-IR');
const SERIES_VAR = ['var(--chart-1)', 'var(--chart-2)'];

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

function Legend({ series }: { series: Series[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="flex flex-wrap gap-4 text-[13px] text-muted">
      {series.map((s, i) => (
        <li key={s.name} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: SERIES_VAR[i] }} aria-hidden />
          {s.name}
        </li>
      ))}
    </ul>
  );
}

function TableView({ labels, series, unit }: { labels: string[]; series: Series[]; unit?: string }) {
  return (
    <details className="mt-3 text-[13px]">
      <summary className="cursor-pointer text-link">نمایش جدول داده</summary>
      <table className="mt-2 w-full">
        <thead>
          <tr className="text-muted">
            <th className="py-1 text-start font-medium">دوره</th>
            {series.map((s) => (
              <th key={s.name} className="py-1 text-end font-medium">{s.name}{unit ? ` (${unit})` : ''}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {labels.map((l, i) => (
            <tr key={l} className="border-t border-border">
              <td className="py-1">{l}</td>
              {series.map((s) => (
                <td key={s.name} className="py-1 text-end tabular">{fa(s.values[i] ?? 0)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

const H = 240;

/** Keep the tooltip inside the chart near either edge. */
function tipStyle(px: number, w: number): CSSProperties {
  const fromRight = w - px;
  if (fromRight < 90) return { right: 0 };
  if (px < 90) return { left: 0 };
  return { right: fromRight, transform: 'translateX(50%)' };
}

/** Draw in real pixels (viewBox = rendered width) so text stays 12px at any width. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(560);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e!.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}
const PAD = { top: 16, bottom: 30, start: 44, end: 8 }; // start = right side (y-axis) in RTL

export function BarChart({ labels, series, title, unit, className }: { labels: string[]; series: Series[]; title: string; unit?: string; className?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [box, W] = useWidth();
  const max = niceMax(Math.max(...series.flatMap((s) => s.values)));
  const ticks = [0, 0.5, 1].map((t) => t * max);
  const plotW = W - PAD.start - PAD.end;
  const plotH = H - PAD.top - PAD.bottom;
  const band = plotW / labels.length;
  const barW = Math.max(6, Math.min(24, (band * 0.6) / series.length));
  // Thin the category labels when they would collide (every label stays in the tooltip and the table view).
  const longest = Math.max(...labels.map((l) => l.length));
  const tick = Math.max(1, Math.ceil((longest * 7 + 12) / band));
  // x for category i measured from the RIGHT edge (RTL)
  const cx = (i: number) => W - PAD.start - band * (i + 0.5);
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;
  return (
    <figure className={className}>
      <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-text-strong">{title}</span>
        <Legend series={series} />
      </figcaption>
      <div className="relative" ref={box}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={title}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.end} x2={W - PAD.start} y1={y(t)} y2={y(t)} stroke="var(--color-grid)" strokeWidth="1" />
              <text x={W - 2} y={y(t) + 4} fontSize="12" fill="var(--color-muted)" textAnchor="start">{fa(t)}</text>
            </g>
          ))}
          {labels.map((l, i) => {
            const groupW = barW * series.length + 2 * (series.length - 1);
            return (
              <g key={l} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                <rect x={cx(i) - band / 2} y={PAD.top} width={band} height={plotH} fill={hover === i ? 'var(--color-surface-2)' : 'transparent'} />
                {series.map((s, si) => {
                  const v = s.values[i] ?? 0;
                  const x = cx(i) + groupW / 2 - (si + 1) * barW - si * 2;
                  const top = y(v);
                  const h = PAD.top + plotH - top;
                  const r = Math.min(4, h);
                  return (
                    <path
                      key={s.name}
                      d={`M${x} ${top + h} V${top + r} Q${x} ${top} ${x + r} ${top} H${x + barW - r} Q${x + barW} ${top} ${x + barW} ${top + r} V${top + h} Z`}
                      fill={SERIES_VAR[si]}
                    />
                  );
                })}
                {i % tick === 0 ? <text x={cx(i)} y={H - 8} fontSize="12" fill="var(--color-muted)" textAnchor="middle">{l}</text> : null}
              </g>
            );
          })}
        </svg>
        {hover !== null ? (
          <div className="pointer-events-none absolute top-2 rounded-[10px] border border-border bg-surface px-3 py-2 text-[13px] shadow-pop" style={tipStyle(cx(hover), W)}>
            <div className="font-semibold text-text-strong">{labels[hover]}</div>
            {series.map((s, si) => (
              <div key={s.name} className="mt-1 flex items-center gap-1.5 text-text">
                <span className="size-2 rounded-[2px]" style={{ background: SERIES_VAR[si] }} aria-hidden />
                {s.name}: <span className="tabular font-semibold">{fa(s.values[hover] ?? 0)}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
      <TableView labels={labels} series={series} unit={unit} />
    </figure>
  );
}

export function LineChart({ labels, series, title, unit, target, className }: { labels: string[]; series: Series[]; title: string; unit?: string; target?: { label: string; value: number }; className?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [box, W] = useWidth();
  const max = niceMax(Math.max(...series.flatMap((s) => s.values), target?.value ?? 0));
  const ticks = [0, 0.5, 1].map((t) => t * max);
  const plotW = W - PAD.start - PAD.end;
  const plotH = H - PAD.top - PAD.bottom;
  const step = plotW / Math.max(1, labels.length - 1);
  const x = (i: number) => W - PAD.start - step * i;
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;
  return (
    <figure className={className}>
      <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-text-strong">{title}</span>
        <Legend series={series} />
      </figcaption>
      <div className="relative" ref={box}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={title} onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.end} x2={W - PAD.start} y1={y(t)} y2={y(t)} stroke="var(--color-grid)" strokeWidth="1" />
              <text x={W - 2} y={y(t) + 4} fontSize="12" fill="var(--color-muted)" textAnchor="start">{fa(t)}</text>
            </g>
          ))}
          {target ? (
            <g>
              <line x1={PAD.end} x2={W - PAD.start} y1={y(target.value)} y2={y(target.value)} stroke="var(--chart-ref)" strokeWidth="1.5" strokeDasharray="6 4" />
              <text x={PAD.end + 2} y={y(target.value) - 6} fontSize="12" fill="var(--color-muted)" textAnchor="end">{`${target.label} ${fa(target.value)}`}</text>
            </g>
          ) : null}
          {series.map((s, si) => (
            <g key={s.name}>
              {si === 0 ? (
                <path d={`M${x(0)} ${y(0)} ${s.values.map((v, i) => `L${x(i)} ${y(v)}`).join(' ')} L${x(s.values.length - 1)} ${y(0)} Z`} fill={SERIES_VAR[si]} opacity="0.1" />
              ) : null}
              <polyline points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={SERIES_VAR[si]} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              <circle cx={x(s.values.length - 1)} cy={y(s.values.at(-1) ?? 0)} r="4" fill={SERIES_VAR[si]} stroke="var(--color-surface)" strokeWidth="2" />
            </g>
          ))}
          {hover !== null ? <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--color-border-strong)" strokeWidth="1" /> : null}
          {hover !== null
            ? series.map((s, si) => <circle key={s.name} cx={x(hover)} cy={y(s.values[hover] ?? 0)} r="4.5" fill={SERIES_VAR[si]} stroke="var(--color-surface)" strokeWidth="2" />)
            : null}
          {labels.map((l, i) => (
            <g key={l}>
              <rect x={x(i) - step / 2} y={PAD.top} width={step} height={plotH} fill="transparent" onMouseEnter={() => setHover(i)} />
              <text x={x(i)} y={H - 8} fontSize="12" fill="var(--color-muted)" textAnchor="middle">{l}</text>
            </g>
          ))}
        </svg>
        {hover !== null ? (
          <div className="pointer-events-none absolute top-2 rounded-[10px] border border-border bg-surface px-3 py-2 text-[13px] shadow-pop" style={tipStyle(x(hover), W)}>
            <div className="font-semibold text-text-strong">{labels[hover]}</div>
            {series.map((s, si) => (
              <div key={s.name} className="mt-1 flex items-center gap-1.5 text-text">
                <span className="h-0.5 w-3 rounded-full" style={{ background: SERIES_VAR[si] }} aria-hidden />
                {s.name}: <span className="tabular font-semibold">{fa(s.values[hover] ?? 0)}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
      <TableView labels={labels} series={series} unit={unit} />
    </figure>
  );
}
