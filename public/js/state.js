/** 단일 상태 저장소 (params, 시간, 결과) */
import { PLANETS, CITIES } from '../physics/constants.js';

export const YEAR = 2026;

export const state = {
  planets: PLANETS,
  cities: CITIES,
  planet: 'earth',
  base: { ...PLANETS.earth },     // 슬라이더가 바꾸는 원인 변수
  mode: 'both',                   // both | ecc | obl | none
  method: 'verlet',
  dt: 0.01,
  city: { ...CITIES[0] },
  day: 0,                         // 표준시 날짜 인덱스 (실수: 재생용)
  hour: 12,                       // 표준시 시계 시각 [h]
  playing: true,                  // 첫 화면부터 공전이 보이도록 자동 재생
  orbitExag: 10,                  // 궤도 뷰 거리 편차 과장 배율
  orbitTilt: 55,                  // 궤도 뷰 시점 기울기 [deg] (0 = 위에서)
  refOrbit: true,
  dim: '3d',                      // 궤도 뷰 3D / 2D
  follow: false,                  // 3D: 카메라가 지구를 따라감
  speed: 'd7',
  series: { eot: true, ecc: true, obl: true, cross: true, spencer: true },
  res: null,
  modelDirty: true,
  dirty: true,
};

/** 토글을 반영한 실제 시뮬레이션 파라미터 */
export function effectiveParams() {
  const b = state.base;
  let e = b.e, epsDeg = b.epsDeg;
  if (state.mode === 'ecc' || state.mode === 'none') epsDeg = 0;
  if (state.mode === 'obl' || state.mode === 'none') e = 0;
  const c = state.city;
  return { ...b, e, epsDeg, method: state.method, dt: state.dt,
    lat: c.lat, lon: c.lon, tz: b.calendar ? c.tz : c.lon }; // 달력 없는 행성은 지방평균시 사용
}

export const markModel = () => { state.modelDirty = true; state.dirty = true; };
export const markView = () => { state.dirty = true; };

/** 두 페이지 사이에서 설정을 넘기기 위한 URL 쿼리 */
export function toQuery() {
  const b = state.base, c = state.city;
  const q = new URLSearchParams({ p: state.planet, e: +b.e.toFixed(5), eps: +b.epsDeg.toFixed(3), w: +b.varpiDeg.toFixed(3),
    m: state.mode, d: Math.floor(state.day), h: +state.hour.toFixed(2) });
  if (c.key === 'custom') { q.set('lat', c.lat); q.set('lon', c.lon); q.set('tz', c.tz); } else q.set('c', c.key);
  if (state.method !== 'verlet') q.set('int', state.method);
  if (state.dt !== 0.01) q.set('dt', state.dt);
  return q.toString();
}
export function fromQuery() {
  const q = new URLSearchParams(location.search);
  if (!q.has('p') || !state.planets[q.get('p')]) return false;
  const num = (k, lo, hi, def) => { const v = Number(q.get(k)); return q.has(k) && Number.isFinite(v) && v >= lo && v <= hi ? v : def; };
  state.planet = q.get('p');
  const p = state.planets[state.planet];
  state.base = { ...p, e: num('e', 0, 0.5, p.e), epsDeg: num('eps', 0, 90, p.epsDeg), varpiDeg: num('w', 0, 360, p.varpiDeg) };
  if (['both', 'ecc', 'obl', 'none'].includes(q.get('m'))) state.mode = q.get('m');
  if (['verlet', 'rk4', 'kepler'].includes(q.get('int'))) state.method = q.get('int');
  state.dt = num('dt', 0.001, 1, 0.01);
  const city = state.cities.find((x) => x.key === q.get('c'));
  if (city) state.city = { ...city };
  else if (q.has('lat')) state.city = { key: 'custom', name: '직접 입력', lat: num('lat', -89.9, 89.9, 36.35), lon: num('lon', -180, 180, 127.38), tz: num('tz', -180, 180, 135) };
  state.day = num('d', 0, 700, state.day); state.hour = num('h', 0, 24, 12);
  return true;
}

/** 날짜 인덱스 → 라벨 */
export function dayLabel(k, calendar = state.base.calendar) {
  if (!calendar) return `Sol ${Math.floor(k)}`;
  const d = new Date(Date.UTC(YEAR, 0, 1 + Math.floor(k)));
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`;
}
export function todayIndex() {
  const n = new Date();
  return Math.round((Date.UTC(YEAR, n.getMonth(), n.getDate()) - Date.UTC(YEAR, 0, 1)) / 864e5);
}
