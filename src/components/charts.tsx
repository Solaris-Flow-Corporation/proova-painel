import { useId, useState } from 'react';
import { cumulativeAnchors, dailyAnchors } from '@/lib/cumulative-trend';
import { cn } from '@/lib/utils';
import type { Point } from '@/lib/painel-metrics';

/** Gráficos em SVG puro, com as cores do tema (currentColor + tokens). Sem biblioteca externa. */

const W = 600;
const H = 160;
const PAD = 8;

function scale(points: Point[], max: number) {
  const n = points.length;
  const x = (i: number) => (n <= 1 ? W / 2 : PAD + (i * (W - PAD * 2)) / (n - 1));
  const y = (v: number) => H - PAD - (max ? (v / max) * (H - PAD * 2) : 0);
  return { x, y };
}

function XLabels({ data }: { data: Point[] }) {
  if (data.length === 0) return null;
  const mid = data[Math.floor((data.length - 1) / 2)];
  return (
    <div className="mt-1 flex justify-between text-[9px] font-medium text-muted-foreground">
      <span>{data[0].label}</span>
      {data.length > 2 && <span>{mid.label}</span>}
      <span>{data[data.length - 1].label}</span>
    </div>
  );
}

/** Linha com área preenchida. `format` formata o valor mostrado no topo e nas dicas. */
export function AreaChart({ data, format = (v) => String(v), className, waveLabel, trend }: { data: Point[]; trend?: 'cumulative' | 'daily'; waveLabel?: string; format?: (v: number) => string; className?: string }) {
  const max = Math.max(0, ...data.map((d) => d.value));
  const { x, y } = scale(data, max);
  const [selected, setSelected] = useState<number | null>(null);
  const active = selected === null ? null : data[selected];
  const indices = trend === 'cumulative' ? cumulativeAnchors(data) : trend === 'daily' ? dailyAnchors(data) : data.map((_, i) => i);
  const line = indices.map((i, k) => {
    const end = `${x(i).toFixed(2)},${y(data[i].value).toFixed(2)}`;
    if (!k) return 'M' + end;
    if (!waveLabel) return 'L' + end;
    const prev = indices[k - 1];
    const mid = ((x(prev) + x(i)) / 2).toFixed(2);
    return `C${mid},${y(data[prev].value).toFixed(2)} ${mid},${y(data[i].value).toFixed(2)} ${end}`;
  }).join(' ');
  const area = data.length ? `${line} L${x(data.length - 1).toFixed(1)},${H - PAD} L${x(0).toFixed(1)},${H - PAD} Z` : '';
  const gid = `area${useId().replace(/:/g, '')}`;
  return (
    <div className={cn('text-primary', className)} role={waveLabel ? 'group' : 'img'} aria-label={`Gráfico de linha, valor máximo ${format(max)}`}>
      <div className="mb-1 flex justify-between text-[9px] font-medium text-muted-foreground">
        <span>máx. {format(max)}</span>
        {active && <span className="font-bold text-foreground">{active.label} · {format(active.value)}</span>}
      </div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-40 w-full overflow-visible">
          <defs>
            <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.35" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1={PAD} x2={W - PAD} y1={PAD + (H - PAD * 2) * f} y2={PAD + (H - PAD * 2) * f} className="stroke-border" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          ))}
          {area && <path d={area} fill={`url(#${gid})`} />}
          {line && <path d={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
          {waveLabel ? data.map((d, i) => d.value > 0 && d.value > (data[i - 1]?.value ?? 0) && d.value >= (data[i + 1]?.value ?? 0) && (
            <circle key={i} cx={x(i)} cy={y(d.value)} r="3.5" fill="currentColor" className="stroke-card" strokeWidth="1.5" />
          )) : data.map((d, i) => (
            <circle key={i} cx={x(i)} cy={y(d.value)} r="7" fill="transparent"><title>{`${d.label}: ${format(d.value)}`}</title></circle>
          ))}
          {active && selected !== null && (
            <g>
              <line x1={x(selected)} x2={x(selected)} y1={PAD} y2={H - PAD} stroke="currentColor" strokeDasharray="3 4" opacity="0.6" />
              <circle cx={x(selected)} cy={y(active.value)} r="5" fill="currentColor" className="stroke-card" strokeWidth="2" />
            </g>
          )}
        </svg>
        {waveLabel && data.length > 1 && (
          <input
            aria-label={waveLabel}
            aria-valuetext={active ? `${active.label}, ${format(active.value)}` : undefined}
            type="range" min={0} max={data.length - 1} value={selected ?? 0}
            style={{ left: `${100 * PAD / W}%`, width: `${100 * (W - 2 * PAD) / W}%` }}
            className="absolute top-0 h-full cursor-crosshair appearance-none bg-transparent focus-visible:outline focus-visible:outline-primary [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-0 [&::-moz-range-thumb]:w-0 [&::-moz-range-thumb]:opacity-0"
            onFocus={() => setSelected(i => i ?? 0)}
            onChange={e => setSelected(e.currentTarget.valueAsNumber)}
            onBlur={() => setSelected(null)}
            onPointerMove={e => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = (e.clientX - rect.left) / rect.width;
              setSelected(Math.round(Math.min(1, Math.max(0, ratio)) * (data.length - 1)));
            }}
            onPointerLeave={e => { if (e.pointerType === 'mouse' && !e.currentTarget.matches(':focus-visible')) setSelected(null); }}
          />
        )}
      </div>
      <XLabels data={data} />
    </div>
  );
}

/** Barras verticais; a dica nativa mostra rótulo e valor. */
export function BarChart({ data, format = (v) => String(v), className }: { data: Point[]; format?: (v: number) => string; className?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className={cn('text-primary', className)} role="img" aria-label={`Gráfico de barras, valor máximo ${format(max)}`}>
      <div className="mb-1 text-[9px] font-medium text-muted-foreground">máx. {format(max)}</div>
      <div className="flex h-40 items-end justify-around gap-[2px] border-b border-border">
        {data.map((d, i) => (
          <div key={i} className="group flex h-full max-w-[56px] flex-1 items-end" title={`${d.label}: ${format(d.value)}`}>
            <div className={cn('w-full rounded-t-sm bg-current transition-opacity group-hover:opacity-100', d.value ? 'opacity-80' : 'opacity-0')} style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 3 : 0 }} />
          </div>
        ))}
      </div>
      <XLabels data={data} />
    </div>
  );
}

export type Slice = { label: string; value: number; className: string };

/** Rosca com legenda. Cada fatia usa uma classe `text-*` (a cor vem de currentColor). */
export function Donut({ slices, centerLabel, centerValue }: { slices: Slice[]; centerLabel?: string; centerValue?: string }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  const R = 52;
  const C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative h-40 w-40 shrink-0" role="img" aria-label={slices.map((s) => `${s.label}: ${s.value}`).join(', ')}>
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
          <circle cx="70" cy="70" r={R} fill="none" strokeWidth="16" className="stroke-muted" />
          {total > 0 && slices.filter((s) => s.value > 0).map((s) => {
            const len = (s.value / total) * C;
            const el = (
              <circle key={s.label} cx="70" cy="70" r={R} fill="none" strokeWidth="16" stroke="currentColor" className={s.className} strokeDasharray={`${Math.max(len - 1.5, 0)} ${C}`} strokeDashoffset={-offset}>
                <title>{`${s.label}: ${s.value}`}</title>
              </circle>
            );
            offset += len;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-black">{centerValue ?? total}</span>
          {centerLabel && <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">{centerLabel}</span>}
        </div>
      </div>
      <ul className="w-full space-y-2 text-xs">
        {slices.map((s) => (
          <li key={s.label} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-2 font-medium"><span className={cn('h-2.5 w-2.5 rounded-full bg-current', s.className)} />{s.label}</span>
            <span className="font-black tabular-nums">{s.value}{total > 0 && <span className="ml-1.5 font-medium text-muted-foreground">{Math.round((s.value / total) * 100)}%</span>}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Barras horizontais com rótulo e contagem. */
export function HBars({ rows }: { rows: { label: string; value: number; className?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label} className="space-y-1">
          <div className="flex justify-between text-[11px] font-medium"><span>{r.label}</span><span className="font-black tabular-nums">{r.value}</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className={cn('h-full rounded-full bg-current', r.className || 'text-primary')} style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
