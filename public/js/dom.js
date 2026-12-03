/**
 * 두 페이지(궤도 보기 / 수치 분석)가 같은 코드를 쓴다.
 * 페이지에 없는 요소는 떨어져 있는 빈 div 로 대신해, 값 설정·이벤트 연결이 조용히 무시되게 한다.
 */
const ghosts = new Map();
export const has = (id) => !!document.getElementById(id);
export function $(id) {
  const el = document.getElementById(id);
  if (el) return el;
  // select 는 value·add·append·textContent·classList 를 모두 받아 주므로 대역으로 쓰기 좋다
  if (!ghosts.has(id)) ghosts.set(id, document.createElement('select'));
  return ghosts.get(id);
}
