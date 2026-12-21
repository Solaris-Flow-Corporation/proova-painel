/**
 * Troca de tema com a "tinta" espalhando a partir do botão (View Transitions API).
 * O tema novo aparece dentro de uma mancha orgânica (círculo central + gomos na borda + pingos à frente) que cresce até cobrir a tela.
 * Sem suporte do navegador, ou com "reduzir movimento" ligado, o tema troca na hora.
 */

const STYLE_ID = 'proova-tinta-css';
const DURATION = 900;
let running = false;

const circle = (cx: number, cy: number, r: number) => {
  const R = Math.max(0, r);
  if (R < 0.5) return '';
  const f = (n: number) => n.toFixed(1);
  // Todos os círculos no mesmo sentido: a união delas vira a mancha (regra de preenchimento "nonzero").
  return `M${f(cx - R)} ${f(cy)}a${f(R)} ${f(R)} 0 1 0 ${f(2 * R)} 0a${f(R)} ${f(R)} 0 1 0 ${f(-2 * R)} 0Z`;
};

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = STYLE_ID;
  st.textContent = `
::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal}
::view-transition-old(root){z-index:1}
/* A animação "vazia" só existe para a transição durar o mesmo tempo da tinta; o recorte vem de --tinta. */
::view-transition-new(root){z-index:2;clip-path:var(--tinta);animation:proova-tinta-hold ${DURATION + 100}ms linear both}
@keyframes proova-tinta-hold{from{opacity:1}to{opacity:1}}`;
  document.head.appendChild(st);
}

export function changeThemeWithInk(origin: { x: number; y: number }, apply: () => void) {
  const doc = document as any;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (running || reduce || typeof doc.startViewTransition !== 'function') { apply(); return; }
  running = true;
  ensureStyle();
  const root = document.documentElement;
  const { x: ox, y: oy } = origin;
  const w = window.innerWidth, h = window.innerHeight;
  const longe = Math.max(Math.hypot(ox, oy), Math.hypot(w - ox, oy), Math.hypot(ox, h - oy), Math.hypot(w - ox, h - oy));
  const gomos = Array.from({ length: 16 }, (_, i) => ({ a: (i / 16) * Math.PI * 2 + Math.random() * 0.3, f: Math.random() * 6, t: 0.18 + Math.random() * 0.14 }));
  const pingos = Array.from({ length: 14 }, () => ({ a: Math.random() * Math.PI * 2, d: longe * (0.25 + Math.random() * 0.8), r: 2 + Math.random() * 6, ini: Math.random() * 0.35 }));
  root.style.setProperty('--tinta', `circle(0px at ${ox}px ${oy}px)`);

  const vt = doc.startViewTransition(() => apply());
  const done = () => { root.style.removeProperty('--tinta'); running = false; };
  vt.ready.then(() => {
    const t0 = performance.now();
    const quadro = (agora: number) => {
      const t = Math.min(1, (agora - t0) / DURATION);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const R = e * longe * 1.2;
      let d = circle(ox, oy, R);
      for (const o of gomos) {
        const dist = R * (0.86 + 0.08 * Math.sin(o.f + t * 9));
        const rr = R * (o.t + 0.05 * Math.sin(o.f * 2 + t * 7));
        d += circle(ox + Math.cos(o.a) * dist, oy + Math.sin(o.a) * dist, rr);
      }
      for (const o of pingos) {
        const q = Math.min(1, Math.max(0, (t - o.ini) / 0.3));
        const voo = 1 - Math.pow(1 - q, 3);
        if (q > 0) d += circle(ox + Math.cos(o.a) * o.d * voo, oy + Math.sin(o.a) * o.d * voo, o.r * (0.4 + 0.6 * voo));
      }
      root.style.setProperty('--tinta', d ? `path('${d}')` : `circle(0px at ${ox}px ${oy}px)`);
      if (t < 1) requestAnimationFrame(quadro);
    };
    requestAnimationFrame(quadro);
  }).catch(done);
  vt.finished.then(done, done);
}
