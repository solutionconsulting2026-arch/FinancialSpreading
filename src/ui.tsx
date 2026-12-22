import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Signal } from './engine/types';
import type { Unit } from './engine/ratios';

export type Scale = 1 | 1000 | 1_000_000;
export const ScaleCtx = createContext<Scale>(1);
export const scaleLabel: Record<Scale, string> = { 1: 'RM', 1000: "RM '000", 1_000_000: 'RM mil' };

export function useMoney() {
  const s = useContext(ScaleCtx);
  return (n: number | null | undefined, opts: { sign?: boolean } = {}) => {
    if (n == null || !Number.isFinite(n)) return '–';
    const v = n / s;
    const d = s === 1 ? 0 : s === 1000 ? 0 : 2;
    const str = Math.abs(v).toLocaleString('en-MY', { minimumFractionDigits: d, maximumFractionDigits: d });
    if (v < 0) return `(${str})`;
    return opts.sign && v > 0 ? `+${str}` : str;
  };
}

/** Short money for tiles: RM 30.04M, RM 312.7K. */
export function short(n: number) {
  const a = Math.abs(n);
  const s = a >= 1e6 ? `${(a / 1e6).toFixed(2)}M` : a >= 1e3 ? `${(a / 1e3).toFixed(1)}K` : a.toFixed(0);
  return `${n < 0 ? '-' : ''}RM ${s}`;
}

export function fmtRatio(v: number | null, unit: Unit) {
  if (v == null || !Number.isFinite(v)) return '–';
  if (unit === '%') return `${v.toFixed(1)}%`;
  if (unit === 'x') return `${v.toFixed(2)}x`;
  if (unit === 'days') return `${v.toFixed(0)} d`;
  return short(v);
}

export const pctTxt = (v: number | null, dp = 1) => (v == null || !Number.isFinite(v) ? '–' : `${v > 0 ? '+' : ''}${v.toFixed(dp)}%`);

export const SIGNAL_LABEL: Record<Signal, string> = { green: 'Green', amber: 'Amber', red: 'Red', na: 'Not scored' };

export function Pill({ signal, children }: { signal: Signal | 'blue'; children?: ReactNode }) {
  return <span className={`pill pill-${signal}`}>{children ?? SIGNAL_LABEL[signal as Signal]}</span>;
}

export function Dot({ signal }: { signal: Signal }) {
  return <span className={`dot dot-${signal}`} aria-label={SIGNAL_LABEL[signal]} />;
}

export function Card({ title, sub, right, children, className = '' }: { title?: ReactNode; sub?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || right) && (
        <header className="card-head">
          <div>
            {title && <h3>{title}</h3>}
            {sub && <p className="muted small">{sub}</p>}
          </div>
          {right}
        </header>
      )}
      {children}
    </section>
  );
}

export function Collapsible({ title, children, tone = 'amber', defaultOpen = false }: { title: ReactNode; children: ReactNode; tone?: 'amber' | 'red' | 'green'; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`banner banner-${tone}`}>
      <button className="banner-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>{title}</span>
        <span className="chev">{open ? '▾' : '▸'}</span>
      </button>
      {open && <div className="banner-body">{children}</div>}
    </div>
  );
}

/** Vertical bars with value labels; negative values drop below the axis. */
export function Bars({ data, height = 150, color = 'var(--c1)' }: { data: { label: string; value: number; color?: string }[]; height?: number; color?: string }) {
  const max = Math.max(...data.map((d) => Math.abs(d.value)), 1);
  const hasNeg = data.some((d) => d.value < 0);
  const w = 64;
  const gap = 18;
  const width = data.length * (w + gap);
  const top = 18;
  const axis = hasNeg ? top + (height - top) * 0.62 : height - 2;
  const scale = (hasNeg ? (height - top) * 0.62 : height - top - 2) / max;
  return (
    <svg viewBox={`0 0 ${width} ${height + 18}`} className="chart" role="img">
      <line x1={0} x2={width} y1={axis} y2={axis} stroke="var(--line)" />
      {data.map((d, i) => {
        const h = Math.abs(d.value) * scale;
        const x = i * (w + gap) + gap / 2;
        const y = d.value >= 0 ? axis - h : axis;
        return (
          <g key={d.label}>
            <title>{`${d.label}: ${short(d.value)}`}</title>
            <rect x={x} y={y} width={w} height={Math.max(h, 1)} rx={4} fill={d.value < 0 ? 'var(--red)' : d.color ?? color} />
            <text x={x + w / 2} y={d.value >= 0 ? y - 5 : y + h + 12} textAnchor="middle" className="chart-val">
              {short(d.value).replace('RM ', '')}
            </text>
            <text x={x + w / 2} y={height + 14} textAnchor="middle" className="chart-lbl">
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Semicircle gauge 0-100 with band colours. */
export function Gauge({ value, label }: { value: number; label: string }) {
  const r = 80;
  const cx = 100;
  const cy = 95;
  const pt = (v: number) => {
    const a = Math.PI * (1 - v / 100);
    return [cx + r * Math.cos(a), cy - r * Math.sin(a)];
  };
  const arc = (a: number, b: number, c: string) => {
    const [x1, y1] = pt(a);
    const [x2, y2] = pt(b);
    return <path d={`M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`} stroke={c} strokeWidth={16} fill="none" />;
  };
  const [nx, ny] = pt(Math.min(Math.max(value, 0), 100));
  return (
    <svg viewBox="0 0 200 136" className="gauge" role="img" aria-label={`Score ${value} of 100`}>
      {arc(0, 40, 'var(--red)')}
      {arc(40, 60, 'var(--amber)')}
      {arc(60, 80, 'var(--green-soft)')}
      {arc(80, 100, 'var(--green)')}
      <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="var(--ink)" strokeWidth={3} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={5} fill="var(--ink)" />
      <text x={cx} y={cy + 22} textAnchor="middle" className="gauge-val">
        {value.toFixed(1)}
      </text>
      <text x={cx} y={cy + 36} textAnchor="middle" className="chart-lbl">
        {label}
      </text>
    </svg>
  );
}

export function Spark({ values }: { values: (number | null)[] }) {
  const v = values.filter((x): x is number => x != null).reverse();
  if (v.length < 2) return null;
  const min = Math.min(...v);
  const max = Math.max(...v);
  const pts = v.map((x, i) => `${(i / (v.length - 1)) * 60},${18 - ((x - min) / (max - min || 1)) * 16}`).join(' ');
  return (
    <svg viewBox="0 0 60 20" className="spark">
      <polyline points={pts} fill="none" stroke="var(--c1)" strokeWidth={1.5} />
    </svg>
  );
}
