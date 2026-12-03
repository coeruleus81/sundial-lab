/** Canvas 공용 유틸 + 선 그래프 */
export const COL = {};
export function loadColors() {
  const s = getComputedStyle(document.documentElement);
  for (const k of ['bg', 'card', 'line', 'grid', 'text', 'muted', 'accent', 'sun', 'ecc', 'obl', 'cross', 'ref', 'mean', 'night'])
    COL[k] = s.getPropertyValue('--' + k).trim();
}
export const DASH = { solid: [], dash: [8, 4], dot: [2, 3], dashdot: [9, 3, 2, 3], long: [14, 5] };

export function setup(c) {
  const dpr = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
  const W = Math.round(w * dpr), H = Math.round(h * dpr);
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.font = '12px system-ui, "Malgun Gothic", sans-serif';
  ctx.setLineDash([]);
  return { ctx, w, h };
}
export function niceStep(span, target = 5) {
  const raw = span / target, p = 10 ** Math.floor(Math.log10(raw)), f = raw / p;
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
}
export function dot(ctx, x, y, r, fill, stroke) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
}
export function label(ctx, text, x, y, color = COL.text, align = 'left', base = 'middle') {
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(text, x, y);
}

/**
 * series: [{y, x?, color, dash, width, label}], xMin/xMax, yMin/yMax(선택), xTicks, yLabel, yFmt, marker, markerPoints
 */
export function lineChart(c, o) {
  const { ctx, w, h } = setup(c);
  const L = 56, R = 12, T = 10, B = 26;
  const xMin = o.xMin ?? 0, xMax = o.xMax;
  let yMin = o.yMin, yMax = o.yMax;
  if (yMin === undefined || yMax === undefined) {
    let lo = Infinity, hi = -Infinity;
    for (const s of o.series) for (const v of s.y) if (Number.isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; }
    if (!Number.isFinite(lo)) { lo = -1; hi = 1; }
    if (o.includeZero !== false) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
    if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
    const pad = (hi - lo) * 0.08;
    yMin ??= lo - pad; yMax ??= hi + pad;
  }
  const X = (v) => L + ((v - xMin) / (xMax - xMin)) * (w - L - R);
  const Y = (v) => T + ((yMax - v) / (yMax - yMin)) * (h - T - B);
  ctx.strokeStyle = COL.grid; ctx.lineWidth = 1;
  const st = o.yStep ?? niceStep(yMax - yMin), fmt = o.yFmt ?? ((v) => String(+v.toPrecision(6)));
  for (let v = Math.ceil(yMin / st) * st; v <= yMax + st * 1e-6; v += st) {
    const y = Y(v); ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(w - R, y); ctx.stroke();
    label(ctx, fmt(Math.abs(v) < st * 1e-6 ? 0 : v), L - 6, y, COL.muted, 'right');
  }
  for (const t of o.xTicks || []) {
    const x = X(t.v); ctx.strokeStyle = COL.grid; ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x, h - B); ctx.stroke();
    label(ctx, t.label, x + 3, h - B + 5, COL.muted, 'left', 'top');
  }
  if (yMin < 0 && yMax > 0) { ctx.strokeStyle = COL.muted; ctx.beginPath(); ctx.moveTo(L, Y(0)); ctx.lineTo(w - R, Y(0)); ctx.stroke(); }
  if (o.yLabel) {
    ctx.save(); ctx.translate(11, (T + h - B) / 2); ctx.rotate(-Math.PI / 2);
    label(ctx, o.yLabel, 0, 0, COL.muted, 'center'); ctx.restore();
  }
  ctx.save(); ctx.beginPath(); ctx.rect(L, T, w - L - R, h - T - B); ctx.clip();
  for (const s of o.series) {
    ctx.strokeStyle = s.color; ctx.lineWidth = s.width || 1.8; ctx.setLineDash(DASH[s.dash || 'solid']);
    ctx.beginPath(); let pen = false;
    for (let i = 0; i < s.y.length; i++) {
      const v = s.y[i];
      if (!Number.isFinite(v)) { pen = false; continue; }
      const x = X(s.x ? s.x[i] : i), y = Y(v);
      pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y); pen = true;
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  if (o.marker !== undefined) {
    const x = X(o.marker); ctx.strokeStyle = COL.sun; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x, h - B); ctx.stroke();
    for (const p of o.markerPoints || []) if (Number.isFinite(p.y)) dot(ctx, x, Y(p.y), 4, p.color, COL.card);
  }
  ctx.restore();
  const items = o.series.filter((s) => s.label);
  if (items.length && o.legend !== false) {
    const lw = Math.max(...items.map((s) => ctx.measureText(s.label).width)) + 46;
    const lx = o.legendRight ? w - R - lw - 4 : L + 6, ly = T + 4;
    ctx.fillStyle = 'rgba(10,15,30,.78)'; ctx.fillRect(lx, ly, lw, items.length * 16 + 6);
    items.forEach((s, i) => {
      const y = ly + 11 + i * 16;
      ctx.strokeStyle = s.color; ctx.lineWidth = 2; ctx.setLineDash(DASH[s.dash || 'solid']);
      ctx.beginPath(); ctx.moveTo(lx + 6, y); ctx.lineTo(lx + 34, y); ctx.stroke(); ctx.setLineDash([]);
      label(ctx, s.label, lx + 40, y, COL.text);
    });
  }
  return { X, Y, ctx, w, h };
}

/** 날짜 축 눈금 */
export function dayTicks(N, calendar, year = 2026) {
  if (calendar) return Array.from({ length: 12 }, (_, m) =>
    ({ v: Math.round((Date.UTC(year, m, 1) - Date.UTC(year, 0, 1)) / 864e5), label: `${m + 1}월` }));
  const st = niceStep(N, 7), out = [];
  for (let v = 0; v < N; v += st) out.push({ v, label: `Sol ${v}` });
  return out;
}
