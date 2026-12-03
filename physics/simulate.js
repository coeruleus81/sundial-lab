/** 엔진 조립: 궤도 → 좌표 → 시간 체계 → 남중 탐지. 모든 뷰는 이 출력만 사용한다. */
import { DEG, TWO_PI } from './constants.js';
import { orbitElements, simulateOrbit, keplerState } from './orbit.js';
import { eclipticToEquatorial, sunLongitude, altAz } from './coords.js';
import { meanSunRA, eotRad, radToMin, wrapPi, zoneHours, mod } from './time.js';
import { findTransits, eotFromTransits, meanHourAngle } from './rotation.js';
import { spencerEoT } from './reference.js';

const now = () => (typeof performance !== 'undefined' ? performance : Date).now();

/**
 * @param {{a,e,epsDeg,varpiDeg,siderealDay,tEq,method?,dt?}} p  siderealDay [day]
 * @returns model: omega [rad/day], D = 평균태양일 [day], N = 1년의 태양일 수
 */
export function buildModel(p) {
  const el = orbitElements(p);
  const eps = p.epsDeg * DEG;
  const omega = TWO_PI / p.siderealDay;
  const D = TWO_PI / (omega - el.n);
  const N = Math.floor(el.T / D + 1e-9);
  // 그리니치 평균태양 시간각이 t=0 에서 π (UT 자정) 가 되도록 θ0 를 정한다
  const theta0 = meanSunRA(0, el) + Math.PI;
  const orbit = simulateOrbit(el, { method: p.method || 'verlet', dt: p.dt || 0.01, tStart: -2 * D, tEnd: (N + 2) * D });
  return { p, el, eps, omega, D, N, theta0, orbit };
}

/** 시각 t [day] 의 태양 상태 (지심) */
export function sunAt(m, t) {
  const [x, y] = m.orbit.sample(t);
  const lambda = sunLongitude(x, y);
  const { ra, dec } = eclipticToEquatorial(lambda, m.eps);
  const raMean = meanSunRA(t, m.el);
  return { x, y, r: Math.hypot(x, y), lambda, ra, dec, raMean, eot: eotRad(raMean, ra) };
}

/** 관측자(lat, lon, tz [deg]) 에서 본 태양. 시각 [h]: ast 시태양시, lmt 지방평균태양시, zone 표준시 */
export function observe(m, t, lat, lon, tz) {
  const s = sunAt(m, t);
  const H = wrapPi(m.theta0 + m.omega * t + lon * DEG - s.ra);
  const { alt, az } = altAz(H, s.dec, lat * DEG);
  return { ...s, H, alt, az, ast: mod(12 + (H / TWO_PI) * 24, 24),
    lmt: zoneHours(t, m.D, lon), zone: zoneHours(t, m.D, tz) };
}

/** 표준시 날짜 인덱스 day, 시각 hour [h] → t [day] */
export const tOfDay = (m, day, hour, tz) => (day + (hour - tz / 15) / 24) * m.D;

/**
 * 1년 시뮬레이션. 매일 표준시 12:00 에 샘플링(경로 A)하고, 남중을 직접 탐지(경로 B)한다.
 * @param {object} p 궤도·자전 파라미터 + lat, lon, tz [deg], calendar
 */
export function simulateYear(p) {
  const t0 = now();
  const m = buildModel(p), N = m.N;
  const A = () => new Float64Array(N);
  const r = { model: m, N, eot: A(), ecc: A(), obl: A(), cross: A(), dec: A(), lambda: A(), ra: A(),
    x: A(), y: A(), dist: A(), alt: A(), az: A(), t: A(), spencer: null };
  for (let k = 0; k < N; k++) {
    const t = tOfDay(m, k, 12, p.tz), o = observe(m, t, p.lat, p.lon, p.tz);
    r.t[k] = t; r.eot[k] = radToMin(o.eot);
    r.ecc[k] = radToMin(wrapPi(o.raMean - o.lambda));                                  // 중심차 효과
    r.obl[k] = radToMin(wrapPi(o.raMean - eclipticToEquatorial(o.raMean, m.eps).ra)); // 투영 효과(평균황경에 적용)
    r.cross[k] = r.eot[k] - r.ecc[k] - r.obl[k];                                       // 교차항
    r.dec[k] = o.dec; r.lambda[k] = o.lambda; r.ra[k] = o.ra;
    r.x[k] = o.x; r.y[k] = o.y; r.dist[k] = o.r; r.alt[k] = o.alt; r.az[k] = o.az;
  }
  if (p.calendar) r.spencer = Float64Array.from({ length: N }, (_, k) => spencerEoT(k + 1, 12 - p.tz / 15));

  // ── 경로 B: 자전하는 지구에서 남중 순간 탐지 ──
  const lon = p.lon * DEG;
  const H = (t) => wrapPi(m.theta0 + m.omega * t + lon - sunAt(m, t).ra);
  const tr = findTransits(H, 0, N * m.D, m.D / 20);
  const eot0 = radToMin(-meanHourAngle(m, tr[0], lon)); // 남중 순간 AST = 12h → EoT = −H_m
  const B = eotFromTransits(tr, m.D, eot0);
  const eotA = Float64Array.from(tr, (t) => radToMin(sunAt(m, t).eot));
  let ss = 0, mx = 0;
  for (let k = 0; k < tr.length; k++) { const d = (B.eot[k] - eotA[k]) * 60; ss += d * d; mx = Math.max(mx, Math.abs(d)); }
  r.transits = Float64Array.from(tr);
  r.transitDay = Float64Array.from(tr, (t) => Math.floor(t / m.D + p.tz / 360));
  r.transitZone = Float64Array.from(tr, (t) => zoneHours(t, m.D, p.tz));
  r.dayLenSec = B.dayLenSec; r.eotB = B.eot; r.eotA = eotA;
  r.rmsSec = Math.sqrt(ss / tr.length); r.maxSec = mx;
  r.ms = now() - t0;
  return r;
}

/** 표준시 날짜 day 의 남중 시각 [h] (없으면 NaN) */
export function transitOnDay(r, day) {
  for (let k = 0; k < r.transitDay.length; k++) if (r.transitDay[k] === day) return r.transitZone[k];
  return NaN;
}

/** F1-c: 수치 궤도 vs 케플러 해석해 각도 오차 [arcsec], 매일 */
export function engineComparison(p, method, dt) {
  const m = buildModel({ ...p, method, dt });
  const out = new Float64Array(m.N);
  for (let k = 0; k < m.N; k++) {
    const t = k * m.D, [x, y] = m.orbit.sample(t), s = keplerState(t, m.el);
    out[k] = (Math.abs(wrapPi(Math.atan2(y, x) - Math.atan2(s.y, s.x))) / DEG) * 3600;
  }
  return out;
}
