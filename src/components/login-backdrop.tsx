import { BarChart3, TrendingUp, MapPin, Map as MapIcon, Rocket, LineChart, Target, Users, Globe2, Compass, PieChart, Activity, Navigation, Layers } from 'lucide-react';

/** Curvas de nível (mapa topográfico) geradas na hora: círculos deformados por senos, sempre iguais. */
function contour(cx: number, cy: number, r: number, seed: number) {
  const pts: string[] = [];
  const n = 72;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + 0.12 * Math.sin(a * 3 + seed) + 0.07 * Math.sin(a * 5 - seed * 1.7) + 0.04 * Math.cos(a * 8 + seed);
    pts.push(`${i === 0 ? 'M' : 'L'}${(cx + Math.cos(a) * r * k).toFixed(1)} ${(cy + Math.sin(a) * r * k * 0.8).toFixed(1)}`);
  }
  return pts.join(' ') + 'Z';
}

const MAPS = [
  { cx: 220, cy: 200, seed: 0.6, rs: [40, 80, 120, 160, 200, 240, 280] },
  { cx: 980, cy: 640, seed: 2.1, rs: [40, 85, 130, 175, 220, 265, 310] },
  { cx: 640, cy: 380, seed: 4.2, rs: [60, 110, 160, 210] },
];

// [Ícone, esquerda %, topo %, tamanho px, atraso s, rotação graus]
const ICONS: [typeof BarChart3, number, number, number, number, number][] = [
  [BarChart3, 6, 14, 54, 0, -8], [TrendingUp, 18, 72, 64, 1.2, 6], [MapPin, 30, 28, 40, 0.6, 0],
  [Rocket, 84, 16, 58, 2, 12], [LineChart, 72, 78, 66, 0.3, -4], [Target, 90, 52, 46, 1.6, 0],
  [Users, 8, 48, 44, 2.4, 0], [Globe2, 60, 10, 52, 0.9, 0], [MapIcon, 46, 84, 60, 1.9, -6],
  [Compass, 24, 90, 38, 0.4, 14], [PieChart, 80, 86, 42, 2.8, 0], [Activity, 50, 4, 36, 1.4, 0],
  [Navigation, 94, 32, 34, 0.2, 20], [Layers, 36, 58, 36, 2.2, 0], [MapPin, 68, 50, 34, 1.1, 0],
];

export function LoginBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden bg-background">
      {/* brilho da marca */}
      <div className="absolute -top-40 -left-40 h-[34rem] w-[34rem] rounded-full bg-primary/25 blur-[120px]" />
      <div className="absolute -bottom-48 -right-32 h-[36rem] w-[36rem] rounded-full bg-primary/20 blur-[130px]" />
      {/* grade */}
      <div
        className="absolute inset-0 opacity-[0.07] dark:opacity-[0.09]"
        style={{
          backgroundImage: 'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
          backgroundSize: '44px 44px',
          maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)',
        }}
      />
      {/* mapas sobre mapas */}
      <svg className="absolute inset-0 h-full w-full text-primary" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" fill="none">
        {MAPS.map((m, i) => (
          <g key={i} className="login-drift" style={{ animationDelay: `${i * -6}s` }}>
            {m.rs.map((r, j) => (
              <path key={j} d={contour(m.cx, m.cy, r, m.seed + j * 0.25)} stroke="currentColor" strokeWidth="1.2" opacity={0.22 - j * 0.02} />
            ))}
          </g>
        ))}
        {/* linha de crescimento */}
        <path d="M0 700 C 180 660, 260 720, 420 600 S 700 560, 820 430 S 1060 300, 1200 190" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity="0.35" className="login-draw" />
        <path d="M0 700 C 180 660, 260 720, 420 600 S 700 560, 820 430 S 1060 300, 1200 190 V 800 H 0 Z" fill="currentColor" opacity="0.05" />
        {[[420, 600], [820, 430], [1060, 300]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="6" fill="currentColor" opacity="0.5" />
        ))}
      </svg>
      {/* ícones flutuando */}
      {ICONS.map(([Icon, left, top, size, delay, rot], i) => (
        <Icon
          key={i}
          strokeWidth={1.25}
          className="login-float absolute text-primary/25 dark:text-primary/30"
          style={{ left: `${left}%`, top: `${top}%`, width: size, height: size, animationDelay: `${delay}s`, ['--rot' as string]: `${rot}deg` }}
        />
      ))}
    </div>
  );
}
