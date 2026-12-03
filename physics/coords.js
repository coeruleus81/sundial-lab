/** 좌표 변환 (순수 함수). 모든 각도 [rad] */

/** 황도 → 적도: 황경 λ, 황도경사 ε → { ra: α ∈ (−π, π], dec: δ } (황위 0 가정, x축 기준 ε 회전) */
export function eclipticToEquatorial(lambda, eps) {
  return {
    ra: Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)),
    dec: Math.asin(Math.sin(eps) * Math.sin(lambda)),
  };
}
/** 지심 태양 방향 = −r⊕ → 태양 황경 λ = atan2(−y, −x) (x, y: 지구 일심 위치 [AU]) */
export const sunLongitude = (x, y) => Math.atan2(-y, -x);

/** 시간각 H, 적위 δ, 위도 φ → { alt: 고도, az: 방위각(북=0, 동=π/2) } */
export function altAz(H, dec, lat) {
  const sh = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H);
  const alt = Math.asin(Math.max(-1, Math.min(1, sh)));
  let az = Math.atan2(-Math.cos(dec) * Math.sin(H),
    Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.cos(H) * Math.sin(lat));
  if (az < 0) az += 2 * Math.PI;
  return { alt, az };
}
