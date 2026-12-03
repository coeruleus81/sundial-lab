/** 물리 상수. 내부 단위: AU, day, rad (출처: NASA NSSDC Fact Sheet) */
export const K_GAUSS = 0.01720209895;        // 가우스 중력상수 [AU^(3/2)/day]
export const GM_SUN = K_GAUSS * K_GAUSS;     // [AU^3/day^2]
export const DEG = Math.PI / 180;
export const TWO_PI = 2 * Math.PI;
/** 2026년 춘분(태양 황경 0°) 시각 [day, 2026-01-01 00:00 UT 기준] — 3/20 14:46 UT */
export const EQUINOX_T_2026 = 78.615;

export const PLANETS = {
  earth: { key: 'earth', name: '지구(현재)', a: 1.00000011, e: 0.01671022, epsDeg: 23.44, varpiDeg: 102.94719,
    siderealDay: 0.99726958, tEq: EQUINOX_T_2026, calendar: true,
    note: '근일점 경도 102.94719° (태양중심)' },
  mars: { key: 'mars', name: '화성', a: 1.52366231, e: 0.09341233, epsDeg: 25.19, varpiDeg: 71.0,
    siderealDay: 24.6229 / 24, tEq: 0, calendar: false,
    note: '근일점 Ls≈251° → 태양중심 ϖ≈71° (화성 춘분 기준, 추가 검증 필요). Sol 0 = 화성 춘분' },
  circle: { key: 'circle', name: '원궤도·무기울기', a: 1.00000011, e: 0, epsDeg: 0, varpiDeg: 102.94719,
    siderealDay: 0.99726958, tEq: EQUINOX_T_2026, calendar: true, note: '균시차 0 확인용' },
  eccentric: { key: 'eccentric', name: '가상: 고이심률', a: 1.00000011, e: 0.3, epsDeg: 23.44, varpiDeg: 102.94719,
    siderealDay: 0.99726958, tEq: EQUINOX_T_2026, calendar: true, note: '이심률 지배 → 물방울형 아날렘마' },
};

/** 도시: lat/lon [deg], tz = 표준시 기준 자오선 [deg] */
export const CITIES = [
  { key: 'daejeon', name: '대전', lat: 36.35, lon: 127.38, tz: 135 },
  { key: 'seoul', name: '서울', lat: 37.57, lon: 126.98, tz: 135 },
  { key: 'busan', name: '부산', lat: 35.18, lon: 129.08, tz: 135 },
  { key: 'jeju', name: '제주', lat: 33.50, lon: 126.53, tz: 135 },
  { key: 'tokyo', name: '도쿄', lat: 35.68, lon: 139.69, tz: 135 },
  { key: 'london', name: '런던', lat: 51.51, lon: -0.13, tz: 0 },
  { key: 'sydney', name: '시드니', lat: -33.87, lon: 151.21, tz: 150 },
];
