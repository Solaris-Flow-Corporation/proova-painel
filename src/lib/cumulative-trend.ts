import type { Point } from './painel-metrics';

/** Pontos da tendência. Cada aumento termina no dia e no total observados. */
export function cumulativeAnchors(data: Point[]) {
  if (data.length < 2) return data.map((_, i) => i);
  const last = data.length - 1;
  const span = Math.ceil(last * 0.12);
  const indices = [0];
  for (let i = 1; i <= last; i++) {
    if (data[i].value === data[i - 1].value) continue;
    // Limita a largura da curva para preservar os trechos longos sem cadastros.
    if (i - span > indices[indices.length - 1]) indices.push(i - span);
    indices.push(i);
  }
  if (indices[indices.length - 1] !== last) indices.push(last);
  return indices;
}

/** Mantém os picos diários e abre espaço para a descida e a subida entre eles. */
export function dailyAnchors(data: Point[]) {
  const last = data.length - 1;
  const span = Math.ceil(last * 0.12);
  const indices: number[] = [];
  for (let i = 0; i <= last; i++) {
    if (data[i].value !== 0) {
      indices.push(i);
      continue;
    }
    const start = i;
    while (i < last && data[i + 1].value === 0) i++;
    const mid = Math.floor((start + i) / 2);
    const left = start === 0 ? start : Math.min(mid, start - 1 + span);
    const right = i === last ? i : Math.max(mid, i + 1 - span);
    indices.push(left);
    if (right > left) indices.push(right);
  }
  return indices;
}
