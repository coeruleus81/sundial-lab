import { Router } from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { PLANETS } from '../../physics/constants.js';

const inRange = (v, lo, hi, hiOpen = false) =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && (hiOpen ? v < hi : v <= hi);

/** 입력 검증 → 오류 메시지 배열 */
export function validateExperiment(b) {
  const err = [];
  if (!b || typeof b !== 'object') return ['본문이 객체가 아님'];
  if (!inRange(b.e, 0, 0.9, true)) err.push('e 는 [0, 0.9)');
  if (!inRange(b.epsDeg, 0, 90)) err.push('epsDeg 는 [0, 90]');
  if (!inRange(b.varpiDeg, 0, 360)) err.push('varpiDeg 는 [0, 360]');
  if (b.lat !== undefined && !inRange(b.lat, -90, 90)) err.push('lat 는 [−90, 90]');
  if (b.lon !== undefined && !inRange(b.lon, -180, 180)) err.push('lon 는 [−180, 180]');
  if (b.tz !== undefined && !inRange(b.tz, -180, 180)) err.push('tz 는 [−180, 180]');
  if (b.planet !== undefined && !PLANETS[b.planet]) err.push('planet 알 수 없음');
  if (b.memo !== undefined && (typeof b.memo !== 'string' || b.memo.length > 500)) err.push('memo 는 500자 이하 문자열');
  if (b.cityName !== undefined && (typeof b.cityName !== 'string' || b.cityName.length > 40)) err.push('cityName 은 40자 이하');
  return err;
}

const FIELDS = ['planet', 'e', 'epsDeg', 'varpiDeg', 'lat', 'lon', 'tz', 'cityName', 'memo'];

export function experimentsRouter(file) {
  const r = Router();
  let queue = Promise.resolve();
  const load = async () => { try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch { return {}; } };

  r.post('/', (req, res, next) => {
    const errs = validateExperiment(req.body);
    if (errs.length) return res.status(400).json({ error: errs.join(', ') });
    const exp = Object.fromEntries(FIELDS.filter((k) => req.body[k] !== undefined).map((k) => [k, req.body[k]]));
    const id = crypto.randomBytes(5).toString('hex');
    queue = queue.then(async () => {
      const db = await load();
      db[id] = { ...exp, id, createdAt: new Date().toISOString() };
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, JSON.stringify(db, null, 2));
    });
    queue.then(() => res.status(201).json({ id, url: `/?exp=${id}` }), next);
  });

  r.get('/:id', async (req, res) => {
    if (!/^[0-9a-f]{10}$/.test(req.params.id)) return res.status(400).json({ error: 'id 형식 오류' });
    await queue;
    const exp = (await load())[req.params.id];
    exp ? res.json(exp) : res.status(404).json({ error: '실험을 찾을 수 없음' });
  });
  return r;
}
