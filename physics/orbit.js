/** 궤도 엔진: 뉴턴 중력 수치적분(F1-a) + 케플러 해석해(F1-b). 단위 AU, day, rad */
import { GM_SUN, DEG, EQUINOX_T_2026 } from './constants.js';
import { verletStep, rk4Step, energy, angularMomentum } from './integrators.js';
import { solveKepler, trueAnomaly, meanAnomalyFromTrue } from './kepler.js';
import { wrapPi, wrap2Pi } from './time.js';

/**
 * 궤도 요소. 근일점 통과 시각 t_p 는 춘분 시각 tEq 에 태양 황경 = 0 이 되도록 정한다
 * (달력은 계절에 맞춰져 있으므로 ϖ 를 바꾸면 근일점 날짜가 움직인다).
 * @param {{a:number,e:number,varpiDeg:number,tEq?:number,gm?:number}} p  a [AU], ϖ [deg] (태양중심)
 * @returns {{a,e,gm,varpi,n,T,tp}} n [rad/day], T [day], tp [day]
 */
export function orbitElements(p) {
  const a = p.a, e = p.e, gm = p.gm ?? GM_SUN, varpi = p.varpiDeg * DEG;
  const n = Math.sqrt(gm / (a * a * a)), T = (2 * Math.PI) / n;
  // 태양 황경 λ = ϖ + π + ν  →  춘분(λ=0)의 ν
  const Meq = meanAnomalyFromTrue(wrap2Pi(-varpi - Math.PI), e);
  const tp = (p.tEq ?? EQUINOX_T_2026) - Meq / n;
  return { a, e, gm, varpi, n, T, tp };
}

/** 케플러 해석해 위치. t [day] → {x, y [AU], r [AU], nu, M [rad]} */
export function keplerState(t, el) {
  const M = wrapPi(el.n * (t - el.tp));
  const E = solveKepler(M, el.e), nu = trueAnomaly(E, el.e);
  const r = el.a * (1 - el.e * Math.cos(E)), th = nu + el.varpi;
  return { x: r * Math.cos(th), y: r * Math.sin(th), r, nu, M };
}

/** 근일점 초기조건 (vis-viva): r_p = a(1−e), v_p = √(GM(1+e)/(a(1−e))), 근일점 방향 = ϖ */
export function perihelionState(el) {
  const rp = el.a * (1 - el.e), vp = Math.sqrt((el.gm * (1 + el.e)) / rp);
  const c = Math.cos(el.varpi), s = Math.sin(el.varpi);
  return Float64Array.of(rp * c, rp * s, -vp * s, vp * c);
}

const STEPPERS = { verlet: verletStep, rk4: rk4Step };

/**
 * [tStart, tEnd] 구간 궤도. 수치적분은 근일점 시각에서 시작해 앞·뒤(−dt)로 적분한다.
 * @param {'verlet'|'rk4'|'kepler'} method
 * @returns {{method, sample:(t:number)=>number[]}} sample(t): 위치 [AU] (위치·속도 3차 에르미트 보간)
 */
export function simulateOrbit(el, { method = 'verlet', dt = 0.01, tStart, tEnd }) {
  if (method === 'kepler') return { method, sample: (t) => { const s = keplerState(t, el); return [s.x, s.y]; } };
  const step = STEPPERS[method];
  const tp = el.tp;
  const iBack = Math.max(0, Math.ceil((tp - tStart) / dt));
  const iFwd = Math.max(1, Math.ceil((tEnd - tp) / dt));
  const len = iBack + iFwd + 1;
  const X = new Float64Array(len * 4);
  const s0 = perihelionState(el);
  let s = s0.slice(); X.set(s, iBack * 4);
  for (let i = iBack + 1; i < len; i++) X.set(step(s, dt, el.gm), i * 4);
  s = s0.slice();
  for (let i = iBack - 1; i >= 0; i--) X.set(step(s, -dt, el.gm), i * 4);
  const t0 = tp - iBack * dt;
  return {
    method, dt, t0, len, X,
    sample(t) {
      const u = (t - t0) / dt;
      let i = Math.floor(u);
      if (i < 0) i = 0; else if (i > len - 2) i = len - 2;
      const f = u - i, o = i * 4, f2 = f * f, f3 = f2 * f;
      const h00 = 2 * f3 - 3 * f2 + 1, h10 = f3 - 2 * f2 + f, h01 = -2 * f3 + 3 * f2, h11 = f3 - f2;
      return [
        h00 * X[o] + h10 * dt * X[o + 2] + h01 * X[o + 4] + h11 * dt * X[o + 6],
        h00 * X[o + 1] + h10 * dt * X[o + 3] + h01 * X[o + 5] + h11 * dt * X[o + 7],
      ];
    },
  };
}

/** 보존량 검증: years 년 적분 동안 에너지·각운동량의 최대 상대 변화 */
export function conservationCheck(el, method = 'verlet', dt = 0.01, years = 10) {
  const step = STEPPERS[method], s = perihelionState(el);
  const E0 = energy(s, el.gm), L0 = angularMomentum(s);
  const n = Math.ceil((years * el.T) / dt);
  let dE = 0, dL = 0;
  for (let i = 0; i < n; i++) {
    step(s, dt, el.gm);
    if (i % 10 === 0) {
      dE = Math.max(dE, Math.abs((energy(s, el.gm) - E0) / E0));
      dL = Math.max(dL, Math.abs((angularMomentum(s) - L0) / L0));
    }
  }
  return { dE, dL, steps: n };
}
