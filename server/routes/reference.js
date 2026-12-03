import { Router } from 'express';
import { spencerYear } from '../../physics/reference.js';

const r = Router();

/** GET /api/reference/eot?year=2026&hourUT=3 → Spencer 근사 균시차 [min] 일별 배열 */
r.get('/reference/eot', (req, res) => {
  const year = Number(req.query.year ?? 2026), hourUT = Number(req.query.hourUT ?? 12);
  if (!Number.isInteger(year) || year < 1900 || year > 2100 || !(hourUT >= 0 && hourUT <= 24))
    return res.status(400).json({ error: 'year 는 1900~2100 정수, hourUT 는 0~24' });
  res.json({ year, hourUT, unit: 'min', sign: 'AST - LMT', source: 'Spencer (1971)', eot: spencerYear(year, hourUT) });
});

/** POST /api/validate {eot:number[], year?, hourUT?} → RMS·최대 오차 [s] */
r.post('/validate', (req, res) => {
  const { eot, year = 2026, hourUT = 12 } = req.body ?? {};
  if (!Array.isArray(eot) || eot.length < 300 || eot.length > 400 || !eot.every(Number.isFinite))
    return res.status(400).json({ error: 'eot 는 300~400개의 숫자 배열(분)' });
  const ref = spencerYear(year, hourUT), n = Math.min(ref.length, eot.length);
  let ss = 0, mx = 0, at = 0;
  for (let i = 0; i < n; i++) {
    const d = (eot[i] - ref[i]) * 60; ss += d * d;
    if (Math.abs(d) > mx) { mx = Math.abs(d); at = i; }
  }
  res.json({ n, rmsSec: Math.sqrt(ss / n), maxSec: mx, maxDayIndex: at, pass: mx <= 60 });
});

export default r;
