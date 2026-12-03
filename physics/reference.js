/** 검증 전용 근사식. 시뮬레이션에는 쓰지 않는다. */

/**
 * Spencer(1971) 푸리에 근사 균시차 (NOAA 와 동일 식). 부호: AST − LMT.
 * @param {number} doy 1..366  @param {number} hourUT [h]
 * @returns {number} [min]
 */
export function spencerEoT(doy, hourUT = 12) {
  const g = ((2 * Math.PI) / 365) * (doy - 1 + (hourUT - 12) / 24);
  return 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g)
    - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
}
/** 해당 연도의 일별 기준값 배열 [min] */
export function spencerYear(year = 2026, hourUT = 12) {
  const n = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365;
  return Array.from({ length: n }, (_, i) => spencerEoT(i + 1, hourUT));
}
