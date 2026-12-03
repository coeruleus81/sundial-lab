/** V5 하늘 뷰: 관측자 시점 (북반구는 남쪽 하늘, 남반구는 북쪽 하늘) */
import { setup, COL, dot, label } from './chart.js';
import { observe, tOfDay } from '../../physics/simulate.js';

const R2D = 180 / Math.PI;

export function drawSky(c, res, cur, st, p) {
  const { ctx, w, h } = setup(c);
  const south = st.city.lat >= 0, center = south ? 180 : 0;           // 바라보는 방향의 방위각
  const span = 130, B = 30, T = 14;
  const rel = (azDeg) => ((azDeg - center + 540) % 360) - 180;          // 중심 기준 −180..180
  const X = (azDeg) => w / 2 + (rel(azDeg) / span) * (w / 2 - 10);
  const Y = (altDeg) => h - B - (altDeg / 90) * (h - B - T);
  const g = ctx.createLinearGradient(0, T, 0, h - B);
  g.addColorStop(0, '#0d1a3a'); g.addColorStop(1, '#1d3866');
  ctx.fillStyle = cur.obs.alt > 0 ? g : COL.night; ctx.fillRect(0, T, w, h - B - T);
  ctx.fillStyle = '#16301f'; ctx.fillRect(0, h - B, w, B);
  ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1;
  for (let a = 15; a < 90; a += 15) { ctx.beginPath(); ctx.moveTo(0, Y(a)); ctx.lineTo(w, Y(a)); ctx.stroke(); label(ctx, `${a}°`, 4, Y(a) - 7, COL.muted); }
  const names = { 0: '북 N', 90: '동 E', 180: '남 S', 270: '서 W', 45: 'NE', 135: 'SE', 225: 'SW', 315: 'NW' };
  for (const [az, nm] of Object.entries(names)) {
    const x = X(+az); if (Math.abs(rel(+az)) > span) continue;
    label(ctx, nm, x, h - B + 14, COL.text, 'center');
  }
  // 자오선
  ctx.strokeStyle = COL.sun; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(X(center), T); ctx.lineTo(X(center), h - B); ctx.stroke(); ctx.setLineDash([]);
  label(ctx, '자오선', X(center) + 5, T + 10, COL.sun);

  // 오늘 태양의 일주 경로
  const m = res.model, d = Math.floor(cur.day);
  ctx.strokeStyle = 'rgba(255,201,74,.55)'; ctx.lineWidth = 1.5; ctx.beginPath();
  let pen = false, prevX = 0;
  for (let i = 0; i <= 96; i++) {
    const o = observe(m, tOfDay(m, d, i / 4, p.tz), p.lat, p.lon, p.tz), x = X(o.az * R2D);
    if (o.alt < 0 || (pen && Math.abs(x - prevX) > w / 2)) { pen = false; continue; }
    pen ? ctx.lineTo(x, Y(o.alt * R2D)) : ctx.moveTo(x, Y(o.alt * R2D)); pen = true; prevX = x;
  }
  ctx.stroke();
  // 표준시 12:00 아날렘마
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  for (let k = 0; k < res.N; k += 2) if (res.alt[k] > 0) { ctx.fillRect(X(res.az[k] * R2D) - 1, Y(res.alt[k] * R2D) - 1, 2, 2); }
  // 현재 태양
  const o = cur.obs;
  if (o.alt > -0.05) {
    const x = X(o.az * R2D), y = Y(Math.max(0, o.alt * R2D));
    const gg = ctx.createRadialGradient(x, y, 0, x, y, 18);
    gg.addColorStop(0, '#fff7cf'); gg.addColorStop(0.4, COL.sun); gg.addColorStop(1, 'rgba(255,201,74,0)');
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, y, 18, 0, Math.PI * 2); ctx.fill();
  } else label(ctx, '태양이 지평선 아래', w / 2, h / 2, COL.muted, 'center');
  label(ctx, '흰 점: 매일 시계 12:00 의 태양 (하늘 위의 아날렘마)', w - 8, h - B - 10, COL.muted, 'right');
}
