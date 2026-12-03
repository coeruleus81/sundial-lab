/** V2 균시차 그래프 + 하루 길이 + 교차 검증 + 엔진 비교 */
import { lineChart, dayTicks, COL } from './chart.js';

export const SERIES = [
  { key: 'eot', label: '균시차 (시뮬레이션)', color: () => COL.accent, dash: 'solid', width: 2.6 },
  { key: 'ecc', label: '이심률 성분 (중심차)', color: () => COL.ecc, dash: 'dash' },
  { key: 'obl', label: '기울기 성분 (투영)', color: () => COL.obl, dash: 'dashdot' },
  { key: 'cross', label: '교차항 = 실제 − 두 성분 합', color: () => COL.cross, dash: 'dot' },
  { key: 'spencer', label: 'Spencer 근사식 (실제 지구 기준선)', color: () => COL.ref, dash: 'long', width: 1.2 },
];

export function drawEot(c, res, cur, st) {
  const series = SERIES.filter((s) => st.series[s.key] && res[s.key])
    .map((s) => ({ y: res[s.key], color: s.color(), dash: s.dash, width: s.width, label: s.label }));
  const d = Math.floor(cur.day);
  lineChart(c, {
    series, xMax: res.N - 1, xTicks: dayTicks(res.N, st.base.calendar), yLabel: '균시차 [분]',
    yFmt: (v) => `${v > 0 ? '+' : ''}${v}`, marker: d,
    markerPoints: series.map((s) => ({ y: s.y[d], color: s.color })),
  });
}

export function drawDayLength(c, res, cur, st) {
  lineChart(c, {
    series: [{ x: res.transitDay, y: res.dayLenSec, color: COL.sun, label: '시태양일 − 평균태양일' }],
    xMax: res.N - 1, xTicks: dayTicks(res.N, st.base.calendar), yLabel: '[초]', marker: Math.floor(cur.day),
    legendRight: true,
  });
}

export function drawCross(c, res, cur, st) {
  lineChart(c, {
    series: [
      { x: res.transitDay, y: res.eotA, color: COL.accent, width: 3, label: '경로 A: α_m − α (남중 순간)' },
      { x: res.transitDay, y: res.eotB, color: COL.sun, dash: 'dash', width: 1.6, label: '경로 B: Σ(평균태양일 − 시태양일)' },
    ],
    xMax: res.N - 1, xTicks: dayTicks(res.N, st.base.calendar), yLabel: '균시차 [분]', marker: Math.floor(cur.day),
  });
}

/** errs: {verlet, rk4} 각도 오차 [arcsec] → log10 축 */
export function drawEngine(c, errs, N, st) {
  const lg = (a) => Float64Array.from(a, (v) => Math.log10(Math.max(v, 1e-9)));
  lineChart(c, {
    series: [
      { y: lg(errs.verlet), color: COL.accent, label: `Verlet (dt = ${st.dt.toPrecision(2)} day)` },
      { y: lg(errs.rk4), color: COL.ecc, dash: 'dash', label: `RK4 (dt = ${st.dt.toPrecision(2)} day)` },
    ],
    xMax: N - 1, xTicks: dayTicks(N, st.base.calendar), yLabel: '각도 오차 [″] (log)', includeZero: false,
    yStep: 1, yFmt: (v) => `1e${v}`, legendRight: false,
  });
}
