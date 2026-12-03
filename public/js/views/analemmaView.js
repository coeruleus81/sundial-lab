/** V4 아날렘마: 가로 = 균시차 [분], 세로 = 적위 [°] (매일 표준시 12:00) */
import { setup, COL, dot, label, niceStep } from './chart.js';
import { dayLabel } from '../state.js';

const R2D = 180 / Math.PI;

export function drawAnalemma(c, res, cur, st) {
  const { ctx, w, h } = setup(c);
  const N = res.N, ex = [...res.eot], dy = Array.from(res.dec, (v) => v * R2D);
  const xr = Math.max(5, ...ex.map(Math.abs)) * 1.15, yr = Math.max(5, ...dy.map(Math.abs)) * 1.12;
  const L = 44, B = 26, T = 10, Rr = 12;
  const X = (v) => L + ((v + xr) / (2 * xr)) * (w - L - Rr), Y = (v) => T + ((yr - v) / (2 * yr)) * (h - T - B);
  ctx.strokeStyle = COL.grid; ctx.lineWidth = 1;
  const sx = niceStep(2 * xr, 6), sy = niceStep(2 * yr, 6);
  for (let v = Math.ceil(-xr / sx) * sx; v <= xr; v += sx) {
    ctx.beginPath(); ctx.moveTo(X(v), T); ctx.lineTo(X(v), h - B); ctx.stroke(); label(ctx, `${+v.toFixed(3)}`, X(v), h - B + 12, COL.muted, 'center');
  }
  for (let v = Math.ceil(-yr / sy) * sy; v <= yr; v += sy) {
    ctx.beginPath(); ctx.moveTo(L, Y(v)); ctx.lineTo(w - Rr, Y(v)); ctx.stroke(); label(ctx, `${+v.toFixed(3)}°`, L - 5, Y(v), COL.muted, 'right');
  }
  ctx.strokeStyle = COL.muted; ctx.beginPath(); ctx.moveTo(X(0), T); ctx.lineTo(X(0), h - B); ctx.moveTo(L, Y(0)); ctx.lineTo(w - Rr, Y(0)); ctx.stroke();
  label(ctx, '← 해시계가 느림   균시차 [분]   해시계가 빠름 →', (L + w) / 2, h - 6, COL.muted, 'center');

  ctx.strokeStyle = COL.sun; ctx.lineWidth = 2; ctx.beginPath();
  for (let k = 0; k < N; k++) k ? ctx.lineTo(X(ex[k]), Y(dy[k])) : ctx.moveTo(X(ex[k]), Y(dy[k]));
  ctx.closePath(); ctx.stroke();
  // 월(또는 1/12년) 표시
  for (let j = 0; j < 12; j++) {
    const k = st.base.calendar ? Math.round((Date.UTC(2026, j, 1) - Date.UTC(2026, 0, 1)) / 864e5) : Math.round((j * N) / 12);
    if (k >= N) continue;
    dot(ctx, X(ex[k]), Y(dy[k]), 3, COL.text);
    label(ctx, st.base.calendar ? `${j + 1}월` : `Sol ${k}`, X(ex[k]) + 6, Y(dy[k]) - 7, COL.muted);
  }
  const d = Math.min(N - 1, Math.floor(cur.day));
  dot(ctx, X(ex[d]), Y(dy[d]), 7, COL.sun, '#fff');
  label(ctx, dayLabel(d), X(ex[d]) + 10, Y(dy[d]) + 10, COL.text);
}
