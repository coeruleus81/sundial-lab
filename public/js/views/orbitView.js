/**
 * V1 궤도 뷰 (대형): 기울여 보기(유사 3D), 거리 편차 과장, 기울어진 자전축, 낮/밤, 속도 벡터,
 * 계절점, 지나온 궤적, 평균 지구, 면적속도 일정 부채꼴.
 * 위치·각도는 모두 엔진 출력이며, 과장은 "태양 거리 r − a" 만 k배 해서 그린다(각도·시각은 그대로).
 */
import { setup, COL, dot, label } from './chart.js';
import { dayLabel } from '../state.js';

const R2D = 180 / Math.PI;
let stars = null;

export function drawOrbit(c, res, cur, st, ref) {
  const { ctx, w, h } = setup(c);
  const m = res.model, el = m.el, N = res.N, o = cur.obsOrbit || cur.obs;
  // 과장 배율은 r_vis 가 양수로 남도록 e·k ≤ 0.6 으로 제한 (고이심률이면 자동으로 줄어든다)
  const k = el.e > 0 ? Math.max(1, Math.min(st.orbitExag, 0.6 / el.e)) : st.orbitExag, tilt = (st.orbitTilt * Math.PI) / 180, eps = m.eps;
  const ct = Math.cos(tilt), stt = Math.sin(tilt);

  // 배경 별
  if (!stars || stars.w !== w || stars.h !== h)
    stars = { w, h, p: Array.from({ length: 160 }, () => [Math.random() * w, Math.random() * h, Math.random() * 1.2 + 0.2, Math.random()]) };
  ctx.fillStyle = '#060a17'; ctx.fillRect(0, 0, w, h);
  for (const [x, y, r, a] of stars.p) { ctx.fillStyle = `rgba(255,255,255,${0.2 + a * 0.5})`; ctx.fillRect(x, y, r, r); }

  // 과장된 반지름: r_vis = a + k (r − a)
  const vis = (x, y) => { const r = Math.hypot(x, y), s = (el.a + k * (r - el.a)) / r; return [x * s, y * s]; };
  const rMaxVis = el.a + k * el.a * el.e;
  const S = Math.min((w / 2 - 40) / rMaxVis, (h / 2 - 34) / (rMaxVis * Math.max(ct, 0.25) + 0.15 * stt));
  const cx = w / 2, cy = h / 2 + 4;
  const P = (x, y, z = 0) => [cx + x * S, cy - (y * ct + z * stt) * S];
  const PV = (x, y) => P(...vis(x, y));

  // 황도면 (반투명 원판) + 춘분점 축
  ctx.fillStyle = 'rgba(60,90,160,0.10)'; ctx.beginPath();
  ctx.ellipse(cx, cy, rMaxVis * 1.12 * S, rMaxVis * 1.12 * S * ct, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(140,160,210,.25)'; ctx.setLineDash([3, 5]);
  ctx.beginPath(); ctx.moveTo(...P(-rMaxVis * 1.12, 0)); ctx.lineTo(...P(rMaxVis * 1.12, 0)); ctx.stroke();
  ctx.setLineDash([]);
  const [axX, axY] = P(rMaxVis * 1.12, 0);
  label(ctx, '♈ 춘분점 방향', axX - 4, axY - 10, COL.muted, 'right');

  // 면적속도 일정: 1/12 년마다 부채꼴
  for (let j = 0; j < 12; j++) {
    const a0 = Math.round((j * N) / 12), b0 = Math.round(((j + 1) * N) / 12);
    ctx.beginPath(); ctx.moveTo(cx, cy);
    for (let i = a0; i <= b0; i++) { const q = Math.min(i, N - 1); ctx.lineTo(...PV(res.x[q], res.y[q])); }
    ctx.closePath(); ctx.fillStyle = j % 2 ? 'rgba(90,176,255,0.05)' : 'rgba(90,176,255,0.13)'; ctx.fill();
  }
  // 평균 지구의 원궤도
  ctx.strokeStyle = COL.mean; ctx.setLineDash([4, 5]); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(cx, cy, el.a * S, el.a * S * ct, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);

  // 비교용: 실제 지구 궤도 (같은 과장 배율)
  if (st.refOrbit && ref && Math.abs(ref.model.el.a - el.a) < 0.01) {
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.setLineDash([2, 4]); ctx.lineWidth = 1.2; ctx.beginPath();
    for (let i = 0; i < ref.N; i++) { const [x, y] = PV(ref.x[i], ref.y[i]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
  }
  // 실제 궤도 (근일점 쪽은 밝게: 속도 ∝ 1/r)
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, sp = el.a / res.dist[i];
    ctx.strokeStyle = `rgba(90,176,255,${Math.min(1, 0.35 + (sp - 1) * 8 + 0.3)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(...PV(res.x[i], res.y[i])); ctx.lineTo(...PV(res.x[j], res.y[j])); ctx.stroke();
  }
  // 지나온 궤적 (최근 30일)
  const d = Math.floor(cur.day);
  for (let i = 1; i <= 30; i++) {
    const q = (d - i + N) % N, q2 = (q + 1) % N;
    ctx.strokeStyle = `rgba(255,255,255,${0.9 * (1 - i / 30)})`; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(...PV(res.x[q], res.y[q])); ctx.lineTo(...PV(res.x[q2], res.y[q2])); ctx.stroke();
  }

  // 계절점: 태양 황경 0/90/180/270° ↔ 지구 일심 황경 +180°
  const seasons = [['춘분', 0], ['하지', 90], ['추분', 180], ['동지', 270]];
  for (const [nm, lam] of seasons) {
    let best = 0, bd = 9;
    for (let i = 0; i < N; i++) { const dd = Math.abs(((res.lambda[i] * R2D - lam + 540) % 360) - 180); if (dd < bd) { bd = dd; best = i; } }
    const [sx, sy] = PV(res.x[best], res.y[best]);
    dot(ctx, sx, sy, 3.5, COL.obl);
    const [ux, uy] = outward(sx, sy, cx, cy); // 계절점 라벨은 궤도 바깥쪽
    label(ctx, st.base.calendar ? `${nm} ${dayLabel(best)}` : `${nm} (Sol ${best})`, sx + ux * 16, sy + uy * 14, COL.obl, ux > 0.3 ? 'left' : ux < -0.3 ? 'right' : 'center');
  }
  // 근일점 · 원일점
  if (el.e > 1e-4) {
    const rp = el.a * (1 - el.e), ra = el.a * (1 + el.e), cv = Math.cos(el.varpi), sv = Math.sin(el.varpi);
    const [px, py] = PV(rp * cv, rp * sv), [qx, qy] = PV(-ra * cv, -ra * sv);
    ctx.strokeStyle = 'rgba(230,235,245,.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(qx, qy); ctx.stroke();
    const [pux, puy] = outward(px, py, cx, cy), [qux, quy] = outward(qx, qy, cx, cy); // 근·원일점 라벨은 안쪽
    dot(ctx, px, py, 4, '#fff'); label(ctx, `근일점 ${rp.toFixed(4)} AU`, px - pux * 30, py - puy * 22, COL.text, 'center');
    dot(ctx, qx, qy, 4, COL.muted); label(ctx, `원일점 ${ra.toFixed(4)} AU`, qx - qux * 30, qy - quy * 22, COL.muted, 'center');
  }

  // 태양
  const sunR = 22, g = ctx.createRadialGradient(cx, cy, 0, cx, cy, sunR * 2.4);
  g.addColorStop(0, '#fffbe6'); g.addColorStop(0.25, '#ffd866'); g.addColorStop(0.45, 'rgba(255,170,40,.55)'); g.addColorStop(1, 'rgba(255,140,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, sunR * 2.4, 0, Math.PI * 2); ctx.fill();

  // 평균 지구
  const mAng = o.raMean + Math.PI;
  const [mx, my] = P(el.a * Math.cos(mAng), el.a * Math.sin(mAng));
  const [ex, ey] = PV(o.x, o.y);
  ctx.strokeStyle = COL.mean; ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(mx, my); ctx.stroke(); ctx.setLineDash([]);
  dot(ctx, mx, my, 6, 'rgba(154,164,184,.85)', '#0b1020');
  label(ctx, '평균 지구', mx + 9, my - 10, COL.mean);
  // 태양-지구 선
  ctx.strokeStyle = 'rgba(255,201,74,.5)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();

  // 속도 벡터 (이웃 날짜 위치 차)
  const q1 = (d + 1) % N, q0 = (d - 1 + N) % N;
  const [ax, ay] = PV(res.x[q0], res.y[q0]), [bx, by] = PV(res.x[q1], res.y[q1]);
  const vlen = Math.hypot(bx - ax, by - ay) || 1, vs = 70 * (el.a / o.r) * (el.a / o.r);
  arrow(ctx, ex, ey, ex + ((bx - ax) / vlen) * vs, ey + ((by - ay) / vlen) * vs, '#7ee0a8');

  // 지구 (낮/밤 + 기울어진 자전축)
  const ER = 13;
  const sunDir = Math.atan2(cy - ey, cx - ex);
  ctx.fillStyle = '#0e2a55'; ctx.beginPath(); ctx.arc(ex, ey, ER, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4aa3ff'; ctx.beginPath(); ctx.arc(ex, ey, ER, sunDir - Math.PI / 2, sunDir + Math.PI / 2); ctx.fill();
  ctx.strokeStyle = '#cfe6ff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(ex, ey, ER, 0, Math.PI * 2); ctx.stroke();
  // 자전축 방향(황도 좌표): (0, −sin ε, cos ε)
  const pole = [0, -Math.sin(eps), Math.cos(eps)];
  const pu = pole[0], pv = pole[1] * ct + pole[2] * stt, pl = Math.hypot(pu, pv) || 1;
  const L = ER + 14;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(ex - (pu / pl) * L, ey + (pv / pl) * L); ctx.lineTo(ex + (pu / pl) * L, ey - (pv / pl) * L); ctx.stroke();
  label(ctx, 'N', ex + (pu / pl) * (L + 7), ey - (pv / pl) * (L + 7), '#fff', 'center');
  label(ctx, `지구 · ${dayLabel(d)}`, ex + 18, ey + 20, COL.accent);

  // 정보 패널
  const C = (((o.lambda - o.raMean + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
  const v = Math.sqrt(el.gm * (2 / o.r - 1 / el.a)) * 1.495978707e8 / 86400; // km/s
  const lines = [
    [`거리 r = ${o.r.toFixed(5)} AU`, COL.text],
    [`공전 속도 = ${v.toFixed(2)} km/s`, '#7ee0a8'],
    [`실제 − 평균 지구 각도 = ${(C * R2D).toFixed(3)}°`, COL.text],
    [`→ 이심률 효과 ${(-C * R2D * 4).toFixed(1)}분`, COL.ecc],
  ];
  ctx.fillStyle = 'rgba(10,15,30,.75)'; ctx.fillRect(10, 10, 230, lines.length * 18 + 10);
  lines.forEach(([t, col], i) => label(ctx, t, 18, 24 + i * 18, col));
  const notes = [k > 1 ? `⚠ 거리 편차 ×${+k.toFixed(1)} 과장 (각도·시각은 실제)` : '실제 비율', '밝은 궤도 = 빠른 구간 · 부채꼴 12개 = 같은 시간 → 같은 면적'];
  notes.forEach((t, i) => label(ctx, t, 12, h - 28 + i * 16, i === 0 && k > 1 ? COL.sun : COL.muted));
  return C;
}

function outward(x, y, cx, cy) { const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; }

function arrow(ctx, x0, y0, x1, y1, col) {
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.beginPath(); ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - 9 * Math.cos(a - 0.4), y1 - 9 * Math.sin(a - 0.4));
  ctx.lineTo(x1 - 9 * Math.cos(a + 0.4), y1 - 9 * Math.sin(a + 0.4)); ctx.closePath(); ctx.fill();
  label(ctx, 'v', x1 + 6, y1 - 6, col);
}
