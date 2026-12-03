import { TWO_PI } from './constants.js';

/** 케플러 방정식 M = E − e sinE 를 뉴턴-랩슨으로 푼다 (허용오차 1e-12 rad, 최대 20회). M, 반환 E [rad] */
export function solveKepler(M, e, tol = 1e-12, maxIter = 20) {
  let E = e < 0.8 ? M : Math.PI;
  for (let i = 0; i < maxIter; i++) {
    const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < tol) break;
  }
  return E;
}
/** 이심근점이각 E → 진근점이각 ν [rad] */
export const trueAnomaly = (E, e) =>
  2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));

/** 진근점이각 ν → 평균근점이각 M ∈ [0, 2π) [rad] */
export function meanAnomalyFromTrue(nu, e) {
  const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(nu / 2), Math.sqrt(1 + e) * Math.cos(nu / 2));
  const M = E - e * Math.sin(E);
  return ((M % TWO_PI) + TWO_PI) % TWO_PI;
}
