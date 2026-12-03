/**
 * 앱 상태·타임라인·렌더 루프. 천문 계산은 전부 /physics 엔진에 맡긴다.
 * 두 페이지가 공유한다: index.html(궤도 보기) / analysis.html(수치 분석). 페이지에 있는 뷰만 그린다.
 */
import { simulateYear, observe, tOfDay, transitOnDay, engineComparison } from '../physics/simulate.js';
import { orbitElements, conservationCheck } from '../physics/orbit.js';
import { formatHMS, formatMinSec } from '../physics/time.js';
import { spencerYear } from '../physics/reference.js';
import { state, effectiveParams, markModel, markView, dayLabel, todayIndex, toQuery, fromQuery } from './state.js';
import { initControls, syncControls } from './ui/sliders.js';
import { initTour } from './ui/tour.js';
import { $, has } from './dom.js';
import { loadColors, lineChart, COL } from './views/chart.js';
import { drawOrbit } from './views/orbitView.js';
import { drawEot, drawDayLength, drawCross, drawEngine } from './views/eotChart.js';
import { drawSundial } from './views/sundialView.js';
import { drawAnalemma } from './views/analemmaView.js';
import { drawSky } from './views/skyView.js';

const R2D = 180 / Math.PI;
const SPEED = { h1: 1 / 24, d1: 1, d3: 3, d7: 7, d15: 15, d30: 30 };
const PAGE = document.body.dataset.page;          // 'orbit' | 'analysis'
let params, engine = null, engineTimer = 0, lastTs = 0, refRes = null, orbit3d = null, navTimer = 0;

/** 실제 지구와 평균 지구의 각도 차 (중심차) [rad] */
const centerDiff = (o) => (((o.lambda - o.raMean + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;

function setDim(dim) {
  state.dim = orbit3d ? dim : '2d';
  document.body.classList.toggle('dim3d', state.dim === '3d');
  document.body.classList.toggle('dim2d', state.dim === '2d');
  $('orbit3d').hidden = state.dim !== '3d';
  $('cvOrbit').hidden = state.dim !== '2d';
  document.querySelectorAll('input[name=dim]').forEach((r) => (r.checked = r.value === state.dim));
  if (orbit3d && state.dim === '3d') orbit3d.resize();
  markView();
}

async function init3D() {
  if (!has('orbit3d')) return;
  try {
    const { createOrbit3D } = await import('./views/orbit3d.js');
    const panel = document.getElementById('floatPanel');
    orbit3d = createOrbit3D($('orbit3d'), {
      rightInset: () => (panel && getComputedStyle(panel).position === 'absolute' ? panel.offsetWidth + 16 : 0),
    });
    if (panel) new ResizeObserver(() => orbit3d.resize()).observe(panel);
  } catch (e) { console.warn('3D 뷰를 불러오지 못해 2D 로 표시합니다', e); }
  document.querySelectorAll('input[name=dim]').forEach((r) => (r.onchange = () => setDim(r.value)));
  $('follow').onchange = (e) => { state.follow = e.target.checked; if (state.follow) orbit3d?.focusEarth(); };
  $('camReset').onclick = () => { state.follow = false; $('follow').checked = false; orbit3d?.resetCamera(); };
  setDim(state.dim);
}

function setPlaying(on) {
  state.playing = on;
  $('btnPlay').textContent = on ? '❚❚' : '▶';
  $('btnPlay2').textContent = on ? '❚❚ 일시정지' : '▶ 공전 재생';
}

/** 다른 페이지로 가는 링크에 현재 설정을 싣는다 (재생 중에는 0.5초에 한 번) */
function syncNav(force) {
  const now = performance.now();
  if (!force && now - navTimer < 500) return;
  navTimer = now;
  const q = toQuery();
  document.querySelectorAll('a[data-nav]').forEach((a) => (a.href = `${a.dataset.nav}?${q}`));
  if (force) history.replaceState(null, '', `${location.pathname}?${q}`);
}

function recompute() {
  params = effectiveParams();
  state.res = simulateYear(params);
  const N = state.res.N;
  if (state.day >= N) state.day = state.day % N;
  $('sDay').max = N - 1;
  state.modelDirty = false;
  syncNav(true);
  if (has('cvEngine')) { clearTimeout(engineTimer); engineTimer = setTimeout(runEngineComparison, 250); }
}

function runEngineComparison() {
  const p = effectiveParams(), el = orbitElements(p);
  engine = {
    verlet: engineComparison(p, 'verlet', state.dt), rk4: engineComparison(p, 'rk4', state.dt),
    cv: conservationCheck(el, 'verlet', state.dt, 1), cr: conservationCheck(el, 'rk4', state.dt, 1), N: state.res.N,
  };
  markView();
}

function current() {
  const res = state.res, m = res.model, day = Math.floor(state.day);
  const t = tOfDay(m, day, state.hour, params.tz);
  const obs = observe(m, t, params.lat, params.lon, params.tz);
  // 궤도 뷰는 날짜의 소수 부분까지 써서 행성이 부드럽게 움직이게 한다
  const tS = tOfDay(m, state.day, state.hour, params.tz);
  return { day: state.day, t, obs, tOrbit: tS, obsOrbit: observe(m, tS, params.lat, params.lon, params.tz) };
}

function readout(res, cur) {
  const o = cur.obs, d = Math.floor(cur.day), cal = state.base.calendar;
  const tr = transitOnDay(res, d), k = res.transitDay.indexOf(d);
  const dl = k > 0 ? res.dayLenSec[k] : NaN;
  const lonCorr = ((params.tz - params.lon) / 15) * 60;
  const rows = [
    ['날짜', dayLabel(d)],
    [cal ? '시계 (표준시)' : '시계 (지방평균시)', formatHMS(o.zone)],
    ['지방평균시 LMT', formatHMS(o.lmt)],
    ['시태양시 AST (해시계)', formatHMS(o.ast)],
    ['균시차 EoT', formatMinSec(res.eot[d]), 'big'],
    ['→ 해시계는 시계보다', res.eot[d] >= 0 ? `${Math.abs(res.eot[d]).toFixed(1)}분 빠름` : `${Math.abs(res.eot[d]).toFixed(1)}분 느림`],
    ['경도 보정', `${lonCorr >= 0 ? '+' : '−'}${Math.abs(lonCorr).toFixed(1)}분`],
    ['오늘 남중 시각', Number.isFinite(tr) ? formatHMS(tr) : '—', 'big'],
    ['시태양일 − 24h', Number.isFinite(dl) ? `${dl >= 0 ? '+' : ''}${dl.toFixed(1)}초` : '—'],
    ['태양 고도 / 방위', `${(o.alt * R2D).toFixed(2)}° / ${(o.az * R2D).toFixed(1)}°`],
    ['태양 적위 δ', `${(o.dec * R2D).toFixed(2)}°`],
    ['태양 황경 λ', `${((((o.lambda * R2D) % 360) + 360) % 360).toFixed(2)}°`],
    ['지구-태양 거리', `${o.r.toFixed(5)} AU`],
    ['1년 재계산', `${res.ms.toFixed(1)} ms`],
  ];
  $('readout').innerHTML = rows.map(([a, b, c]) => `<dt>${a}</dt><dd class="${c || ''}">${b}</dd>`).join('');
}

function captions(res, cur) {
  const d = Math.floor(cur.day), e = [...res.eot];
  const iMax = e.indexOf(Math.max(...e)), iMin = e.indexOf(Math.min(...e));
  let cap = `현재 <b>${dayLabel(d)}</b>: 균시차 <b>${formatMinSec(e[d])}</b> (이심률 ${formatMinSec(res.ecc[d])}, 기울기 ${formatMinSec(res.obl[d])}, 교차항 ${(res.cross[d] * 60).toFixed(1)}초). `
    + `1년 최대 <b>${formatMinSec(e[iMax])}</b> (${dayLabel(iMax)}), 최소 <b>${formatMinSec(e[iMin])}</b> (${dayLabel(iMin)}).`;
  if (res.spencer) {
    const mx = Math.max(...e.map((v, k) => Math.abs(v - res.spencer[k])));
    cap += ` Spencer 근사식 대비 최대 차 <b>${(mx * 60).toFixed(1)}초</b>.`;
  }
  $('capEot').innerHTML = cap;
  const o = cur.obs;
  $('capSundial').innerHTML = `시계 <b>${formatHMS(o.zone)}</b> · 해시계 <b>${formatHMS(o.ast)}</b> · 차이 ${formatMinSec((((o.ast - o.zone + 36) % 24) - 12) * 60)} = 균시차 ${formatMinSec(res.eot[d])} + 경도 보정 ${formatMinSec(((params.lon - params.tz) / 15) * 60)}.`;
  $('capAnalemma').innerHTML = `가로 폭 = 균시차 범위 ${(e[iMax] - e[iMin]).toFixed(1)}분, 세로 폭 = 적위 ±${params.epsDeg.toFixed(2)}°. e·ε 를 바꾸면 모양이 즉시 바뀐다.`;
  $('capSky').innerHTML = `${state.city.name} (${params.lat.toFixed(2)}°, ${params.lon.toFixed(2)}°) · 노란 곡선: 오늘 태양의 일주 경로 · 태양 고도 ${(o.alt * R2D).toFixed(1)}°.`;
  const dl = [...res.dayLenSec].filter(Number.isFinite);
  $('capDay').innerHTML = `남중 ${res.transits.length}회를 이분법으로 직접 탐지. 시태양일은 평균태양일보다 최대 <b>+${Math.max(...dl).toFixed(1)}초</b>, 최소 <b>${Math.min(...dl).toFixed(1)}초</b>. 하루하루의 차이가 쌓여 균시차가 된다.`;
  $('capCross').innerHTML = `경로 A vs B: RMS <b>${res.rmsSec.toExponential(2)}초</b>, 최대 ${res.maxSec.toExponential(2)}초 (수용 기준 RMS &lt; 5초 ${res.rmsSec < 5 ? '✔ 통과' : '✘ 실패'}).` + ($('capCross').dataset.server || '');
  if (engine) {
    const mv = Math.max(...engine.verlet), mr = Math.max(...engine.rk4);
    $('capEngine').innerHTML = `dt = ${state.dt} day · 1년 최대 각도 오차: Verlet <b>${mv.toExponential(2)}″</b>, RK4 <b>${mr.toExponential(2)}″</b>. `
      + `1년 에너지 상대 변화: Verlet ${engine.cv.dE.toExponential(1)}, RK4 ${engine.cr.dE.toExponential(1)}. dt 를 키워 보면 오차가 커진다.`;
  }
}

/** 궤도 보기 페이지: 3D/2D 궤도 + HUD + 작은 균시차 그래프 */
function renderOrbitPage(res, cur) {
  if (!refRes || refRes.city !== state.city.key) {
    refRes = simulateYear({ ...state.planets.earth, lat: params.lat, lon: params.lon, tz: state.city.tz, calendar: true });
    refRes.city = state.city.key;
  }
  const o = cur.obsOrbit, m = res.model, d = Math.floor(state.day);
  if (state.dim === '3d' && orbit3d) orbit3d.update(res, cur, state, refRes);
  else drawOrbit($('cvOrbit'), res, cur, state, refRes);
  const C = centerDiff(o);
  const [x1, y1] = m.orbit.sample(cur.tOrbit - 0.005), [x2, y2] = m.orbit.sample(cur.tOrbit + 0.005);
  const vKms = (Math.hypot(x2 - x1, y2 - y1) / 0.01) * 1.495978707e8 / 86400;
  const k = m.el.e > 0 ? Math.max(1, Math.min(state.orbitExag, 0.6 / m.el.e)) : state.orbitExag;
  $('orbitHud').innerHTML = state.dim !== '3d' ? '' :
    `<div class="hud-date">${dayLabel(state.day)} · ${formatHMS(o.zone, false)}</div>`
    + `<div>거리 r = ${o.r.toFixed(5)} AU</div><div style="color:#7ee0a8">공전 속도 = ${vKms.toFixed(2)} km/s</div>`
    + `<div>실제 − 평균 지구 = ${(C * R2D).toFixed(3)}°</div><div style="color:var(--ecc)">→ 이심률 효과 ${(-C * R2D * 4).toFixed(1)}분</div>`
    + `<div style="color:var(--obl)">초록 고리 = 적도면 (ε = ${params.epsDeg.toFixed(1)}°)</div>`
    + `<div style="color:#ff6b6b">빨간 점 = ${state.city.name}</div>`
    + (k > 1 ? `<div style="color:var(--sun)">⚠ 거리 편차 ×${+k.toFixed(1)} 과장</div>` : '');
  $('orbitEot').innerHTML = `균시차 <b>${formatMinSec(res.eot[d])}</b> · 이심률 ${formatMinSec(res.ecc[d])} · 기울기 ${formatMinSec(res.obl[d])}`;
  lineChart($('cvMiniEot'), {
    series: [
      { y: res.eot, color: COL.accent, width: 2.2, label: '지금 설정' },
      ...(state.refOrbit ? [{ y: refRes.eot, color: 'rgba(255,255,255,.5)', dash: 'dot', width: 1.2, label: '실제 지구' }] : []),
    ],
    xMax: res.N - 1, xTicks: [], yLabel: '균시차 [분]', marker: d,
    markerPoints: [{ y: res.eot[d], color: COL.sun }],
  });
}

/** 수치 분석 페이지 */
function renderAnalysisPage(res, cur) {
  drawEot($('cvEot'), res, cur, state);
  drawSundial($('cvSundial'), res, cur, state);
  drawAnalemma($('cvAnalemma'), res, cur, state);
  drawSky($('cvSky'), res, cur, state, params);
  drawDayLength($('cvDay'), res, cur, state);
  drawCross($('cvCross'), res, cur, state);
  if (engine && engine.N === res.N) drawEngine($('cvEngine'), engine, engine.N, state);
  readout(res, cur);
  captions(res, cur);
}

function render() {
  const res = state.res, cur = current();
  $('dayLabel').textContent = dayLabel(cur.day);
  $('sDay').value = Math.floor(state.day);
  $('sHour').value = state.hour;
  $('hourLabel').textContent = formatHMS(state.hour, false);
  if (PAGE === 'orbit') renderOrbitPage(res, cur); else renderAnalysisPage(res, cur);
  syncNav(false);
  state.dirty = false;
}

function frame(ts) {
  const dt = lastTs ? Math.min(0.1, (ts - lastTs) / 1000) : 0; lastTs = ts;
  if (state.playing && state.res) {
    const N = state.res.N;
    if (state.speed === 'h1') {
      state.hour += dt;
      if (state.hour >= 24) { state.hour -= 24; state.day = (Math.floor(state.day) + 1) % N; }
    } else state.day = (state.day + dt * SPEED[state.speed]) % N;
    state.dirty = true;
  }
  if (state.modelDirty) recompute();
  if (state.dirty) render();
  if (orbit3d && state.dim === '3d') orbit3d.render();   // 카메라 조작은 매 프레임 반영
  requestAnimationFrame(frame);
}

async function loadPresets() {
  try {
    const r = await fetch('api/presets');
    if (r.ok) { const j = await r.json(); state.planets = j.planets; state.cities = j.cities; }
  } catch { /* 오프라인: 공용 상수 사용 */ }
}

async function loadExperiment() {
  const id = new URLSearchParams(location.search).get('exp');
  if (!id) return;
  try {
    const r = await fetch(`api/experiments/${encodeURIComponent(id)}`);
    if (!r.ok) throw new Error();
    const x = await r.json();
    state.planet = x.planet && state.planets[x.planet] ? x.planet : 'earth';
    state.base = { ...state.planets[state.planet], e: x.e, epsDeg: x.epsDeg, varpiDeg: x.varpiDeg };
    if (Number.isFinite(x.lat)) state.city = { key: 'custom', name: x.cityName || '공유된 위치', lat: x.lat, lon: x.lon, tz: x.tz ?? 135 };
    $('presetNote').textContent = `공유된 실험 불러옴${x.memo ? ' — ' + x.memo : ''}`;
  } catch { alert('공유된 실험을 불러오지 못했습니다.'); }
}

function initTimeline() {
  $('btnPlay').onclick = () => setPlaying(!state.playing);
  $('btnPlay2').onclick = () => setPlaying(!state.playing);
  setPlaying(state.playing);
  $('speed').value = state.speed;
  $('speed').onchange = (e) => (state.speed = e.target.value);
  $('sDay').oninput = (e) => { state.day = +e.target.value; markView(); };
  $('sHour').oninput = (e) => { state.hour = +e.target.value; markView(); };
  $('btnToday').onclick = () => {
    const n = new Date(); state.day = state.base.calendar ? todayIndex() : 0; state.hour = n.getHours() + n.getMinutes() / 60; markView();
  };
  addEventListener('keydown', (e) => {
    if (e.target.matches('input, textarea, select')) return;
    if (e.code === 'Space') { e.preventDefault(); $('btnPlay').click(); }
    if (e.code === 'ArrowRight') { state.day = (Math.floor(state.day) + 1) % state.res.N; markView(); }
    if (e.code === 'ArrowLeft') { state.day = (Math.floor(state.day) - 1 + state.res.N) % state.res.N; markView(); }
  });
  addEventListener('resize', markView);
}

function initShare() {
  if (!has('shareDlg')) return;
  const dlg = $('shareDlg');
  $('btnShare').onclick = () => { $('shareResult').textContent = ''; dlg.showModal(); };
  $('shareSave').onclick = async (ev) => {
    ev.preventDefault();
    const b = state.base, c = state.city;
    const memo = $('shareMemo').value.slice(0, 500);
    const body = { planet: state.planet, e: b.e, epsDeg: b.epsDeg, varpiDeg: b.varpiDeg, lat: c.lat, lon: c.lon, tz: c.tz,
      cityName: c.name, memo };
    const dir = location.href.split('?')[0].replace(/[^/]*$/, '');      // 이 페이지가 있는 폴더 (GitHub Pages 하위 경로 대응)
    const page = dir + location.pathname.split('/').pop();
    let url, how;
    try {
      // 서버가 있으면 짧은 링크로 저장, 없으면(GitHub Pages) 설정을 URL 에 담는다
      const r = await fetch('api/experiments', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body), signal: AbortSignal.timeout(3000) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      url = `${page}?exp=${j.id}`; how = '서버에 저장됨';
    } catch {
      const q = new URLSearchParams(toQuery()); if (memo) q.set('memo', memo);
      url = `${page}?${q}`; how = '링크에 설정이 담김 (서버 없이 동작)';
    }
    $('shareResult').innerHTML = `${how} — 클립보드에 복사했다:<br><a href="${url}">${url}</a>`;
    navigator.clipboard?.writeText(url).catch(() => {});
  };
  $('btnValidate').onclick = async () => {
    const res = state.res, cap = $('capCross');
    if (!res.spencer) { cap.dataset.server = ' 서버 비교는 지구 달력 프리셋에서만 가능.'; markView(); return; }
    const hourUT = 12 - params.tz / 15;
    let j, where = '서버';
    try {
      const r = await fetch('api/validate', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ eot: [...res.eot], year: 2026, hourUT }), signal: AbortSignal.timeout(3000) });
      if (!r.ok) throw new Error();
      j = await r.json();
    } catch {
      // 서버가 없으면(GitHub Pages) 같은 기준식을 브라우저에서 계산한다
      const ref = spencerYear(2026, hourUT), n = Math.min(ref.length, res.N);
      let ss = 0, mx = 0, at = 0;
      for (let i = 0; i < n; i++) { const dd = (res.eot[i] - ref[i]) * 60; ss += dd * dd; if (Math.abs(dd) > mx) { mx = Math.abs(dd); at = i; } }
      j = { rmsSec: Math.sqrt(ss / n), maxSec: mx, maxDayIndex: at, pass: mx <= 60 }; where = '브라우저';
    }
    cap.dataset.server = ` ${where} 기준값(Spencer) 비교: RMS ${j.rmsSec.toFixed(1)}초, 최대 ${j.maxSec.toFixed(1)}초 (${dayLabel(j.maxDayIndex)}) ${j.pass ? '✔ ≤ 1분' : '✘ > 1분'}.`;
    markView();
  };
}

async function main() {
  loadColors();
  await loadPresets();
  state.base = { ...state.planets.earth };
  state.city = { ...state.cities[0] };
  state.day = todayIndex();
  if (PAGE === 'analysis') { state.playing = false; state.speed = 'd1'; }   // 분석 페이지는 멈춘 상태로 시작
  fromQuery();
  await loadExperiment();
  initControls(); initTimeline(); initShare(); initTour();
  await init3D();
  syncControls(); markModel();
  const memo = new URLSearchParams(location.search).get('memo');
  if (memo) $('presetNote').textContent = `공유된 실험 — ${memo.slice(0, 500)}`;
  requestAnimationFrame(frame);
}
main();
