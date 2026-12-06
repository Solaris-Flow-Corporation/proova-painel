'use client';

import { useState } from 'react';
import { ESTADOS, MAPA_H, MAPA_W } from '@/lib/brasil-estados';

const PROFUNDIDADE = 16; // espessura da "fatia" do mapa, em px
const CAMADAS = 14;
// Estados pequenos demais para caber a sigla (o nome aparece ao passar o mouse).
const SEM_SIGLA = new Set(['DF', 'SE', 'AL', 'RN', 'PB', 'ES', 'RJ']);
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
  const viewBox = `0 0 ${MAPA_W} ${MAPA_H}`;
  const camada = 'absolute inset-0 h-full w-full pointer-events-none';
  return (
    <div className={`brasil3d-cena ${className}`} role="img" aria-label="Mapa do Brasil em 3D, dividido por estados">
      {/* forma única reaproveitada pelas camadas da lateral */}
      <svg width="0" height="0" className="absolute" aria-hidden>
        <defs><path id="brasil-forma" d={TODOS} /></defs>
      </svg>
      <div className="brasil3d-palco">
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
          {ESTADOS.filter((e) => !SEM_SIGLA.has(e.uf)).map((e) => (
            <text key={`t-${e.uf}`} x={e.x} y={e.y} textAnchor="middle" dominantBaseline="central" fontSize="9.5" fontWeight="800" fill="#fff" fillOpacity=".92" pointerEvents="none" style={{ paintOrder: 'stroke', stroke: 'rgba(60,20,0,.55)', strokeWidth: 2 }}>
              {e.uf}
            </text>
          ))}
        </svg>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-9 items-end justify-center">
        <span className={`rounded-full border border-white/20 bg-black/50 px-3 py-1 text-xs font-bold text-white backdrop-blur transition-opacity ${atual ? 'opacity-100' : 'opacity-70'}`}>
          {atual ? `${atual.nome} · ${atual.uf}` : 'Toque em um estado'}
        </span>
      </div>
    </div>
  );
}
