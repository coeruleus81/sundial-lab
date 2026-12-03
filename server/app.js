import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import presets from './routes/presets.js';
import reference from './routes/reference.js';
import { experimentsRouter } from './routes/experiments.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Express 앱 생성. dataFile: 실험 저장 JSON 경로 */
export function createApp({ dataFile = path.join(root, 'server', 'data', 'experiments.json') } = {}) {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use('/physics', express.static(path.join(root, 'physics')));   // 브라우저·Node 공용 엔진
  app.use(express.static(path.join(root, 'public')));
  app.use('/api/presets', presets);
  app.use('/api', reference);                                         // /api/reference/eot, /api/validate
  app.use('/api/experiments', experimentsRouter(dataFile));
  app.use('/api', (req, res) => res.status(404).json({ error: 'not found' }));
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON 형식 오류' });
    console.error(err);
    res.status(500).json({ error: 'server error' });
  });
  return app;
}
