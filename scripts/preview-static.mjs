/** _site/ 를 GitHub Pages 처럼 하위 경로(/sundial-lab/)에서, API 없이 띄워 본다. */
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT) || 4000;
const app = express();
app.use('/sundial-lab', express.static(path.join(root, '_site')));
app.get('/', (req, res) => res.redirect('/sundial-lab/'));
app.listen(port, () => console.log(`정적 미리보기 → http://localhost:${port}/sundial-lab/`));
