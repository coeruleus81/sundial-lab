import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { PLANETS, CITIES, DEG } from '../physics/constants.js';
import { orbitElements, simulateOrbit, keplerState, conservationCheck } from '../physics/orbit.js';
import { eclipticToEquatorial } from '../physics/coords.js';
import { simulateYear, transitOnDay, sunAt } from '../physics/simulate.js';
import { createApp } from '../server/app.js';

const city = CITIES[0]; // 대전
const P = (over = {}) => ({ ...PLANETS.earth, ...city, method: 'verlet', dt: 0.01, ...over });
const earth = simulateYear(P());
const doy = (m, d) => Math.round((Date.UTC(2026, m - 1, d) - Date.UTC(2026, 0, 1)) / 864e5); // 0-based

test('T1: e=0, ε=0 → |EoT| < 0.01초', () => {
  const r = simulateYear(P({ e: 0, epsDeg: 0 }));
  const mx = Math.max(...r.eot.map(Math.abs)) * 60;
  assert.ok(mx < 0.01, `max |EoT| = ${mx} s`);
});

test('T2: 케플러 vs Verlet(dt=0.01) 1년 후 각도 차 < 1″', () => {
  const el = orbitElements(PLANETS.earth);
  const o = simulateOrbit(el, { method: 'verlet', dt: 0.01, tStart: el.tp, tEnd: el.tp + el.T + 1 });
  const t = el.tp + el.T, [x, y] = o.sample(t), k = keplerState(t, el);
  const d = Math.abs(Math.atan2(y, x) - Math.atan2(k.y, k.x)) / DEG * 3600;
  assert.ok(d < 1, `${d}″`);
});

test('T3: Verlet 10년 에너지·각운동량 상대 변화 < 1e-8', () => {
  const { dE, dL } = conservationCheck(orbitElements(PLANETS.earth), 'verlet', 0.01, 10);
  assert.ok(dE < 1e-8, `dE=${dE}`);
  assert.ok(dL < 1e-8, `dL=${dL}`);
});

test('T4: 극값 — 11월 초 ≈ +16.4분, 2월 중순 ≈ −14.2분 (±0.5분)', () => {
  const e = [...earth.eot];
  const iMax = e.indexOf(Math.max(...e.slice(280, 330))), iMin = e.indexOf(Math.min(...e.slice(20, 70)));
  assert.ok(Math.abs(e[iMax] - 16.4) <= 0.5, `max ${e[iMax]} @${iMax}`);
  assert.ok(Math.abs(e[iMin] + 14.2) <= 0.5, `min ${e[iMin]} @${iMin}`);
  assert.ok(Math.abs(iMax - doy(11, 3)) <= 7 && Math.abs(iMin - doy(2, 11)) <= 7, `dates ${iMax}, ${iMin}`);
});

test('T5: 0점 — 4/15, 6/13, 9/1, 12/25 근처 (±3일)', () => {
  const z = [];
  for (let k = 1; k < earth.N; k++) if (Math.sign(earth.eot[k]) !== Math.sign(earth.eot[k - 1])) z.push(k);
  const want = [doy(4, 15), doy(6, 13), doy(9, 1), doy(12, 25)];
  assert.equal(z.length, 4, `zeros ${z}`);
  want.forEach((w, i) => assert.ok(Math.abs(z[i] - w) <= 3, `zero ${z[i]} vs ${w}`));
});

test('T6: 경로 A vs 경로 B RMS 차이 < 5초', () => {
  assert.ok(earth.transits.length >= 364, `transits ${earth.transits.length}`);
  assert.ok(earth.rmsSec < 5, `rms ${earth.rmsSec}s`);
});

test('T7: 태양 황경 ≈ 282.9° 일 때 지구-태양 거리 최소 (180° 함정)', () => {
  const r = [...earth.dist], i = r.indexOf(Math.min(...r));
  const lam = ((earth.lambda[i] / DEG) % 360 + 360) % 360;
  assert.ok(Math.abs(lam - 282.947) < 1.5, `λ=${lam} @day ${i}`);
  assert.ok(i <= 5, `perihelion day ${i}`); // 1월 초
});

test('T8: 분점·지점 적위 (λ=0,90,180,270 → 0, +ε, 0, −ε)', () => {
  const eps = 23.44 * DEG;
  [[0, 0], [90, eps], [180, 0], [270, -eps]].forEach(([l, d]) =>
    assert.ok(Math.abs(eclipticToEquatorial(l * DEG, eps).dec - d) < 1e-12));
});

test('T9: 대전 남중 — 11/3 ≈ 12:13~12:15, 2/11 ≈ 12:44~12:45 KST', () => {
  const a = transitOnDay(earth, doy(11, 3)) * 60, b = transitOnDay(earth, doy(2, 11)) * 60;
  assert.ok(a >= 12 * 60 + 13 && a <= 12 * 60 + 15, `11/3 ${a / 60}`);
  assert.ok(b >= 12 * 60 + 44 && b <= 12 * 60 + 45.5, `2/11 ${b / 60}`);
});

test('정확도: Spencer 근사식 대비 최대 오차 ≤ 1분, 1년 계산 < 100ms', () => {
  const mx = Math.max(...earth.eot.map((v, k) => Math.abs(v - earth.spencer[k])));
  assert.ok(mx <= 1, `max diff ${mx} min`);
  const t0 = performance.now(); simulateYear(P()); assert.ok(performance.now() - t0 < 100);
});

test('RK4 도 케플러와 일치, 근일점 시작 상태 일치', () => {
  const r = simulateYear(P({ method: 'rk4' }));
  assert.ok(Math.max(...r.eot.map((v, k) => Math.abs(v - earth.eot[k]))) * 60 < 0.1);
  const m = earth.model, s = sunAt(m, m.el.tp);
  assert.ok(Math.abs(s.r - m.el.a * (1 - m.el.e)) < 1e-12);
});

test('T10: API 입력 검증 (e = 1.2 → 400) 및 저장·조회', async () => {
  const app = createApp({ dataFile: path.join(os.tmpdir(), `sundial-test-${process.pid}.json`) });
  const srv = app.listen(0); await new Promise((r) => srv.once('listening', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const post = (b) => fetch(`${base}/api/experiments`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
    assert.equal((await post({ e: 1.2, epsDeg: 23.44, varpiDeg: 100 })).status, 400);
    assert.equal((await post({ e: 0.1, epsDeg: 95, varpiDeg: 100 })).status, 400);
    const ok = await post({ e: 0.1, epsDeg: 23.44, varpiDeg: 100, memo: '테스트' });
    assert.equal(ok.status, 201);
    const { id } = await ok.json();
    const got = await (await fetch(`${base}/api/experiments/${id}`)).json();
    assert.equal(got.e, 0.1);
    const ref = await (await fetch(`${base}/api/reference/eot?year=2026`)).json();
    assert.equal(ref.eot.length, 365);
    assert.equal((await fetch(`${base}/api/presets`)).status, 200);
  } finally { srv.close(); }
});
