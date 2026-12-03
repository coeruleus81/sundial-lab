/** 퀴즈 3문항 (선택형, 즉시 피드백) */
const QUIZ = [
  { q: '지구 궤도가 완전한 원이고 자전축이 기울지 않았다면 균시차는?',
    opts: ['1년 내내 0', '1년 주기 사인파', '반년 주기 사인파'], a: 0,
    why: '태양이 천구 적도를 따라 일정한 속도로 움직이므로 시태양 = 평균태양이다. 「둘 다 없음」 토글로 확인할 수 있다.' },
  { q: '근일점(1월 초) 근처에서 시태양일이 24시간보다 긴 이유는?',
    opts: ['지구 자전이 느려져서', '지구가 빨리 공전해 태양이 하루에 더 많이 동쪽으로 이동해서', '태양이 지구에 가까워 더 커 보여서'], a: 1,
    why: '지구가 한 바퀴 자전한 뒤 태양을 다시 자오선에 맞추려면 공전으로 이동한 각도만큼 더 돌아야 한다. 공전이 빠를수록 더 오래 걸린다.' },
  { q: '대전에서 11월 초 실제 남중 시각이 12:14 무렵인 이유는?',
    opts: ['경도 보정 +30분과 균시차 −16분(시계 기준)이 합쳐져서', '서머타임 때문에', '대기 굴절 때문에'], a: 0,
    why: '대전(127.4°E)은 KST 기준 자오선(135°E)보다 서쪽이라 태양이 약 30.5분 늦게 남중한다. 11월 초에는 해시계가 16.4분 빠르므로 12:00 + 30.5 − 16.4 ≈ 12:14.' },
];

export function renderQuiz(el) {
  el.innerHTML = '<div class="quiz"><ol></ol><p class="fb" id="quizScore"></p></div>';
  const ol = el.querySelector('ol'); const done = new Map();
  QUIZ.forEach((item, qi) => {
    const li = document.createElement('li');
    li.innerHTML = `<div>${item.q}</div><div class="opts"></div><div class="fb"></div>`;
    item.opts.forEach((t, oi) => {
      const b = document.createElement('button'); b.textContent = t; b.className = 'small';
      b.onclick = () => {
        li.querySelectorAll('button').forEach((x) => x.classList.remove('right', 'wrong'));
        b.classList.add(oi === item.a ? 'right' : 'wrong');
        li.querySelector('.fb').textContent = (oi === item.a ? '정답! ' : '오답. ') + item.why;
        if (!done.has(qi)) done.set(qi, oi === item.a);
        el.querySelector('#quizScore').textContent = `첫 시도 기준 점수: ${[...done.values()].filter(Boolean).length} / ${QUIZ.length}`;
      };
      li.querySelector('.opts').append(b);
    });
    ol.append(li);
  });
}
