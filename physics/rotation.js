/** 자전 시뮬레이션과 남중 탐지 (교차 검증 경로 B). 단위 day, rad */
import { wrapPi } from './time.js';

/** 그리니치 항성시 θ(t) = θ0 + ω t [rad] (자전축 고정, 세차 무시) */
export const siderealAngle = (m, t) => m.theta0 + m.omega * t;

/**
 * 남중(H = 0, 음→양 교차) 시각을 이분법으로 찾는다.
 * @param {(t:number)=>number} H  시간각 함수 [rad] ∈ [−π, π)
 * @param {number} step 탐색 간격 [day]
 * @returns {number[]} 남중 시각 [day]
 */
export function findTransits(H, t0, t1, step) {
  const out = [];
  let ta = t0, ha = H(ta);
  for (let k = 1; ; k++) {
    const tb = t0 + k * step;
    if (tb > t1) break;
    const hb = H(tb);
    if (ha < 0 && hb >= 0 && hb - ha < Math.PI) {
      let lo = ta, hi = tb;
      for (let j = 0; j < 50; j++) { const mid = (lo + hi) / 2; if (H(mid) < 0) lo = mid; else hi = mid; }
      out.push((lo + hi) / 2);
    }
    ta = tb; ha = hb;
  }
  return out;
}

/**
 * 남중 간격(시태양일)을 누적해 균시차를 재구성한다.
 * 시태양일 Δ 가 평균태양일 D 보다 길면 해시계가 뒤처진다: EoT_{k+1} = EoT_k + (D − Δ)/D · 1440 분
 * @param {number[]} tr 남중 시각 [day]
 * @param {number} eot0 첫 남중에서 직접 측정한 EoT [min] (적분 상수)
 * @returns {{dayLenSec: Float64Array, eot: Float64Array}} dayLenSec[k] = (Δ_k − D)·86400/D [s]
 */
export function eotFromTransits(tr, D, eot0) {
  const n = tr.length, eot = new Float64Array(n), dayLenSec = new Float64Array(n);
  eot[0] = eot0; dayLenSec[0] = NaN;
  for (let k = 1; k < n; k++) {
    const d = tr[k] - tr[k - 1];
    dayLenSec[k] = ((d - D) / D) * 86400;
    eot[k] = eot[k - 1] + ((D - d) / D) * 1440;
  }
  return { dayLenSec, eot };
}

/** 관측자 자오선 기준 평균태양 시간각 H_m = π + 2πt/D + λ_obs [rad] */
export const meanHourAngle = (m, t, lon) => wrapPi(Math.PI + (2 * Math.PI * t) / m.D + lon);
