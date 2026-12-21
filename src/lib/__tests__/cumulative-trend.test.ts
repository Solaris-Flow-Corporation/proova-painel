import test from 'node:test';
import assert from 'node:assert/strict';
import { cumulativeAnchors, dailyAnchors } from '../cumulative-trend';

const points = (values: number[]) => values.map((value, i) => ({ label: String(i), value }));

test('90 dias com dois aumentos mantêm as datas reais e permitem curvas largas', () => {
  const data = points(Array.from({ length: 90 }, (_, i) => Number(i >= 47) + Number(i >= 54)));
  assert.deepEqual(cumulativeAnchors(data), [0, 36, 47, 54, 89]);
  assert.equal(data[46].value, 0);
  assert.equal(data[53].value, 1);
});

test('séries vazias, constantes e aumentos consecutivos preservam os extremos', () => {
  assert.deepEqual(cumulativeAnchors([]), []);
  assert.deepEqual(cumulativeAnchors(points([1])), [0]);
  assert.deepEqual(cumulativeAnchors(points([2, 2, 2])), [0, 2]);
  assert.deepEqual(cumulativeAnchors(points([0, 1, 3, 4])), [0, 1, 2, 3]);
});

test('cadastros isolados têm curvas nos dois lados e preservam os dias de pico', () => {
  const data = points(Array.from({ length: 90 }, (_, i) => Number(i === 47 || i === 54)));
  assert.deepEqual(dailyAnchors(data), [0, 36, 47, 50, 54, 65, 89]);
  assert.deepEqual(dailyAnchors(points([0, 0, 0])), [0, 2]);
  assert.deepEqual(dailyAnchors(points([2, 0, 1])), [0, 1, 2]);
});
