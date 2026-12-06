import { BarChart3, TrendingUp, MapPin } from 'lucide-react';

/** Contorno aproximado do Brasil [longitude, latitude]; os pontos do mapa nascem daqui. */
const BRASIL: [number, number][] = [
  [-51.6, 4.3], [-50.0, 1.8], [-48.5, -0.2], [-47.0, -0.7], [-44.5, -2.3], [-41.5, -2.9], [-38.5, -3.7], [-35.5, -5.2],
  [-34.8, -7.2], [-35.2, -9.0], [-37.0, -11.0], [-38.5, -13.0], [-39.0, -15.8], [-39.7, -18.5], [-40.5, -21.0], [-41.0, -22.0],
  [-42.0, -23.0], [-44.5, -23.3], [-46.5, -24.0], [-48.5, -26.0], [-48.7, -28.0], [-50.0, -30.0], [-52.0, -32.2], [-53.4, -33.7],
  [-53.5, -32.5], [-55.5, -30.8], [-57.6, -30.2], [-56.0, -28.3], [-54.0, -27.2], [-53.7, -26.0], [-54.6, -25.5], [-54.3, -24.0],
  [-55.0, -23.8], [-55.6, -22.0], [-57.9, -22.1], [-58.2, -20.2], [-57.8, -19.0], [-58.2, -17.5], [-60.2, -16.3], [-60.2, -15.0],
  [-61.5, -14.0], [-65.0, -11.8], [-65.4, -9.8], [-68.0, -10.9], [-70.5, -11.0], [-72.5, -9.5], [-73.5, -7.5], [-72.0, -5.0],
  [-70.0, -4.2], [-69.9, -2.5], [-69.5, -1.0], [-70.0, 0.5], [-69.5, 1.5], [-67.5, 2.2], [-66.8, 1.2], [-65.0, 1.2],
  [-64.0, 2.5], [-62.5, 3.8], [-60.5, 5.2], [-60.0, 4.5], [-59.8, 1.8], [-57.5, 1.8], [-55.0, 2.3], [-53.5, 2.3],
];

const W = 520, H = 560, LON0 = -74.5, LON1 = -33.5, LAT0 = 5.6, LAT1 = -34.2;
const px = (lon: number) => ((lon - LON0) / (LON1 - LON0)) * W;
const py = (lat: number) => ((LAT0 - lat) / (LAT0 - LAT1)) * H;

function inside(lon: number, lat: number) {
  let c = false;
  for (let i = 0, j = BRASIL.length - 1; i < BRASIL.length; j = i++) {
    const [xi, yi] = BRASIL[i], [xj, yj] = BRASIL[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

const DOTS: { x: number; y: number; r: number; tw: boolean; d: number }[] = [];
for (let lat = 5.2; lat > -34; lat -= 0.78) {
  for (let lon = -74; lon < -34; lon += 0.78) {
    if (!inside(lon, lat)) continue;
    const h = Math.abs(Math.sin(lon * 12.9898 + lat * 78.233) * 43758.5453) % 1;
    DOTS.push({ x: px(lon), y: py(lat), r: 1.5 + h * 0.9, tw: h > 0.86, d: h * 6 });
  }
}

const CITIES: { name: string; lon: number; lat: number }[] = [
  { name: 'Fortaleza', lon: -38.5, lat: -3.7 }, { name: 'Brasília', lon: -47.9, lat: -15.8 },
  { name: 'São Paulo', lon: -46.6, lat: -23.5 }, { name: 'Manaus', lon: -60.0, lat: -3.1 }, { name: 'Porto Alegre', lon: -51.2, lat: -30.0 },
];
const P = Object.fromEntries(CITIES.map((c) => [c.name, [px(c.lon), py(c.lat)] as const]));
const arc = (a: readonly [number, number], b: readonly [number, number], lift = 70) =>
  `M${a[0]} ${a[1]} Q${(a[0] + b[0]) / 2} ${Math.min(a[1], b[1]) - lift} ${b[0]} ${b[1]}`;

export function LoginShowcase() {
  return (
    <div aria-hidden={false} className="relative order-first flex flex-col justify-between gap-4 overflow-hidden bg-[#06090b] p-6 text-white sm:p-10 lg:order-none lg:p-12 xl:p-16">
      {/* brilhos */}
      <div className="pointer-events-none absolute -top-32 left-1/2 h-[30rem] w-[30rem] -translate-x-1/2 rounded-full bg-primary/25 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-24 h-[28rem] w-[28rem] rounded-full bg-primary/15 blur-[130px]" />
      {/* horizonte do globo */}
      <svg className="pointer-events-none absolute inset-x-0 bottom-0 h-[70%] w-full" viewBox="0 0 800 560" preserveAspectRatio="none" fill="none">
        <defs>
          <linearGradient id="horizon" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="hsl(var(--primary))" stopOpacity="0" />
            <stop offset=".5" stopColor="hsl(var(--primary))" stopOpacity=".9" />
            <stop offset="1" stopColor="hsl(var(--primary))" stopOpacity="0" />
          </linearGradient>
        </defs>
        <ellipse cx="400" cy="640" rx="620" ry="470" stroke="url(#horizon)" strokeWidth="2" />
        <ellipse cx="400" cy="660" rx="560" ry="430" stroke="hsl(var(--primary))" strokeOpacity=".12" />
      </svg>

      <div className="login-rise relative z-10 max-w-md">
        <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-white/70 backdrop-blur">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Proova AI · Painel interno
        </p>
        <h2 className="text-2xl sm:text-3xl xl:text-4xl font-black leading-tight tracking-tight">
          Growth, métricas e clientes <span className="text-primary">em um só lugar.</span>
        </h2>
        <p className="mt-2 hidden text-sm text-white/60 sm:block lg:mt-3">Acompanhe o funil, os cadastros e o suporte do Proova AI em todo o Brasil.</p>
      </div>

      {/* mapa de pontos */}
      <svg className="relative z-10 mx-auto my-2 h-60 w-full max-w-[26rem] sm:h-72 lg:my-4 lg:h-auto lg:flex-1 lg:min-h-0" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Mapa do Brasil em pontos">
        {DOTS.map((d, i) => (
          <circle key={i} cx={d.x} cy={d.y} r={d.r} fill="hsl(var(--primary))" opacity={d.tw ? undefined : 0.55} className={d.tw ? 'login-twinkle' : undefined} style={d.tw ? { animationDelay: `${d.d}s` } : undefined} />
        ))}
        {[['Fortaleza', 'Brasília'], ['Brasília', 'São Paulo'], ['Manaus', 'Brasília'], ['São Paulo', 'Porto Alegre']].map(([a, b], i) => (
          <path key={i} d={arc(P[a], P[b], 60 + i * 12)} stroke="hsl(var(--primary))" strokeOpacity=".7" strokeWidth="1.4" className="login-arc" style={{ animationDelay: `${i * -2}s` }} />
        ))}
        {CITIES.map((c, i) => (
          <g key={c.name}>
            <circle className="login-ring" cx={P[c.name][0]} cy={P[c.name][1]} r="9" fill="none" stroke="hsl(var(--primary))" strokeWidth="1.5" style={{ animationDelay: `${i * 0.5}s` }} />
            <circle cx={P[c.name][0]} cy={P[c.name][1]} r="4" fill="#fff" />
            <circle cx={P[c.name][0]} cy={P[c.name][1]} r="2.2" fill="hsl(var(--primary))" />
          </g>
        ))}
      </svg>

      <div className="relative z-10 flex flex-wrap gap-2 text-[11px] lg:gap-3 font-bold text-white/70">
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 backdrop-blur"><BarChart3 className="h-4 w-4 text-primary" /> Funil de growth</span>
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 backdrop-blur"><TrendingUp className="h-4 w-4 text-primary" /> Métricas em tempo real</span>
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 backdrop-blur"><MapPin className="h-4 w-4 text-primary" /> Clientes</span>
      </div>
    </div>
  );
}
