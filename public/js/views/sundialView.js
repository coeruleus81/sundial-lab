/** V3 수평 해시계 + 시계(표준시) / 해시계 시각 아날로그 시계 */
import { setup, COL, label, dot } from './chart.js';
import { formatHMS } from '../../physics/time.js';

const D2R = Math.PI / 180;

function clock(ctx, x, y, r, hours, color, title) {
  ctx.fillStyle = '#0d1426'; ctx.strokeStyle = COL.line; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2, l = i % 5 ? 0.93 : 0.84;
    ctx.strokeStyle = i % 5 ? COL.grid : COL.muted; ctx.lineWidth = i % 5 ? 1 : 2;
    ctx.beginPath(); ctx.moveTo(x + Math.sin(a) * r * l, y - Math.cos(a) * r * l);
    ctx.lineTo(x + Math.sin(a) * r * 0.98, y - Math.cos(a) * r * 0.98); ctx.stroke();
  }
  const hand = (frac, len, wdt, col) => {
    const a = frac * Math.PI * 2; ctx.strokeStyle = col; ctx.lineWidth = wdt; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(a) * r * len, y - Math.cos(a) * r * len); ctx.stroke();
  };
  hand((hours % 12) / 12, 0.5, 4, color);
  hand((hours % 1), 0.78, 2.5, color);
  ctx.lineCap = 'butt';
  dot(ctx, x, y, 3, color);
  label(ctx, title, x, y - r - 12, COL.muted, 'center');
  label(ctx, formatHMS(hours), x, y + r + 13, color, 'center');
}

export function drawSundial(c, res, cur, st) {
  const { ctx, w, h } = setup(c);
  const o = cur.obs, lat = st.city.lat * D2R, south = lat < 0, sphi = Math.sin(Math.abs(lat));
  const R = Math.min(h / 2 - 28, w * 0.31), cx = R + 16, cy = h / 2 + 4;
  // 그림자 방향: 북반구는 정오에 북(위), 남반구는 남(아래). 오후는 동(오른쪽)
  const dir = (H) => { const th = Math.atan2(sphi * Math.sin(H), Math.cos(H)); return [Math.sin(th), south ? Math.cos(th) : -Math.cos(th)]; };

  ctx.fillStyle = '#1a2238'; ctx.strokeStyle = COL.line; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (let hh = 4; hh <= 20; hh++) {
    const H = (hh - 12) * 15 * D2R, [dx, dy] = dir(H);
    if ((south ? dy : -dy) < -0.98 && Math.abs(hh - 12) > 6) continue;
    ctx.strokeStyle = hh === 12 ? COL.sun : COL.muted; ctx.lineWidth = hh === 12 ? 1.6 : 1;
    ctx.beginPath(); ctx.moveTo(cx + dx * R * 0.12, cy + dy * R * 0.12); ctx.lineTo(cx + dx * R * 0.86, cy + dy * R * 0.86); ctx.stroke();
    label(ctx, String(hh), cx + dx * R * 0.94, cy + dy * R * 0.94, COL.text, 'center');
  }
  const up = south ? 'S' : 'N';
  label(ctx, up, cx, cy - R - 10, COL.muted, 'center'); label(ctx, south ? 'N' : 'S', cx, cy + R + 10, COL.muted, 'center');
  label(ctx, '서', cx - R - 9, cy, COL.muted, 'center'); label(ctx, '동', cx + R + 9, cy, COL.muted, 'center');
  // 그림자
  if (o.alt > 0) {
    const [dx, dy] = dir(o.H);
    ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + dx * R * 0.84, cy + dy * R * 0.84); ctx.stroke(); ctx.lineCap = 'butt';
  } else label(ctx, '밤 — 그림자 없음', cx, cy + R * 0.45, COL.muted, 'center');
  // 노몬(천구 북극 방향, 위에서 본 모습)
  ctx.strokeStyle = COL.sun; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + (south ? 1 : -1) * R * 0.55); ctx.stroke();
  dot(ctx, cx, cy, 4, COL.sun);

  const x0 = cx + R + 30, cw = w - x0, cr = Math.max(20, Math.min(cw / 2 - 12, h / 4 - 26));
  const ccx = x0 + cw / 2;
  clock(ctx, ccx, h * 0.27, cr, o.zone, COL.accent, st.base.calendar ? '시계 (표준시)' : '시계 (지방평균시)');
  clock(ctx, ccx, h * 0.75, cr, o.ast, COL.sun, '해시계 (시태양시)');
}
