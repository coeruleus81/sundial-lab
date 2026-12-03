/** F7 투어 모드: 단계마다 상태를 자동 설정 */
import { state, markModel } from '../state.js';
import { applyPreset, setCity, syncControls } from './sliders.js';
import { renderQuiz } from './quiz.js';

import { $ } from '../dom.js';
const doy = (m, d) => Math.round((Date.UTC(2026, m - 1, d) - Date.UTC(2026, 0, 1)) / 864e5);

const STEPS = [
  { title: '1. 원궤도 · 무기울기: 해시계 = 시계', focus: 'card-eot',
    apply() { applyPreset('circle'); state.day = doy(3, 1); },
    body: '<p>지구가 원 궤도를 일정한 속도로 돌고, 자전축이 궤도면에 수직이라고 하자.</p><p>태양은 매일 천구 적도를 똑같은 각도만큼 이동한다. 그래서 <b>균시차 곡선은 0에 붙어 있다.</b> 해시계와 시계가 1년 내내 일치한다.</p>' },
  { title: '2. 이심률만 켜기: 1년 주기 파동', focus: 'card-eot',
    apply() { applyPreset('earth'); state.mode = 'ecc'; state.day = doy(1, 3); syncControls(); },
    body: '<p>궤도를 타원(e = 0.0167)으로 바꾸고 기울기는 끈다. 파란 실제 지구가 회색 평균 지구보다 근일점(1월 초) 근처에서 앞서 나간다.</p><p>공전이 빠르면 태양이 하루에 더 많이 동쪽으로 밀린다. 그래서 하루가 길어지고 해시계가 점점 늦어진다. 결과는 <b>1년 주기 사인파</b>(진폭 약 7.7분)다.</p><p class="note">실제 지구와 평균 지구가 벌어지는 모습은 「🪐 궤도 보기」 페이지에서 3D로 볼 수 있다.</p>' },
  { title: '3. 기울기만 켜기: 반년 주기 파동', focus: 'card-eot',
    apply() { applyPreset('earth'); state.mode = 'obl'; state.day = doy(5, 6); syncControls(); },
    body: '<p>이번엔 원궤도에 자전축만 23.44° 기울인다. 태양은 황도를 따라 일정하게 움직이지만, 시간은 <b>적도에 투영한</b> 적경으로 잰다.</p><p>분점 근처에서는 황도가 적도에 비스듬해 적경 증가가 느리고, 지점 근처에서는 빠르다. 결과는 <b>반년 주기 사인파</b>(진폭 약 9.9분)다.</p>' },
  { title: '4. 둘 다 켜기: 실제 지구', focus: 'card-analemma',
    apply() { applyPreset('earth'); state.day = doy(11, 3); },
    body: '<p>두 파동을 합치면 실제 균시차가 된다. <b>극값 2쌍</b>(11월 초 +16.4분, 2월 중순 −14.2분, 5월 중순 +3.7분, 7월 말 −6.5분)과 <b>0점 4개</b>(4월 중순, 6월 중순, 9월 초, 12월 말)가 나타난다.</p><p>아날렘마의 8자 모양도 여기서 나온다. 점선 기준선(Spencer 근사식)과 겹치는지 확인하자.</p>' },
  { title: '5. 대전에 적용: 실제 남중 시각', focus: 'card-sundial',
    apply() { applyPreset('earth'); setCity('daejeon'); state.day = doy(11, 3); state.hour = 12.25; },
    body: '<p>대전은 127.38°E, KST 기준 자오선은 135°E다. 7.62° 차이는 <b>약 30.5분</b>이다. 태양은 시계 12:00보다 30.5분 늦게 남중한다.</p><p>여기에 균시차를 빼면 실제 남중 시각이 된다. 11월 3일 ≈ 12:14, 2월 11일 ≈ 12:45. 1년 동안 약 30분 폭으로 움직인다. 왼쪽 「현재 상태」의 남중 시각을 보자.</p>' },
  { title: '6. 퀴즈', focus: null, apply() {}, quiz: true },
];

let idx = 0;
function show() {
  const s = STEPS[idx];
  s.apply(); markModel();
  $('tourStep').textContent = `투어 ${idx + 1} / ${STEPS.length}`;
  $('tourTitle').textContent = s.title;
  if (s.quiz) renderQuiz($('tourBody')); else $('tourBody').innerHTML = s.body;
  $('tourPrev').disabled = idx === 0;
  $('tourNext').textContent = idx === STEPS.length - 1 ? '마치기' : '다음';
  document.querySelectorAll('.card.focus').forEach((c) => c.classList.remove('focus'));
  if (s.focus) { const c = $(s.focus); c.classList.add('focus'); c.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
}
const close = () => { $('tour').hidden = true; document.querySelectorAll('.card.focus').forEach((c) => c.classList.remove('focus')); };

export function initTour() {
  $('btnTour').onclick = () => { idx = 0; $('tour').hidden = false; show(); };
  $('tourClose').onclick = close;
  $('tourPrev').onclick = () => { if (idx > 0) { idx--; show(); } };
  $('tourNext').onclick = () => { if (idx < STEPS.length - 1) { idx++; show(); } else close(); };
}
