'use client';

import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { ESTADOS, MAPA_H, MAPA_W } from '@/lib/brasil-estados';

const PROFUNDIDADE = 16; // espessura da "fatia" do mapa, em px
const CAMADAS = 14;
// Estados pequenos: a sigla sai com uma linha de chamada para fora do contorno (x, y da sigla e lado).
const CHAMADAS: Record<string, { x: number; y: number; lado: 'd' | 'e' }> = {
  RN: { x: 514, y: 151, lado: 'd' }, PB: { x: 514, y: 168, lado: 'd' }, PE: { x: 514, y: 185, lado: 'd' },
  AL: { x: 514, y: 201, lado: 'd' }, SE: { x: 514, y: 217, lado: 'd' },
  ES: { x: 450, y: 331, lado: 'd' }, RJ: { x: 434, y: 370, lado: 'd' },
  DF: { x: 316, y: 294, lado: 'e' },
};
const TODOS = ESTADOS.map((e) => e.d).join('');

/** Variação de tom por estado (sempre a mesma), para a divisão entre eles ficar nítida. */
function tom(uf: string) {
  let h = 0;
  for (const c of uf) h = (h * 31 + c.charCodeAt(0)) % 997;
  return 38 + (h % 9) * 1.6; // luminosidade 38–51%
}

/**
 * Mapa do Brasil em 3D com a divisão dos estados: várias camadas empilhadas no eixo Z (a lateral)
 * e, por cima, a face com cada estado. A inclinação e a perspectiva vêm do CSS.
 */
export function Brasil3D({ className = '' }: { className?: string }) {
  // Destaque do estado: o mouse passa por cima (PC) ou o dedo toca (celular); tocar de novo desfaz.
  const [ativo, setAtivo] = useState<string | null>(null);
  const atual = ESTADOS.find((e) => e.uf === ativo);
  // Giro: arrastar (dedo ou mouse) gira o mapa; antes do primeiro toque ele balança sozinho, devagar.
  const palco = useRef<HTMLDivElement>(null);
  const g = useRef({ rx: 42, rz: -14, vel: 0, auto: true, down: false, arrastando: false, moveu: false, sx: 0, sy: 0, lx: 0, ly: 0 });
  const aplicar = () => {
    if (palco.current) palco.current.style.transform = `rotateX(${g.current.rx}deg) rotateZ(${g.current.rz}deg) scale(1.1)`;
  };
  useEffect(() => {
    aplicar();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const loop = (t: number) => {
      const s = g.current;
      if (s.auto) {
        s.rz = -14 + 8 * Math.sin(t / 2600);
        s.rx = 42 + 3 * Math.sin(t / 3300 + 1);
        aplicar();
      } else if (!s.down && Math.abs(s.vel) > 0.02) {
        s.rz = Math.max(-75, Math.min(45, s.rz + s.vel));
        s.vel *= 0.92; // inércia depois de soltar
        aplicar();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  const aoApertar = (e: RPointerEvent<HTMLDivElement>) => {
    const s = g.current;
    s.down = true; s.arrastando = false; s.moveu = false; s.vel = 0;
    s.sx = s.lx = e.clientX; s.sy = s.ly = e.clientY;
  };
  const aoMover = (e: RPointerEvent<HTMLDivElement>) => {
    const s = g.current;
    if (!s.down) return;
    if (!s.arrastando) {
      if (Math.hypot(e.clientX - s.sx, e.clientY - s.sy) < 6) return;
      s.arrastando = true; s.moveu = true; s.auto = false;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    }
    const dx = e.clientX - s.lx;
    s.vel = dx * 0.3;
    s.rz = Math.max(-75, Math.min(45, s.rz + dx * 0.3));
    if (e.pointerType === 'mouse') s.rx = Math.max(20, Math.min(70, s.rx - (e.clientY - s.ly) * 0.3));
    s.lx = e.clientX; s.ly = e.clientY;
    aplicar();
  };
  const aoSoltar = (e: RPointerEvent<HTMLDivElement>) => {
    const s = g.current;
    s.down = false;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    setTimeout(() => { s.moveu = false; }, 0);
  };
  const viewBox = `0 0 ${MAPA_W} ${MAPA_H}`;
  const camada = 'absolute inset-0 h-full w-full pointer-events-none';
  return (
    <div
      className={`brasil3d-cena ${className}`}
      role="img"
      aria-label="Mapa do Brasil em 3D, dividido por estados"
      onPointerDown={aoApertar}
      onPointerMove={aoMover}
      onPointerUp={aoSoltar}
      onPointerCancel={aoSoltar}
      onClickCapture={(e) => { if (g.current.moveu) { e.stopPropagation(); e.preventDefault(); } }}
    >
      {/* forma única reaproveitada pelas camadas da lateral */}
      <svg width="0" height="0" className="absolute" aria-hidden>
        <defs><path id="brasil-forma" d={TODOS} /></defs>
      </svg>
      <div ref={palco} className="brasil3d-palco">
        {/* brilho no chão */}
        <div className="absolute inset-[6%] rounded-full bg-primary/40 blur-3xl" style={{ transform: `translateZ(${-PROFUNDIDADE - 6}px)` }} />
        {/* lateral */}
        {Array.from({ length: CAMADAS }, (_, i) => {
          const t = i / (CAMADAS - 1);
          const l = 26 - t * 17; // mais escuro para baixo
          return (
            <svg key={i} viewBox={viewBox} className={camada} style={{ transform: `translateZ(${-(t * PROFUNDIDADE).toFixed(2)}px)` }} aria-hidden>
              <use href="#brasil-forma" fill={`hsl(18 80% ${l.toFixed(1)}%)`} />
            </svg>
          );
        })}
        {/* face de cima: um grupo por estado */}
        <svg viewBox={viewBox} className="absolute inset-0 h-full w-full" style={{ transform: 'translateZ(1px)' }}>
          <defs>
            <linearGradient id="brasil-brilho" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity=".28" />
              <stop offset=".55" stopColor="#fff" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity=".22" />
            </linearGradient>
          </defs>
          {ESTADOS.map((e) => (
            <g
              key={e.uf}
              className={`brasil3d-uf${ativo === e.uf ? ' is-ativo' : ''}`}
              onPointerEnter={(ev) => { if (ev.pointerType === 'mouse') setAtivo(e.uf); }}
              onPointerLeave={(ev) => { if (ev.pointerType === 'mouse') setAtivo(null); }}
              onClick={() => setAtivo((a) => (a === e.uf ? null : e.uf))}
            >
              <path d={e.d} fill={`hsl(24 95% ${tom(e.uf).toFixed(1)}%)`} stroke="rgba(255,240,225,.7)" strokeWidth=".9" strokeLinejoin="round" fillRule="evenodd" />
              <path d={e.d} fill="url(#brasil-brilho)" pointerEvents="none" fillRule="evenodd" />
            </g>
          ))}
          {ESTADOS.map((e) => {
            const ch = CHAMADAS[e.uf];
            const estilo = { paintOrder: 'stroke', stroke: 'rgba(60,20,0,.55)', strokeWidth: 2 } as const;
            if (!ch) {
              return (
                <text key={`t-${e.uf}`} x={e.x} y={e.y} textAnchor="middle" dominantBaseline="central" fontSize="9.5" fontWeight="800" fill="#fff" fillOpacity=".92" pointerEvents="none" style={estilo}>
                  {e.uf}
                </text>
              );
            }
            const dir = ch.lado === 'd' ? 1 : -1;
            return (
              <g key={`t-${e.uf}`} pointerEvents="none">
                <line x1={e.x} y1={e.y} x2={ch.x - 2 * dir} y2={ch.y} stroke="#fff" strokeOpacity=".8" strokeWidth=".8" />
                <circle cx={e.x} cy={e.y} r="1.6" fill="#fff" />
                <text x={ch.x} y={ch.y} textAnchor={ch.lado === 'd' ? 'start' : 'end'} dominantBaseline="central" fontSize="9" fontWeight="800" fill="#fff" style={estilo}>
                  {e.uf}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-9 items-end justify-center">
        <span className={`rounded-full border border-white/20 bg-black/50 px-3 py-1 text-xs font-bold text-white backdrop-blur transition-opacity ${atual ? 'opacity-100' : 'opacity-70'}`}>
          {atual ? `${atual.nome} · ${atual.uf}` : 'Arraste para girar · toque num estado'}
        </span>
      </div>
    </div>
  );
}
