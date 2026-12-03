/** F6 What-if 실험실: 슬라이더·토글·프리셋·관측지 */
import { state, markModel, markView } from '../state.js';
import { SERIES } from '../views/eotChart.js';

import { $ } from '../dom.js';

export function applyPreset(key) {
  const p = state.planets[key];
  state.planet = key; state.base = { ...p }; state.mode = 'both';
  if (state.day >= 360 && !p.calendar) state.day = 0;
  syncControls(); markModel();
}

export function setCity(key) {
  const c = state.cities.find((x) => x.key === key);
  if (c) state.city = { ...c };
  syncControls(); markModel();
}

export function syncControls() {
  const b = state.base;
  for (const s of ['', '2']) {
    $('sE' + s).value = b.e; $('oE' + s).textContent = b.e.toFixed(4);
    $('sEps' + s).value = b.epsDeg; $('oEps' + s).textContent = `${b.epsDeg.toFixed(2)}°`;
    $('sVarpi' + s).value = b.varpiDeg; $('oVarpi' + s).textContent = `${b.varpiDeg.toFixed(2)}°`;
  }
  $('exag').value = state.orbitExag; $('tilt').value = state.orbitTilt; $('refOrbit').checked = state.refOrbit;
  document.querySelectorAll('#presets2 button').forEach((bt) => bt.classList.toggle('active', bt.dataset.key === state.planet));
  $('sDt').value = Math.log10(state.dt); $('oDt').textContent = `${state.dt.toPrecision(2)} day`;
  $('method').value = state.method;
  $('sDt').disabled = state.method === 'kepler';
  document.querySelectorAll('input[name=mode]').forEach((r) => (r.checked = r.value === state.mode));
  document.querySelectorAll('#presets button').forEach((bt) => bt.classList.toggle('active', bt.dataset.key === state.planet));
  $('presetNote').textContent = state.planets[state.planet]?.note ?? '';
  $('city').value = state.cities.some((c) => c.key === state.city.key) ? state.city.key : 'custom';
  $('lat').value = state.city.lat; $('lon').value = state.city.lon;
  $('tzNote').textContent = b.calendar
    ? `표준시 자오선 ${state.city.tz}°E · 경도 보정 ${(((state.city.tz - state.city.lon) / 15) * 60).toFixed(1)}분`
    : '화성: 시계 = 지방평균시(경도 보정 없음), 1일 = 1 sol';
}

export function initControls() {
  const pre = $('presets');
  for (const p of Object.values(state.planets)) {
    const bt = document.createElement('button'); bt.className = 'small'; bt.textContent = p.name; bt.dataset.key = p.key;
    bt.onclick = () => applyPreset(p.key); pre.append(bt);
  }
  const sel = $('city');
  for (const c of state.cities) sel.add(new Option(`${c.name} (${c.lat}°, ${c.lon}°)`, c.key));
  sel.add(new Option('직접 입력', 'custom'));
  sel.onchange = () => sel.value !== 'custom' && setCity(sel.value);
  const coord = () => {
    const lat = +$('lat').value, lon = +$('lon').value;
    if (!(Math.abs(lat) < 90 && Math.abs(lon) <= 180)) return;
    state.city = { key: 'custom', name: '직접 입력', lat, lon, tz: Math.round(lon / 15) * 15 };
    syncControls(); markModel();
  };
  $('lat').onchange = coord; $('lon').onchange = coord;

  const bind = (id, fn) => $(id).addEventListener('input', (e) => { fn(+e.target.value); syncControls(); markModel(); });
  for (const s of ['', '2']) {
    bind('sE' + s, (v) => (state.base.e = v));
    bind('sEps' + s, (v) => (state.base.epsDeg = v));
    bind('sVarpi' + s, (v) => (state.base.varpiDeg = v));
  }
  for (const p of Object.values(state.planets)) {
    const bt = document.createElement('button'); bt.className = 'small'; bt.textContent = p.name; bt.dataset.key = p.key;
    bt.onclick = () => applyPreset(p.key); $('presets2').append(bt);
  }
  $('exag').onchange = (e) => { state.orbitExag = +e.target.value; markView(); };
  $('tilt').oninput = (e) => { state.orbitTilt = +e.target.value; markView(); };
  $('refOrbit').onchange = (e) => { state.refOrbit = e.target.checked; markView(); };
  bind('sDt', (v) => (state.dt = +(10 ** v).toPrecision(2)));
  $('method').onchange = (e) => { state.method = e.target.value; syncControls(); markModel(); };
  document.querySelectorAll('input[name=mode]').forEach((r) => (r.onchange = () => { state.mode = r.value; markModel(); }));

  const tg = $('seriesToggles');
  for (const s of SERIES) {
    const lb = document.createElement('label');
    lb.innerHTML = `<input type="checkbox" ${state.series[s.key] ? 'checked' : ''}> <i style="border-top-style:${s.dash === 'solid' ? 'solid' : s.dash === 'dot' ? 'dotted' : 'dashed'};border-color:var(--${{ eot: 'accent', ecc: 'ecc', obl: 'obl', cross: 'cross', spencer: 'ref' }[s.key]})"></i> ${s.label.split(' (')[0]}`;
    lb.querySelector('input').onchange = (e) => { state.series[s.key] = e.target.checked; markView(); };
    tg.append(lb);
  }
  syncControls();
}
