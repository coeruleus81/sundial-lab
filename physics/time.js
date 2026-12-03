/**
 * 시간 체계. ★ 부호 규약(고정): EoT = AST − LMT = α_m − α
 *   양수 → 해시계(시태양시)가 시계(평균태양시)보다 빠르다.
 * 시각 t: [day] (달력 행성은 해당 연도 1월 1일 00:00 UT 기준)
 */
import { TWO_PI } from './constants.js';

/** 각도 → [−π, π) [rad] */
export const wrapPi = (x) => x - TWO_PI * Math.floor((x + Math.PI) / TWO_PI);
/** 각도 → [0, 2π) [rad] */
export const wrap2Pi = (x) => x - TWO_PI * Math.floor(x / TWO_PI);
/** 각도 → [−180, 180) [deg] */
export const wrap180 = (d) => d - 360 * Math.floor((d + 180) / 360);
export const mod = (x, m) => ((x % m) + m) % m;

/** 평균태양 적경 α_m = ϖ_sun + M = ϖ + π + n(t − t_p) [rad] (wrap 안 함) */
export const meanSunRA = (t, el) => el.varpi + Math.PI + el.n * (t - el.tp);
/** 균시차 [rad] */
export const eotRad = (raMean, ra) => wrapPi(raMean - ra);
/** rad → 시간 분 (360° = 1440분, 즉 1° = 4분) */
export const radToMin = (r) => (r / TWO_PI) * 1440;

/** 자오선 경도 meridianDeg 의 평균태양시 [h]. D = 평균태양일 [day] */
export const zoneHours = (t, D, meridianDeg) => mod((24 * t) / D + meridianDeg / 15, 24);
/** LMT → KST: KST = LMT + (135° − 경도)/15° [h] */
export const toKST = (lmtH, lonDeg) => mod(lmtH + (135 - lonDeg) / 15, 24);

/** 시간 [h] → "HH:MM:SS" */
export function formatHMS(h, sec = true) {
  let s = Math.round(mod(h, 24) * 3600);
  if (!sec) s = Math.round(s / 60) * 60;
  s %= 86400;
  const p = (n) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}` + (sec ? `:${p(s % 60)}` : '');
}
/** 분 → "+16분 25초" */
export function formatMinSec(min) {
  const sign = min < 0 ? '−' : '+', a = Math.abs(min);
  let m = Math.floor(a), s = Math.round((a - m) * 60);
  if (s === 60) { m += 1; s = 0; }
  return `${sign}${m}분 ${s}초`;
}
